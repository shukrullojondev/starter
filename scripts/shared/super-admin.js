const { randomBytes } = require("node:crypto");
const {
  findSuper,
  superRoleName,
} = require("../../app/utils/auth/credentials");
const { openDatabase } = require("../../app/plugins/knex");

async function updateSuperAdmin(update) {
  const db = openDatabase();
  try {
    if (!(await db.schema.hasColumn("users", "uuid"))) {
      throw new Error("Run npm run migrate first.");
    }

    const { login, password } = await db.transaction(async (trx) => {
      const role = await trx("roles")
        .where({ name: superRoleName })
        .forUpdate()
        .first("id");
      if (!role) throw new Error("Run npm run seed first.");

      const admin = await findSuper(trx, role.id);
      const password = randomBytes(24).toString("base64url");
      const login = await update(trx, role.id, admin, password);
      return { login, password };
    });

    console.log(`Login: ${login}\nPassword: ${password}`);
  } finally {
    await db.destroy();
  }
}

function reportError(error) {
  console.error(
    error.code ? `Database operation failed (${error.code}).` : error.message,
  );
  process.exitCode = 1;
}

module.exports = { updateSuperAdmin, reportError };
