const { createHmac, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");

const derivePassword = promisify(scrypt);
const adminTable = "admin_account";
const adminId = 1;

function findAdmin(db) {
  return db(adminTable).where({ id: adminId }).first("username", "password_hash");
}

async function loadAdminAuth(db) {
  const admin = await db.schema.hasTable(adminTable) ? await findAdmin(db) : undefined;
  const [, salt, hex] = /^([\w-]+):([a-f0-9]{128})$/i.exec(admin?.password_hash ?? "") ?? [];
  const passwordHash = admin?.username && hex ? Buffer.from(hex, "hex") : null;
  const sessionKey = passwordHash
    ? createHmac("sha256", passwordHash).update(`fastify-starter/session/${admin.username}`).digest()
    : undefined;

  return {
    sessionKey,
    async verify(username, password) {
      if (!passwordHash || username !== admin.username || typeof password !== "string" || !password) {
        return false;
      }
      return timingSafeEqual(await derivePassword(password, salt, 64), passwordHash);
    },
  };
}

module.exports = { adminId, adminTable, findAdmin, loadAdminAuth };
