const {
  createHmac,
  randomBytes,
  scrypt,
  timingSafeEqual,
} = require("node:crypto");
const { promisify } = require("node:util");
const { organizationLogoUrl } = require("../organizations/logo");

const derivePassword = promisify(scrypt);
const adminRoleName = "admin";
const superRoleName = "super";

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derivePassword(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

function userHasRole(db, roleId, column = "users.role_ids") {
  if (db.client.config.client === "sqlite3") {
    return db.raw(
      "exists (select 1 from json_each(case when json_valid(??) then ?? end) where typeof(key) = 'integer' and type = 'integer' and value = ?)",
      [column, column, roleId],
    );
  }
  return db.raw(
    "json_type(??) = 'ARRAY' and json_contains(??, json_array(?))",
    [column, column, roleId],
  );
}

function usersWithRole(db, roleId) {
  return db("users").where(userHasRole(db, roleId));
}

function findSuper(db, roleId) {
  return usersWithRole(db, roleId)
    .whereNotNull("users.password_hash")
    .orderBy("users.id")
    .first("users.id", "users.name", "users.login", "users.password_hash");
}

function parseRoleIds(value) {
  try {
    const roles = typeof value === "string" ? JSON.parse(value) : value;
    return Array.isArray(roles)
      ? roles.filter((id) => Number.isSafeInteger(id) && id > 0)
      : [];
  } catch {
    return [];
  }
}

async function loadAdminAuth(db) {
  const role = (await db.schema.hasTable("organization_members"))
    ? await db("roles").where({ name: superRoleName }).first("id")
    : undefined;
  const superUser = role ? await findSuper(db, role.id) : undefined;
  const { hash } = passwordParts(superUser?.password_hash);
  const sessionKey = hash
    ? createHmac("sha256", hash)
        .update(`fastify-starter/session/${superUser.login}`)
        .digest()
    : undefined;

  async function findAccount(where) {
    if (!sessionKey) return;
    return db("users")
      .where(where)
      .whereNotNull("users.password_hash")
      .first(
        "users.id",
        "users.uuid",
        "users.name",
        "users.login",
        "users.role_ids",
        "users.password_hash",
      );
  }

  async function identity(user, requestedOrganizationId) {
    const roles = await db("roles")
      .whereIn("id", parseRoleIds(user.role_ids))
      .pluck("name");
    const isSuper = roles.includes(superRoleName);
    const organizations = isSuper
      ? []
      : await db("organizations")
          .leftJoin("organization_members", function () {
            this.on(
              "organization_members.organization_id",
              "organizations.id",
            ).andOn(
              db.raw("?? = ?", ["organization_members.user_id", user.id]),
            );
          })
          .where((query) =>
            query
              .where("organizations.owner_id", user.id)
              .orWhereNotNull("organization_members.user_id"),
          )
          .select(
            "organizations.id",
            "organizations.uuid",
            "organizations.name",
            "organizations.logo_url as logoUrl",
            db.raw("organizations.logo_data is not null as ??", [
              "hasLogoFile",
            ]),
            "organizations.owner_id as ownerId",
            "organization_members.role_ids as roleIds",
          )
          .orderBy("organizations.name")
          .orderBy("organizations.id");
    const active =
      organizations.find(({ id }) => String(id) === requestedOrganizationId) ??
      organizations[0];
    const ownsOrganization = active?.ownerId === user.id;
    const isAdmin =
      active &&
      (await db("roles")
        .where({ name: adminRoleName })
        .whereIn("id", parseRoleIds(active.roleIds))
        .first("id"));
    return {
      id: user.id,
      uuid: user.uuid,
      name: user.name,
      login: user.login,
      isSuper,
      canEditOrganization: ownsOrganization,
      canManageUsers: isSuper || Boolean(isAdmin) || ownsOrganization,
      organizationId: active?.id ?? null,
      organizationUuid: active?.uuid ?? null,
      organizationName: active?.name,
      organizationLogo: organizationLogoUrl(active),
      organizations: organizations.map(({ id, uuid, name }) => ({
        id,
        uuid,
        name,
      })),
      sessionVersion: createHmac("sha256", sessionKey)
        .update(user.password_hash)
        .digest("hex"),
    };
  }

  return {
    sessionKey,
    async verify(username, password, organizationId) {
      if (
        typeof username !== "string" ||
        typeof password !== "string" ||
        !password
      )
        return;
      const user = await findAccount({ "users.login": username });
      if (!user || user.login !== username) return;
      const { salt, hash } = passwordParts(user.password_hash);
      if (
        hash &&
        timingSafeEqual(await derivePassword(password, salt, 64), hash)
      )
        return identity(user, organizationId);
    },
    async sessionAccount(id, version, organizationId) {
      const user = await findAccount({ "users.id": id });
      const account = user ? await identity(user, organizationId) : undefined;
      if (account?.sessionVersion === version) return account;
    },
  };
}

function passwordParts(value) {
  const [, salt, hex] = /^([\w-]+):([a-f0-9]{128})$/i.exec(value ?? "") ?? [];
  return { salt, hash: hex ? Buffer.from(hex, "hex") : null };
}

module.exports = {
  adminRoleName,
  superRoleName,
  findSuper,
  hashPassword,
  loadAdminAuth,
  parseRoleIds,
  userHasRole,
  usersWithRole,
};
