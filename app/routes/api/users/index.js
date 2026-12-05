const {
  adminRoleName,
  hashPassword,
  userHasRole,
} = require("../../../auth/credentials");

const options = { config: { browserSession: true } };
const byId = {
  ...options,
  schema: {
    params: {
      type: "object",
      required: ["id"],
      properties: { id: { type: "string", pattern: "^[1-9][0-9]{0,9}$" } },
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
  let roleIds = role_ids;
  if (typeof roleIds === "string") {
    try {
      roleIds = JSON.parse(roleIds);
    } catch {
      roleIds = [];
    }
  }
  return {
    ...user,
    editable: Boolean(editable),
    roleIds: Array.isArray(roleIds) ? roleIds.filter(validRoleId) : [],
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

  function editableAccount() {
    const adminRole = db("roles")
      .select("roles.id")
      .where({ "roles.name": adminRoleName })
      .where(userHasRole(db, db.ref("roles.id")));
    return db.raw("not exists ?", [adminRole]);
  }

  function publicUsers() {
    return db("users").select(
      "id",
      "name",
      "login",
      "role_ids",
      db.raw("? as ??", [editableAccount(), "editable"]),
    );
  }

  async function roleFields(roleIds) {
    if (roleIds === undefined) return {};
    if (
      !Array.isArray(roleIds) ||
      !roleIds.every(validRoleId) ||
      new Set(roleIds).size !== roleIds.length
    ) {
      throw invalidRoles();
    }
    const assignable = await db("roles")
      .whereIn("id", roleIds)
      .whereNot({ name: adminRoleName })
      .pluck("id");
    if (assignable.length !== roleIds.length) throw invalidRoles();
    return { role_ids: JSON.stringify(roleIds) };
  }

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
    request.log.error({ code: error.code }, "Users API request failed");
    return reply
      .code(500)
      .send({ message: "Could not process the users request" });
  });

  fastify.get("/", options, async () => {
    const users = await publicUsers().orderBy("id");
    return users.map(publicUser);
  });

  fastify.get("/roles", options, async () => {
    const roles = await db("roles")
      .select(
        "id",
        "name",
        db.raw("?? <> ? as ??", ["name", adminRoleName, "assignable"]),
      )
      .orderBy("name");
    return roles.map((role) => ({
      ...role,
      assignable: Boolean(role.assignable),
    }));
  });

  fastify.get("/:id", byId, async (request, reply) => {
    const user = await publicUsers().where({ id: request.params.id }).first();
    if (!user) return userNotFound(reply);
    return publicUser(user);
  });

  fastify.post("/", { ...options, bodyLimit: 4096 }, async (request, reply) => {
    const fields = userFields(request.body);
    const password =
      request.body.password === undefined
        ? undefined
        : validatePassword(request.body.password);
    if (
      await db("users")
        .whereRaw("lower(??) = ?", ["login", fields.login])
        .first("id")
    ) {
      return loginConflict(reply);
    }

    const roles = await roleFields(request.body.roleIds);
    const credentials =
      password === undefined
        ? {}
        : { password_hash: await hashPassword(password) };
    const [id] = await db("users").insert({
      ...fields,
      ...roles,
      ...credentials,
    });
    return reply
      .code(201)
      .send(publicUser({ id, ...fields, ...roles, editable: true }));
  });

  fastify.put("/:id", { ...byId, bodyLimit: 4096 }, async (request, reply) => {
    const { id } = request.params;
    const fields = userFields(request.body);
    const user = await publicUsers().where({ id }).first();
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

    const roles = await roleFields(request.body.roleIds);
    const updated = await db("users")
      .where({ id })
      .where(editableAccount())
      .update({ ...fields, ...roles });
    if (!updated) {
      const current = await publicUsers().where({ id }).first();
      if (!current) return userNotFound(reply);
      if (!current.editable) return protectedUser(reply);
    }
    return reply.code(204).send();
  });

  fastify.patch(
    "/:id/password",
    { ...byId, bodyLimit: 4096 },
    async (request, reply) => {
      const { id } = request.params;
      const password = validatePassword(request.body?.password);
      const user = await publicUsers().where({ id }).first();
      if (!user) return userNotFound(reply);
      if (!user.editable) return protectedUser(reply);

      const updated = await db("users")
        .where({ id })
        .where(editableAccount())
        .update({ password_hash: await hashPassword(password) });
      if (!updated) {
        const current = await publicUsers().where({ id }).first();
        return current ? protectedUser(reply) : userNotFound(reply);
      }
      return reply.code(204).send();
    },
  );

  fastify.delete("/:id", byId, async (request, reply) => {
    const { id } = request.params;
    const deleted = await db("users")
      .where({ id })
      .where(editableAccount())
      .delete();
    if (deleted) return reply.code(204).send();
    const user = await publicUsers().where({ id }).first();
    return user ? protectedUser(reply) : userNotFound(reply);
  });
};
