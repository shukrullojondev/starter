const { v7 } = require("uuid");
const { resolveId, whereEntity, uuidV7 } = require("../../../utils/entity-id");
const {
  memberships,
  inOrganization,
} = require("../../../utils/organizations/members");
const {
  adminRoleName,
  superRoleName,
  parseRoleIds,
  hashPassword,
  userHasRole,
} = require("../../../utils/auth/credentials");
const { readMultipartFields } = require("../../../utils/multipart-fields");

const options = { config: { browserSession: true } };
const byId = {
  ...options,
  schema: {
    params: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string", maxLength: 36 } },
    },
  },
};

function userFields(body) {
  const name = typeof body?.name === "string" ? body.name.trim() : "";
  const login =
    typeof body?.login === "string" ? body.login.trim().toLowerCase() : "";
  if (
    !name ||
    name.length > 80 ||
    !login ||
    login.length > 40 ||
    /\s/.test(login)
  ) {
    throw Object.assign(new Error("Enter a name and a login without spaces"), {
      statusCode: 400,
    });
  }
  return { name, login };
}

function validatePassword(password) {
  if (
    typeof password !== "string" ||
    password.length < 12 ||
    password.length > 128 ||
    !password.trim()
  ) {
    throw Object.assign(new Error("Use a password of 12–128 characters"), {
      code: "INVALID_PASSWORD",
      statusCode: 400,
    });
  }
  return password;
}

function validRoleId(id) {
  return Number.isSafeInteger(id) && id > 0;
}

function invalidRoles() {
  return Object.assign(new Error("Choose existing assignable roles"), {
    code: "INVALID_ROLES",
    statusCode: 400,
  });
}

function publicUser({ role_ids, editable, ...user }) {
  return {
    ...user,
    editable: Boolean(editable),
    roleIds: parseRoleIds(role_ids),
  };
}

function loginConflict(reply) {
  return reply.code(409).send({ message: "This login is already in use" });
}

function userNotFound(reply) {
  return reply.code(404).send({ message: "User not found" });
}

function protectedUser(reply) {
  return reply.code(403).send({
    code: "PROTECTED_USER",
    message: "This account is managed separately",
  });
}

module.exports = async function (fastify) {
  const db = fastify.knex;

  function scope(account, connection = db) {
    const users = connection("users");
    return account.isSuper
      ? users
      : users.whereExists(
          inOrganization(connection, account.organizationId).select("user_id"),
        );
  }

  function editableAccount(account, connection = db) {
    const superRoles = connection("roles")
      .select("id")
      .where({ name: superRoleName })
      .where(userHasRole(connection, connection.ref("roles.id")));
    if (account.isSuper) return connection.raw("not exists ?", [superRoles]);

    const adminRoles = inOrganization(connection, account.organizationId)
      .crossJoin("roles")
      .where("roles.name", adminRoleName)
      .where(
        userHasRole(
          connection,
          connection.ref("roles.id"),
          "organization_members.role_ids",
        ),
      )
      .select("organization_members.user_id");
    const otherMemberships = memberships(connection)
      .whereNot("organization_members.organization_id", account.organizationId)
      .select("user_id");
    const ownership = connection("organizations")
      .select("id")
      .whereColumn("owner_id", "users.id");
    return connection.raw(
      "not exists ? and not exists ? and not exists ? and not exists ?",
      [superRoles, adminRoles, otherMemberships, ownership],
    );
  }

  function publicUsers(account, connection = db) {
    return scope(account, connection).select(
      "id",
      "uuid",
      "name",
      "login",
      "role_ids",
      connection.raw("? as ??", [
        editableAccount(account, connection),
        "editable",
      ]),
    );
  }

  async function withMemberships(users, account) {
    const query = db("organization_members")
      .join(
        "organizations",
        "organizations.id",
        "organization_members.organization_id",
      )
      .whereIn(
        "user_id",
        users.map(({ id }) => id),
      );
    if (!account.isSuper)
      query.where({ organization_id: account.organizationId });
    const byUser = new Map();
    const roles = new Map(
      (await db("roles").select("id", "uuid")).map(({ id, uuid }) => [
        id,
        uuid,
      ]),
    );
    const roleUuids = (ids) => ids.map((id) => roles.get(id)).filter(Boolean);
    for (const row of await query
      .select(
        "user_id",
        "organization_id",
        "role_ids",
        "organization_members.uuid",
        "organizations.uuid as organizationUuid",
      )
      .orderBy("organization_id")) {
      const member = {
        organizationId: row.organization_id,
        organizationUuid: row.organizationUuid,
        uuid: row.uuid,
        roleIds: parseRoleIds(row.role_ids),
      };
      member.roleUuids = roleUuids(member.roleIds);
      const existing = byUser.get(row.user_id);
      if (existing) existing.push(member);
      else byUser.set(row.user_id, [member]);
    }
    return users.map((user) => {
      const member = byUser.get(user.id) ?? [];
      const result = publicUser({
        ...user,
        organizationId: member[0]?.organizationId ?? null,
        organizationUuid: member[0]?.organizationUuid ?? null,
        memberships: member,
      });
      if (member.length)
        result.roleIds = [...new Set(member.flatMap(({ roleIds }) => roleIds))];
      result.roleUuids = roleUuids(result.roleIds);
      return result;
    });
  }

  async function roleFields(account, roleIds, organizationId) {
    if (roleIds === undefined) return {};
    if (!Array.isArray(roleIds) || new Set(roleIds).size !== roleIds.length) {
      throw invalidRoles();
    }
    const reserved =
      account.isSuper && organizationId
        ? [superRoleName]
        : [superRoleName, adminRoleName];
    const uuids = roleIds
      .filter((value) => typeof value === "string" && uuidV7.test(value))
      .map((value) => value.toLowerCase());
    const ids = roleIds.filter(validRoleId);
    if (ids.length + uuids.length !== roleIds.length) throw invalidRoles();
    const assignable = await db("roles")
      .where((query) => query.whereIn("id", ids).orWhereIn("uuid", uuids))
      .whereNotIn("name", reserved)
      .select("id", "uuid");
    if (assignable.length !== roleIds.length) throw invalidRoles();
    const resolved = new Map(assignable.map(({ id, uuid }) => [uuid, id]));
    return {
      role_ids: JSON.stringify(
        roleIds.map((value) =>
          typeof value === "string" ? resolved.get(value.toLowerCase()) : value,
        ),
      ),
    };
  }

  function invalidOrganization() {
    return Object.assign(new Error("Choose an existing organization"), {
      code: "INVALID_ORGANIZATION",
      statusCode: 400,
    });
  }

  async function organizationForCreate(account, identifier) {
    if (!account.isSuper) {
      if (
        identifier !== undefined &&
        identifier !== account.organizationId &&
        identifier !== account.organizationUuid
      ) {
        throw Object.assign(new Error("Access denied"), { statusCode: 403 });
      }
      return account.organizationId;
    }
    const organizationId = await resolveId(db("organizations"), identifier);
    if (!organizationId) throw invalidOrganization();
    return organizationId;
  }

  fastify.addHook("preHandler", async (request, reply) => {
    if (!request.account?.canManageUsers)
      return reply.code(403).send({ message: "Access denied" });
    const expected =
      request.headers["x-organization-uuid"] ??
      request.headers["x-organization-id"];
    if (
      !request.account.isSuper &&
      expected !== undefined &&
      expected !== request.account.organizationUuid &&
      expected !== String(request.account.organizationId)
    ) {
      return reply.code(409).send({
        code: "ORGANIZATION_CHANGED",
        message: "Reload the page to use the active organization",
      });
    }
  });

  fastify.setErrorHandler((error, request, reply) => {
    if (
      error.code === "ER_DUP_ENTRY" ||
      (error.code === "SQLITE_CONSTRAINT" &&
        error.message.includes("UNIQUE constraint failed: users.login"))
    ) {
      return loginConflict(reply);
    }
    if (error.statusCode >= 400 && error.statusCode < 500)
      return reply.send(error);
    if (
      error.code === "ER_ROW_IS_REFERENCED_2" ||
      (error.code === "SQLITE_CONSTRAINT" &&
        error.message.includes("FOREIGN KEY constraint failed"))
    ) {
      return reply.code(409).send({
        code: "ORGANIZATION_CONFLICT",
        message: "An organization still references this record",
      });
    }
    request.log.error({ code: error.code }, "Users API request failed");
    return reply
      .code(500)
      .send({ message: "Could not process the users request" });
  });

  fastify.get("/", options, async (request) => {
    const users = await publicUsers(request.account).orderBy("id");
    return withMemberships(users, request.account);
  });

  fastify.get("/roles", options, async (request) => {
    const reserved = request.account.isSuper
      ? [superRoleName]
      : [superRoleName, adminRoleName];
    const roles = await db("roles")
      .select(
        "id",
        "uuid",
        "name",
        db.raw("?? not in (" + reserved.map(() => "?").join(",") + ") as ??", [
          "name",
          ...reserved,
          "assignable",
        ]),
      )
      .orderBy("name");
    return roles.map((role) => ({
      ...role,
      assignable: Boolean(role.assignable),
    }));
  });

  fastify.get("/:id", byId, async (request, reply) => {
    const user = await whereEntity(
      publicUsers(request.account),
      request.params.id,
    ).first();
    if (!user) return userNotFound(reply);
    return (await withMemberships([user], request.account))[0];
  });

  fastify.post("/", { ...options, bodyLimit: 4096 }, async (request, reply) => {
    const body = await readMultipartFields(request, [
      "organizationId",
      "roleIds",
    ]);
    const fields = userFields(body);
    const password =
      body.password === undefined ? undefined : validatePassword(body.password);
    if (
      await db("users")
        .whereRaw("lower(??) = ?", ["login", fields.login])
        .first("id")
    ) {
      return loginConflict(reply);
    }

    const organization = body.organizationUuid ?? body.organizationId;
    const organizationId =
      request.account.isSuper && organization == null
        ? null
        : await organizationForCreate(request.account, organization);
    const roles = await roleFields(
      request.account,
      body.roleIds,
      organizationId,
    );
    const credentials =
      password === undefined
        ? {}
        : { password_hash: await hashPassword(password) };
    const uuid = v7();
    const id = await db.transaction(async (trx) => {
      const [userId] = await trx("users").insert({
        ...fields,
        ...roles,
        ...credentials,
        uuid,
      });
      if (organizationId)
        await trx("organization_members").insert({
          user_id: userId,
          organization_id: organizationId,
          ...roles,
          uuid: v7(),
        });
      return userId;
    });
    return reply
      .code(201)
      .send(
        (
          await withMemberships(
            [{ id, uuid, ...fields, ...roles, editable: true }],
            request.account,
          )
        )[0],
      );
  });

  fastify.put("/:id", { ...byId, bodyLimit: 16384 }, async (request, reply) => {
    const id = await resolveId(scope(request.account), request.params.id);
    if (!id) return userNotFound(reply);
    const body = await readMultipartFields(request, [
      "organizationId",
      "roleIds",
      "memberships",
    ]);
    const fields = userFields(body);
    const user = await publicUsers(request.account).where({ id }).first();
    if (!user) return userNotFound(reply);
    if (!user.editable) return protectedUser(reply);
    if (
      await db("users")
        .whereRaw("lower(??) = ?", ["login", fields.login])
        .whereNot({ id })
        .first("id")
    ) {
      return loginConflict(reply);
    }

    const account = request.account;
    const [current] = await withMemberships([user], account);
    const requested = body.memberships;
    let memberRows;
    let tenantRoles;
    if (requested !== undefined) {
      if (!account.isSuper)
        return reply.code(403).send({ message: "Access denied" });
      if (!Array.isArray(requested)) throw invalidOrganization();
      const organizations = await Promise.all(
        requested.map((entry) =>
          organizationForCreate(
            account,
            entry?.organizationUuid ?? entry?.organizationId,
          ),
        ),
      );
      if (new Set(organizations).size !== organizations.length)
        throw invalidOrganization();
      memberRows = await Promise.all(
        requested.map(async ({ roleIds }, index) => ({
          organization_id: organizations[index],
          ...(await roleFields(account, roleIds ?? [], organizations[index])),
        })),
      );
      if (!requested.length && body.roleIds !== undefined) {
        Object.assign(fields, await roleFields(account, body.roleIds, null));
      }
    } else {
      const requestedOrganization =
        body.organizationUuid ?? body.organizationId;
      const organizationId =
        requestedOrganization == null
          ? current.organizationId
          : await organizationForCreate(account, requestedOrganization);
      if (
        requestedOrganization !== undefined &&
        organizationId !== current.organizationId
      ) {
        if (!account.isSuper || current.memberships.length) {
          return reply
            .code(403)
            .send({ message: "Use memberships to change organizations" });
        }
        memberRows = [
          {
            organization_id: organizationId,
            ...(await roleFields(
              account,
              body.roleIds ?? current.roleIds,
              organizationId,
            )),
          },
        ];
      } else if (organizationId) {
        tenantRoles = await roleFields(account, body.roleIds, organizationId);
      } else {
        Object.assign(fields, await roleFields(account, body.roleIds, null));
      }
    }

    const saved = await db.transaction(async (trx) => {
      const editable = () =>
        scope(account, trx).where({ id }).where(editableAccount(account, trx));
      const updated = await editable().update(fields);
      if (!updated && !(await editable().first("id"))) return false;
      const members = () => trx("organization_members").where({ user_id: id });
      if (memberRows) {
        await members()
          .whereNotIn(
            "organization_id",
            memberRows.map((row) => row.organization_id),
          )
          .delete();
        if (memberRows.length)
          await trx("organization_members")
            .insert(
              memberRows.map((row) => ({ user_id: id, uuid: v7(), ...row })),
            )
            .onConflict(["user_id", "organization_id"])
            .merge(["role_ids"]);
      } else if (tenantRoles?.role_ids !== undefined) {
        await members()
          .where({ organization_id: current.organizationId })
          .update(tenantRoles);
      }
      return true;
    });
    if (!saved) {
      const current = await publicUsers(account).where({ id }).first();
      return current ? protectedUser(reply) : userNotFound(reply);
    }
    return reply.code(204).send();
  });

  fastify.patch(
    "/:id/password",
    { ...byId, bodyLimit: 4096 },
    async (request, reply) => {
      const id = await resolveId(scope(request.account), request.params.id);
      if (!id) return userNotFound(reply);
      const body = await readMultipartFields(request);
      const password = validatePassword(body?.password);
      const user = await publicUsers(request.account).where({ id }).first();
      if (!user) return userNotFound(reply);
      if (!user.editable) return protectedUser(reply);

      const updated = await scope(request.account)
        .where({ id })
        .where(editableAccount(request.account))
        .update({ password_hash: await hashPassword(password) });
      if (!updated) {
        const current = await publicUsers(request.account)
          .where({ id })
          .first();
        return current ? protectedUser(reply) : userNotFound(reply);
      }
      return reply.code(204).send();
    },
  );

  fastify.delete("/:id", byId, async (request, reply) => {
    const id = await resolveId(scope(request.account), request.params.id);
    if (!id) return userNotFound(reply);
    const deleted = await scope(request.account)
      .where({ id })
      .where(editableAccount(request.account))
      .delete();
    if (deleted) return reply.code(204).send();
    const user = await publicUsers(request.account).where({ id }).first();
    return user ? protectedUser(reply) : userNotFound(reply);
  });
};
