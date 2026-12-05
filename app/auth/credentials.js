const { createHmac, randomBytes, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const derivePassword = promisify(scrypt);
const adminRoleName = "admin";

async function hashPassword(password) {
  const salt = randomBytes(16).toString("hex");
  const hash = await derivePassword(password, salt, 64);
  return `${salt}:${hash.toString("hex")}`;
}

function userHasRole(db, roleId) {
  if (db.client.config.client === "sqlite3") {
    return db.raw(
      "exists (select 1 from json_each(case when json_valid(??) then ?? end) where typeof(key) = 'integer' and type = 'integer' and value = ?)",
      ["users.role_ids", "users.role_ids", roleId],
    );
  }
  return db.raw("json_type(??) = 'ARRAY' and json_contains(??, json_array(?))", [
    "users.role_ids",
    "users.role_ids",
    roleId,
  ]);
}

function usersWithRole(db, roleId) {
  return db("users").where(userHasRole(db, roleId));
}

function findAdmin(db, roleId) {
  return usersWithRole(db, roleId)
    .whereNotNull("users.password_hash")
    .orderBy("users.id")
    .first("users.id", "users.login", "users.password_hash");
}

async function loadAdminAuth(db) {
  const role = (await db.schema.hasColumn("users", "role_ids"))
    ? await db("roles").where({ name: adminRoleName }).first("id")
    : undefined;
  const admin = role ? await findAdmin(db, role.id) : undefined;
  const [, salt, hex] = /^([\w-]+):([a-f0-9]{128})$/i.exec(admin?.password_hash ?? "") ?? [];
  const passwordHash = admin?.login && hex ? Buffer.from(hex, "hex") : null;
  const sessionKey = passwordHash
    ? createHmac("sha256", passwordHash).update(`fastify-starter/session/${admin.login}`).digest()
    : undefined;

  return {
    sessionKey,
    async verify(username, password) {
      if (!passwordHash || username !== admin.login || typeof password !== "string" || !password) {
        return false;
      }
      return timingSafeEqual(await derivePassword(password, salt, 64), passwordHash);
    },
  };
}

module.exports = { adminRoleName, findAdmin, hashPassword, loadAdminAuth, userHasRole, usersWithRole };
