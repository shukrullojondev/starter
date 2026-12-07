const assert = require("node:assert/strict");
const { on } = require("node:events");
const { mkdtemp, rm } = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const { test } = require("node:test");
const autoload = require("@fastify/autoload");
const createFastify = require("fastify");
const knex = require("knex");
const { v7: uuidv7, version: uuidVersion } = require("uuid");
const { hashPassword } = require("../app/utils/auth/credentials");
const chatOperations = require("../app/utils/support/operations");
const config = require("../database/knexfile").development;

const password = "a-tenant-test-password";
const newPassword = "a-new-tenant-password";
const auth = (login, secret = password) => ({
  authorization:
    "Basic " + Buffer.from(login + ":" + secret).toString("base64"),
});

async function injectForm(server, headers, method, url, form) {
  const request = new Request("http://localhost" + url, { method, body: form });
  return server.inject({
    method,
    url,
    headers: {
      ...headers,
      "content-type": request.headers.get("content-type"),
    },
    payload: Buffer.from(await request.arrayBuffer()),
  });
}

function formData(fields) {
  const form = new FormData();
  for (const [name, value] of Object.entries(fields)) {
    form.set(name, typeof value === "string" ? value : JSON.stringify(value));
  }
  return form;
}

test("organization access is isolated on a fresh database", async (t) => {
  const directory = await mkdtemp(path.join(tmpdir(), "starter-tenants-"));
  const previousFilename = config.connection.filename;
  const previousEnvironment = process.env.NODE_ENV;
  config.connection.filename = path.join(directory, "test.sqlite3");
  process.env.NODE_ENV = "development";
  const db = knex(config);
  const server = createFastify();
  t.after(async () => {
    await server.close();
    await db.destroy();
    config.connection.filename = previousFilename;
    if (previousEnvironment === undefined) delete process.env.NODE_ENV;
    else process.env.NODE_ENV = previousEnvironment;
    await rm(directory, { recursive: true, force: true });
  });

  await db.migrate.latest();
  await db.seed.run();
  const roles = Object.fromEntries(
    (await db("roles").select("name", "id")).map(({ name, id }) => [name, id]),
  );
  const { admin: adminRoleId, user: userRoleId, super: superRoleId } = roles;
  const hash = await hashPassword(password);
  await db("users").insert([
    {
      uuid: uuidv7(),
      name: "Support admin",
      login: "support",
      password_hash: hash,
      role_ids: JSON.stringify([superRoleId]),
    },
    {
      uuid: uuidv7(),
      name: "Member",
      login: "member",
      password_hash: hash,
      role_ids: JSON.stringify([userRoleId]),
    },
  ]);
  await assert.rejects(
    db("roles").insert({ name: "missing-uuid" }),
    /NOT NULL/,
  );
  const existingRoleUuid = (await db("roles").first("uuid")).uuid;
  await assert.rejects(
    db("roles").insert({ name: "duplicate-uuid", uuid: existingRoleUuid }),
    /UNIQUE/,
  );

  server.register(autoload, {
    dir: path.resolve(__dirname, "../app/plugins"),
    options: { defaultLang: "uz" },
  });
  server.register(autoload, {
    dir: path.resolve(__dirname, "../app/routes/api"),
    dirNameRoutePrefix: true,
    autoHooks: true,
    cascadeHooks: true,
    options: { prefix: "/api" },
  });
  server.register(async (view) => {
    view.addHook("preHandler", async (request, reply) => {
      const lang = request.params.lang;
      reply.locals = {
        lang,
        langPrefix: "/" + lang,
        currentViewPath: request.url.split("?")[0].slice(lang.length + 1),
        translations: require("../app/i18n")[lang],
        account: request.account,
      };
    });
    view.register(autoload, {
      dir: path.resolve(__dirname, "../app/routes/view"),
      autoHooks: true,
      cascadeHooks: true,
      options: { prefix: "/:lang(^[a-z]{2}$)" },
    });
  });

  const api = (headers, method, url, payload) =>
    server.inject({ headers, method, url: "/api" + url, payload });
  const apiForm = (headers, method, url, fields) =>
    injectForm(server, headers, method, "/api" + url, formData(fields));
  const superAuth = auth("support");
  const login = async (username, secret = password) => {
    const result = await injectForm(
      server,
      {},
      "POST",
      "/uz/login",
      formData({ username, password: secret }),
    );
    assert.equal(result.statusCode, 303, result.body);
    return { cookie: result.headers["set-cookie"].split(";", 1)[0] };
  };

  const makeOrg = async (name) => {
    const created = await api(superAuth, "POST", "/organizations", {
      name,
    });
    assert.equal(created.statusCode, 201, created.body);
    return created.json().id;
  };

  const superSession = await login("support");
  const orgA = await makeOrg("Organization A");
  const legacyLogo = "https://example.invalid/logo.png";
  await db("organizations")
    .where({ id: orgA })
    .update({ logo_url: legacyLogo });
  const orgB = await makeOrg("Organization B");
  const uuidOf = async (table, id) =>
    (await db(table).where({ id }).first("uuid")).uuid;
  const orgAUuid = await uuidOf("organizations", orgA);
  const orgBUuid = await uuidOf("organizations", orgB);
  const adminRoleUuid = await uuidOf("roles", adminRoleId);
  const userRoleUuid = await uuidOf("roles", userRoleId);
  const emptyOrg = await makeOrg("Empty");
  assert.equal(
    (
      await api(
        superAuth,
        "DELETE",
        "/organizations/" + (await uuidOf("organizations", emptyOrg)),
      )
    ).statusCode,
    204,
  );
  const create = async (login, organizationUuid, roleIds) => {
    const result = await apiForm(superSession, "POST", "/users", {
      name: login,
      login,
      organizationUuid,
      roleIds,
      password,
    });
    assert.equal(result.statusCode, 201, result.body);
    return result.json().id;
  };
  const managerA = await create("manager-a", orgAUuid, [adminRoleUuid]);
  const userA = await create("member-a", orgAUuid, [userRoleUuid]);
  const managerB = await create("manager-b", orgBUuid, [adminRoleUuid]);
  const userB = await create("member-b", orgBUuid, [userRoleUuid]);

  assert.equal(
    (
      await api(superAuth, "PUT", "/organizations/" + orgA, {
        name: "A",
        ownerId: managerB,
      })
    ).statusCode,
    204,
  );
  const ownerUpdate = await apiForm(
    superSession,
    "PUT",
    "/organizations/" + orgA,
    { name: "Organization A", ownerId: userA },
  );
  assert.equal(ownerUpdate.statusCode, 204, ownerUpdate.body);
  const ownerSession = await login("member-a");
  const settings = (headers, payload) =>
    server.inject({
      method: payload ? "POST" : "GET",
      url: "/uz/settings",
      headers: {
        ...headers,
        ...(payload && { "content-type": "application/x-www-form-urlencoded" }),
      },
      payload: payload && new URLSearchParams(payload).toString(),
    });
  const ownerSettingsPage = await settings(ownerSession);
  assert.match(
    ownerSettingsPage.body,
    /<form[^>]*id="organization-settings-form"[^>]*enctype="multipart\/form-data"/i,
  );
  assert.match(ownerSettingsPage.body, /name="logoFile"/);
  assert.doesNotMatch(ownerSettingsPage.body, /name="logoUrl"/);
  assert.ok(ownerSettingsPage.body.includes(legacyLogo));
  for (const headers of [
    superSession,
    await login("manager-a"),
    await login("member-b"),
  ]) {
    assert.doesNotMatch(
      (await settings(headers)).body,
      /id="organization-settings-form"/,
    );
    assert.equal((await settings(headers, { name: "Denied" })).statusCode, 403);
  }
  assert.equal(
    (
      await settings(
        { ...ownerSession, origin: "https://elsewhere.invalid" },
        { name: "Denied" },
      )
    ).statusCode,
    403,
  );
  assert.equal((await settings(ownerSession, { name: "" })).statusCode, 400);
  const rename = await injectForm(
    server,
    ownerSession,
    "POST",
    "/uz/settings",
    formData({
      name: "Updated A",
      logoUrl: "https://example.invalid/new.png",
      organizationId: orgB,
      ownerId: managerB,
    }),
  );
  assert.equal(rename.statusCode, 303);
  assert.equal(rename.headers.location, "/uz/settings?organizationSaved=1");
  const saved = await server.inject({
    url: rename.headers.location,
    headers: ownerSession,
  });
  assert.match(saved.body, /Updated A/);
  const organization = await db("organizations").where({ id: orgA }).first();
  assert.equal(organization.name, "Updated A");
  assert.equal(organization.logo_url, legacyLogo);
  assert.equal(organization.owner_id, userA);
  assert.equal(
    (await db("organizations").where({ id: orgB }).first()).name,
    "Organization B",
  );
  assert.equal(
    (await api(superAuth, "DELETE", "/organizations/" + orgA)).statusCode,
    409,
  );
  assert.equal(
    (await api(superAuth, "DELETE", "/users/" + userA)).statusCode,
    409,
  );

  for (const headers of [auth("manager-a"), await login("manager-a")]) {
    const users = await api(headers, "GET", "/users");
    assert.equal(users.statusCode, 200, users.body);
    assert.deepEqual(
      users.json().map(({ id }) => id),
      [managerA, userA],
    );
    const orgs = await api(headers, "GET", "/organizations");
    assert.deepEqual(
      orgs.json().map(({ id }) => id),
      [orgA],
    );
    for (const [method, url, payload] of [
      ["GET", "/users/" + userB],
      ["PUT", "/users/" + userB, { name: "Other", login: "member-b" }],
      ["PATCH", "/users/" + userB + "/password", { password: newPassword }],
      ["DELETE", "/users/" + userB],
    ])
      assert.equal((await api(headers, method, url, payload)).statusCode, 404);
    assert.equal(
      (await api(headers, "POST", "/organizations", { name: "Denied" }))
        .statusCode,
      403,
    );
    assert.equal(
      (await api(headers, "GET", "/organizations/" + orgB + "/owners"))
        .statusCode,
      403,
    );
    assert.equal(
      (
        await api(headers, "POST", "/users", {
          name: "Other",
          login: "other",
          organizationId: orgB,
        })
      ).statusCode,
      403,
    );
    for (const id of [superRoleId, adminRoleId]) {
      assert.equal(
        (
          await api(headers, "POST", "/users", {
            name: "Other",
            login: "other",
            roleIds: [id],
          })
        ).statusCode,
        400,
      );
    }
  }

  const normalSession = await login("member-b");
  assert.equal((await api(normalSession, "GET", "/users")).statusCode, 403);
  assert.deepEqual(
    (await api(normalSession, "GET", "/organizations"))
      .json()
      .map(({ id }) => id),
    [orgB],
  );
  const managerSession = await login("manager-b");
  assert.equal(
    (
      await apiForm(
        superSession,
        "PATCH",
        "/users/" + (await uuidOf("users", managerB)) + "/password",
        {
          password: newPassword,
        },
      )
    ).statusCode,
    204,
  );
  assert.equal((await api(managerSession, "GET", "/users")).statusCode, 401);
  assert.equal(
    (await api(await login("manager-b", newPassword), "GET", "/users"))
      .statusCode,
    200,
  );
  assert.equal(
    (await api(await login("member-a"), "GET", "/users")).statusCode,
    200,
  );
  assert.equal((await api(superSession, "GET", "/users")).json().length, 6);

  const freeUser = await api(superSession, "POST", "/users", {
    name: "Future owner",
    login: "future-owner",
    password,
  });
  assert.equal(freeUser.statusCode, 201, freeUser.body);
  const { id: ownerId, uuid: ownerUuid, organizationId } = freeUser.json();
  assert.equal(organizationId, null);

  const wrongPassword = await server.inject({
    method: "POST",
    url: "/uz/login",
    headers: { "content-type": "application/x-www-form-urlencoded" },
    payload: new URLSearchParams({
      username: "future-owner",
      password: "incorrect",
    }).toString(),
  });
  assert.equal(wrongPassword.statusCode, 401);
  assert.match(
    wrongPassword.body,
    /<form[^>]*action="\/uz\/login"[^>]*enctype="multipart\/form-data"/i,
  );

  const unassignedSession = await login("future-owner");
  assert.equal((await api(unassignedSession, "GET", "/users")).statusCode, 403);
  assert.deepEqual(
    (await api(unassignedSession, "GET", "/organizations")).json(),
    [],
  );
  assert.equal(
    (
      await api(unassignedSession, "POST", "/organizations/active", {
        organizationId: orgA,
      })
    ).statusCode,
    403,
  );
  const unassignedHome = await server.inject({
    url: "/uz/",
    headers: unassignedSession,
  });
  assert.equal(unassignedHome.statusCode, 200);
  assert.doesNotMatch(unassignedHome.body, /data-island="dashboard"/);
  assert.match(unassignedHome.body, /hali tashkilot biriktirilmagan/);

  assert.deepEqual(
    (await api(superSession, "GET", "/organizations/owners?q=FUTURE")).json(),
    [
      {
        id: ownerId,
        uuid: ownerUuid,
        name: "Future owner",
        login: "future-owner",
      },
    ],
  );
  assert.equal(
    (
      await api(superSession, "GET", "/organizations/owners?q=member-b")
    ).json()[0].id,
    userB,
  );
  assert.equal(
    (await api(normalSession, "GET", "/organizations/owners?q=future"))
      .statusCode,
    403,
  );

  const owned = [];
  for (const name of ["First owned", "Second owned"]) {
    const created = await apiForm(superSession, "POST", "/organizations", {
      name,
      ownerUuid,
    });
    assert.equal(created.statusCode, 201, created.body);
    assert.equal(created.json().ownerId, ownerId);
    owned.push(created.json().id);
  }
  assert.deepEqual(
    await db("organization_members").where({ user_id: ownerId }),
    [],
  );
  const ownerOnly = await login("future-owner");
  assert.match(
    (await settings(ownerOnly)).body,
    /id="organization-settings-form"/,
  );
  assert.match((await settings(ownerOnly)).body, /First owned/);
  assert.match((await settings(ownerOnly)).body, /Second owned/);

  const secondOwner = await api(superSession, "POST", "/organizations", {
    name: "Existing member owns this",
    ownerId: userB,
  });
  assert.equal(secondOwner.statusCode, 201, secondOwner.body);
  assert.deepEqual(
    await db("organization_members")
      .where({ user_id: userB })
      .pluck("organization_id"),
    [orgB],
  );

  const change = async (session, organizationId) => {
    const response = await apiForm(session, "POST", "/organizations/active", {
      organizationUuid: await uuidOf("organizations", organizationId),
    });
    assert.equal(response.statusCode, 204, response.body);
    return {
      cookie:
        session.cookie + "; " + response.headers["set-cookie"].split(";", 1)[0],
    };
  };

  assert.equal(
    (
      await api(ownerOnly, "POST", "/organizations/active", {
        organizationId: orgA,
      })
    ).statusCode,
    403,
  );
  const secondSession = await change(ownerOnly, owned[1]);
  const secondSettings = await settings(secondSession);
  const secondUuid = await uuidOf("organizations", owned[1]);
  assert.match(
    secondSettings.body,
    new RegExp('name="activeOrganizationUuid" value="' + secondUuid + '"'),
  );
  assert.equal(
    (
      await settings(secondSession, {
        name: "Stale",
        activeOrganizationId: owned[0],
      })
    ).statusCode,
    409,
  );
  assert.equal(
    (
      await settings(secondSession, {
        name: "New second name",
        activeOrganizationUuid: secondUuid,
      })
    ).statusCode,
    303,
  );
  assert.equal(
    (await db("organizations").where({ id: owned[0] }).first()).name,
    "First owned",
  );

  const managerAUuid = await uuidOf("users", managerA);
  const originalMembership = await db("organization_members")
    .where({ user_id: managerA, organization_id: orgA })
    .first("uuid");
  const enrollment = await apiForm(
    superSession,
    "PUT",
    "/users/" + managerAUuid,
    {
      name: "Manager A",
      login: "manager-a",
      memberships: [
        { organizationUuid: orgAUuid, roleIds: [adminRoleUuid] },
        { organizationUuid: orgBUuid, roleIds: [userRoleUuid] },
      ],
    },
  );
  assert.equal(enrollment.statusCode, 204, enrollment.body);
  const sharedAccount = await login("manager-a");
  const tenantAdmin = await change(sharedAccount, orgA);
  assert.equal((await api(tenantAdmin, "GET", "/users")).statusCode, 200);
  const tenantMember = await change(sharedAccount, orgB);
  assert.equal((await api(tenantMember, "GET", "/users")).statusCode, 403);
  assert.equal(
    (
      await api(
        { ...tenantAdmin, "x-organization-uuid": orgBUuid },
        "GET",
        "/users",
      )
    ).statusCode,
    409,
  );

  assert.equal(
    (
      await api(
        await login("manager-b", newPassword),
        "PATCH",
        "/users/" + managerA + "/password",
        { password },
      )
    ).statusCode,
    403,
  );
  const manager = await api(superSession, "GET", "/users/" + managerAUuid);
  assert.equal(manager.json().memberships[0].uuid, originalMembership.uuid);
  assert.deepEqual(
    manager.json().memberships.map(({ organizationId, roleIds }) => ({
      organizationId,
      roleIds,
    })),
    [
      { organizationId: orgA, roleIds: [adminRoleId] },
      { organizationId: orgB, roleIds: [userRoleId] },
    ],
  );

  const invalidRole = await apiForm(superSession, "POST", "/users", {
    name: "Malformed roles",
    login: "malformed-roles",
    roleIds: "[",
  });
  assert.equal(invalidRole.statusCode, 400, invalidRole.body);
  const fileForm = formData({ name: "Unexpected file" });
  fileForm.set("logo", new Blob(["sample"]), "sample.txt");
  const rejectedFile = await injectForm(
    server,
    superSession,
    "POST",
    "/api/users",
    fileForm,
  );
  assert.equal(rejectedFile.statusCode, 413, rejectedFile.body);
  const tooLarge = await apiForm(superSession, "POST", "/organizations", {
    name: "a".repeat(4096),
  });
  assert.equal(tooLarge.statusCode, 413, tooLarge.body);
  const logout = await injectForm(
    server,
    superSession,
    "POST",
    "/uz/logout",
    new FormData(),
  );
  assert.equal(logout.statusCode, 303, logout.body);
  assert.equal(logout.headers.location, "/uz/login");

  const logo = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aTioAAAAASUVORK5CYII=",
    "base64",
  );
  const withLogo = (fields, bytes = logo) => {
    const form = formData(fields);
    form.set("logoFile", new Blob([bytes], { type: "image/png" }), "logo.png");
    return form;
  };
  const createdWithLogo = await injectForm(
    server,
    superSession,
    "POST",
    "/api/organizations",
    withLogo({ name: "With logo", ownerId }),
  );
  assert.equal(createdWithLogo.statusCode, 201, createdWithLogo.body);
  const { uuid: logoOrganizationUuid, logoUrl } = createdWithLogo.json();
  const logoOrganizationPath = `/api/organizations/${logoOrganizationUuid}`;
  assert.equal(logoUrl, logoOrganizationPath + "/logo");
  const getLogo = (headers = ownerOnly) =>
    server.inject({ url: logoUrl, headers });
  const image = await getLogo();
  assert.equal(image.statusCode, 200);
  assert.equal(image.headers["content-type"], "image/png");
  assert.equal(image.headers["x-content-type-options"], "nosniff");
  assert.deepEqual(image.rawPayload, logo);
  assert.equal((await getLogo(normalSession)).statusCode, 404);
  const invalidLogo = await injectForm(
    server,
    superSession,
    "PUT",
    logoOrganizationPath,
    withLogo({ name: "Invalid replacement" }, Buffer.from("invalid image")),
  );
  assert.equal(invalidLogo.statusCode, 400, invalidLogo.body);
  assert.equal(invalidLogo.json().code, "INVALID_LOGO_FILE");
  const oversizedLogo = await injectForm(
    server,
    superSession,
    "PUT",
    logoOrganizationPath,
    withLogo({ name: "Oversized replacement" }, Buffer.alloc(1024 * 1024 + 1)),
  );
  assert.equal(oversizedLogo.statusCode, 413, oversizedLogo.body);
  assert.deepEqual((await getLogo()).rawPayload, logo);
  const webpLogo = Buffer.from(
    "UklGRjYAAABXRUJQVlA4ICoAAABwAQCdASoBAAEAAgA0JaACdAFAAAD++sQ//0JP/+Js//pNnwiowmkjsAA=",
    "base64",
  );
  const replaced = await injectForm(
    server,
    superSession,
    "PUT",
    logoOrganizationPath,
    withLogo({ name: "Replaced logo" }, webpLogo),
  );
  assert.equal(replaced.statusCode, 204, replaced.body);
  const replacementImage = await getLogo();
  assert.equal(replacementImage.headers["content-type"], "image/webp");
  assert.deepEqual(replacementImage.rawPayload, webpLogo);

  const uploadSettings = await injectForm(
    server,
    secondSession,
    "POST",
    "/uz/settings",
    withLogo({ name: "New second name", activeOrganizationUuid: secondUuid }),
  );
  assert.equal(uploadSettings.statusCode, 303, uploadSettings.body);
  const settingsLogo = `/api/organizations/${secondUuid}/logo`;
  const ownerSettings = await settings(secondSession);
  assert.match(ownerSettings.body, /name="logoFile"/);
  assert.ok(ownerSettings.body.includes(settingsLogo));
  const emptyLogo = formData({
    name: "Keep logo",
    activeOrganizationUuid: secondUuid,
  });
  emptyLogo.set("logoFile", new Blob([]), "");
  assert.equal(
    (await injectForm(server, secondSession, "POST", "/uz/settings", emptyLogo))
      .statusCode,
    303,
  );
  assert.deepEqual(
    (await server.inject({ url: settingsLogo, headers: secondSession }))
      .rawPayload,
    logo,
  );
  const removed = await apiForm(
    superSession,
    "PUT",
    `/organizations/${logoOrganizationUuid}`,
    { name: "Without logo", removeLogo: "1" },
  );
  assert.equal(removed.statusCode, 204, removed.body);
  assert.equal((await getLogo()).statusCode, 404);

  await t.test(
    "contacts and tenant support chat",
    { timeout: 15000 },
    async (chat) => {
      const contacts = await server.inject({
        url: "/ru/contacts",
        headers: ownerSession,
      });
      assert.equal(contacts.statusCode, 200);
      assert.doesNotMatch(contacts.body, /data-island="support-chat"/);
      assert.match(contacts.body, /href="tel:\+998934371770"/);
      assert.match(contacts.body, /href="https:\/\/t\.me\/shukrullojondev"/);
      assert.match(contacts.body, /href="\/ru\/contacts\/chat"/);
      const chatPage = await server.inject({
        url: "/ru/contacts/chat",
        headers: ownerSession,
      });
      assert.equal(chatPage.statusCode, 200);
      assert.match(chatPage.body, /data-island="support-chat"/);
      assert.match(chatPage.body, /href="\/ru\/contacts" aria-label=/);
      assert.doesNotMatch(chatPage.body, /href="\/ru\/chats"/);
      const supportPage = await server.inject({
        url: "/ru/chats",
        headers: superSession,
      });
      assert.equal(supportPage.statusCode, 200);
      assert.match(supportPage.body, /data-island="chats"/);
      assert.doesNotMatch(supportPage.body, /data-island="support-chat"/);
      assert.match(supportPage.body, /href="\/ru\/chats" aria-current="page"/);
      assert.doesNotMatch(supportPage.body, /href="\/ru\/contacts"/);
      const chatPath = `/ru/chats/${orgAUuid}`;
      assert.ok(supportPage.body.includes(`href="${chatPath}"`));
      const supportChat = await server.inject({
        url: chatPath,
        headers: superSession,
      });
      assert.equal(supportChat.statusCode, 200);
      assert.match(supportChat.body, /data-island="support-chat"/);
      assert.match(supportChat.body, /href="\/ru\/chats" aria-label=/);
      assert.match(supportChat.body, />Updated A<\/p>/);
      for (const url of ["/ru/chats/invalid", "/ru/chats/4294967295"]) {
        assert.equal(
          (await server.inject({ url, headers: superSession })).statusCode,
          404,
        );
      }
      assert.equal(
        (await server.inject({ url: "/ru/chats", headers: ownerSession }))
          .statusCode,
        403,
      );
      assert.equal(
        (await server.inject({ url: chatPath, headers: ownerSession }))
          .statusCode,
        403,
      );
      for (const url of ["/ru/contacts", "/ru/contacts/chat"]) {
        const response = await server.inject({ url, headers: superSession });
        assert.equal(response.statusCode, 302);
        assert.equal(response.headers.location, "/ru/chats");
      }
      const about = await server.inject({
        url: "/ru/about",
        headers: ownerSession,
      });
      assert.equal(about.headers.location, "/ru/contacts");

      const socketHeaders = {
        host: "localhost",
        origin: "http://localhost",
        "sec-websocket-protocol": "graphql-transport-ws",
      };
      const path = "/api/support-chat";
      await assert.rejects(
        server.injectWS(path, { headers: socketHeaders }),
        /401/,
      );
      await assert.rejects(
        server.injectWS(path, {
          headers: {
            ...socketHeaders,
            ...ownerSession,
            origin: "https://elsewhere.invalid",
          },
        }),
        /403/,
      );

      async function connect(session) {
        const socket = await server.injectWS(path, {
          headers: { ...socketHeaders, ...session },
        });
        const events = on(socket, "message", {
          close: ["close"],
          signal: AbortSignal.timeout(10000),
        });
        chat.after(() => socket.terminate());
        function send(message) {
          socket.send(JSON.stringify(message));
        }
        async function receive(id) {
          for (;;) {
            const { done, value } = await events.next();
            if (done) assert.fail("Socket closed before the reply");
            const message = JSON.parse(value[0]);
            if (message.id === id) return message;
          }
        }
        send({ type: "connection_init" });
        assert.equal((await receive()).type, "connection_ack");
        return {
          receive,
          subscribe(id, query, variables = {}) {
            send({ id, type: "subscribe", payload: { query, variables } });
          },
        };
      }

      const ownerChat = await connect(ownerSession);
      const support = await connect(superSession);
      const organizationId = orgAUuid;
      const ownerNotifications = await connect(ownerSession);
      const supportNotifications = await connect(superSession);
      const otherNotifications = await connect(normalSession);
      for (const connection of [
        ownerNotifications,
        supportNotifications,
        otherNotifications,
      ]) {
        connection.subscribe("alerts", chatOperations.notifications);
        assert.deepEqual(
          (await connection.receive("alerts")).payload.data
            .supportNotifications,
          [],
        );
      }
      ownerChat.subscribe("owner-room", chatOperations.messages, {
        organizationId,
      });
      assert.deepEqual(
        (await ownerChat.receive("owner-room")).payload.data.supportMessages
          .messages,
        [],
      );
      support.subscribe("inbox", chatOperations.threads);
      assert.ok(
        (await support.receive("inbox")).payload.data.supportThreads.some(
          ({ uuid }) => uuid === organizationId,
        ),
      );
      support.subscribe("support-room", chatOperations.messages, {
        organizationId,
      });
      assert.equal((await support.receive("support-room")).type, "next");

      const otherTenant = await connect(normalSession);
      otherTenant.subscribe("private", chatOperations.messages, {
        organizationId,
      });
      const forbidden = (await otherTenant.receive("private")).payload
        .errors[0];
      assert.equal(forbidden.extensions.code, "FORBIDDEN");
      otherTenant.subscribe("write", chatOperations.send, {
        organizationId,
        body: "Wrong organization",
        clientId: uuidv7(),
      });
      assert.equal(
        (await otherTenant.receive("write")).payload.errors[0].extensions.code,
        "FORBIDDEN",
      );

      const message = {
        organizationId,
        body: "Помогите с настройками",
        clientId: uuidv7(),
      };
      ownerChat.subscribe("first", chatOperations.send, message);
      const first = (await ownerChat.receive("first")).payload.data
        .sendSupportMessage;
      const storedMessage = await db("support_messages")
        .where({ uuid: first.uuid })
        .first();
      assert.ok(Number.isInteger(storedMessage.id));
      assert.equal(uuidVersion(first.uuid), 7);
      assert.equal(first.body, message.body);
      assert.equal(first.fromSupport, false);
      assert.deepEqual(
        (await supportNotifications.receive("alerts")).payload.data
          .supportNotifications,
        [
          {
            uuid: first.uuid,
            organizationUuid: orgAUuid,
            organizationName: "Updated A",
            preview: first.body,
          },
        ],
      );
      ownerChat.subscribe("retry", chatOperations.send, message);
      assert.equal(
        (await ownerChat.receive("retry")).payload.data.sendSupportMessage.uuid,
        first.uuid,
      );
      const delivered = (await support.receive("support-room")).payload.data
        .supportMessages.messages;
      assert.deepEqual(
        delivered.map(({ uuid }) => uuid),
        [first.uuid],
      );
      support.subscribe("reply", chatOperations.send, {
        organizationId,
        body: "Поможем",
        clientId: uuidv7(),
      });
      const reply = (await support.receive("reply")).payload.data
        .sendSupportMessage;
      assert.equal(reply.fromSupport, true);
      assert.deepEqual(
        (await ownerNotifications.receive("alerts")).payload.data
          .supportNotifications,
        [
          {
            uuid: reply.uuid,
            organizationUuid: orgAUuid,
            organizationName: "Updated A",
            preview: reply.body,
          },
        ],
      );
      otherNotifications.subscribe(
        "check-isolation",
        chatOperations.notifications,
      );
      assert.deepEqual(
        (await otherNotifications.receive("check-isolation")).payload.data
          .supportNotifications,
        [],
      );
      let ownerMessages;
      do {
        ownerMessages = (await ownerChat.receive("owner-room")).payload.data
          .supportMessages.messages;
      } while (ownerMessages.at(-1)?.uuid !== reply.uuid);
      assert.deepEqual(
        ownerMessages.map(({ uuid }) => uuid),
        [first.uuid, reply.uuid],
      );

      const reconnected = await connect(ownerSession);
      reconnected.subscribe("history", chatOperations.history, {
        organizationId,
        before: reply.uuid,
      });
      const history = (await reconnected.receive("history")).payload.data
        .supportHistory.messages;
      assert.deepEqual(
        history.map(({ uuid }) => uuid),
        [first.uuid],
      );
      reconnected.subscribe("recent", chatOperations.messages, {
        organizationId,
      });
      const recent = (await reconnected.receive("recent")).payload.data
        .supportMessages.messages;
      assert.deepEqual(
        recent.map(({ uuid }) => uuid),
        [first.uuid, reply.uuid],
      );
    },
  );

  assert.deepEqual(await db.raw("pragma foreign_key_check"), []);
});
