const { createHmac, scrypt, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const { adminTable, findAdmin, openDatabase } = require("../../database/admin");

const derivePassword = promisify(scrypt);
let credentials;

async function readCredentials() {
  const db = openDatabase();
  try {
    if (!(await db.schema.hasTable(adminTable))) return;
    const admin = await findAdmin(db);
    const [, salt, hex] = /^([\w-]+):([a-f0-9]{128})$/i.exec(admin?.password_hash ?? "") ?? [];
    if (!admin?.username || !hex) return;
    return { username: admin.username, salt, passwordHash: Buffer.from(hex, "hex") };
  } finally {
    await db.destroy();
  }
}

async function getSessionKey() {
  const admin = await (credentials ??= readCredentials());
  if (!admin) return;
  return createHmac("sha256", admin.passwordHash).update(`fastify-starter/session/${admin.username}`).digest();
}

async function checkCredentials(username, password) {
  const admin = await (credentials ??= readCredentials());
  if (!admin || username !== admin.username || typeof password !== "string" || !password) {
    return false;
  }
  const derived = await derivePassword(password, admin.salt, 64);
  return timingSafeEqual(derived, admin.passwordHash);
}

module.exports = { checkCredentials, getSessionKey };
