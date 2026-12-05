const { randomBytes } = require("node:crypto");
const { adminRoleName, findAdmin, hashPassword, usersWithRole } = require("../app/auth/credentials");
const { openDatabase } = require("../app/plugins/knex");

async function configureAdmin(username, reset) {
  if (!reset && (!/^[\w.-]+$/.test(username) || username.length > 255)) {
    throw new Error("Use 1–255 letters A-Z, digits, dots, underscores or hyphens in the login.");
  }

  const db = openDatabase();
  try {
    if (!(await db.schema.hasColumn("users", "role_ids"))) {
      throw new Error("Run npm run migrate first.");
    }

    const credentials = await db.transaction(async (trx) => {
      // Serialize admin changes on MySQL. SQLite serializes writes to the database.
      const role = await trx("roles").where({ name: adminRoleName }).forUpdate().first("id");
      if (!role) throw new Error("Run npm run seed first.");

      const admin = await findAdmin(trx, role.id);
      if (reset && !admin) throw new Error("Run npm run create-admin first.");
      if (!reset && admin) throw new Error("An administrator already exists. Use npm run reset-admin-password.");
      if (!reset && (await trx("users").where({ login: username }).first("id"))) {
        throw new Error("That login is already in use.");
      }

      const password = randomBytes(24).toString("base64url");
      const passwordHash = await hashPassword(password);
      if (reset) {
        const updated = await usersWithRole(trx, role.id)
          .where({ id: admin.id, password_hash: admin.password_hash })
          .update({ password_hash: passwordHash });
        if (!updated) throw new Error("The administrator changed during the reset. Run the command again.");
      } else {
        await trx("users").insert({
          name: username.slice(0, 80),
          login: username,
          role_ids: JSON.stringify([role.id]),
          password_hash: passwordHash,
        });
      }
      return { login: admin?.login ?? username, password };
    });

    console.log(`Login: ${credentials.login}\nPassword: ${credentials.password}`);
  } finally {
    await db.destroy();
  }
}

const argument = process.argv[2];
configureAdmin(argument ?? "admin", argument === "--reset").catch((error) => {
  console.error(error.code ? `Database operation failed (${error.code}).` : error.message);
  process.exitCode = 1;
});
