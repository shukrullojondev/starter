const { randomBytes, scryptSync } = require("node:crypto");
const { adminId, adminTable, findAdmin, openDatabase } = require("../database/admin");

async function configureAdmin(username, reset) {
  if (!reset && (!/^[\w.-]+$/.test(username) || username.length > 255)) {
    throw new Error("Use 1–255 letters A-Z, digits, dots, underscores or hyphens in the login.");
  }

  const db = openDatabase();
  let password;
  try {
    if (!(await db.schema.hasTable(adminTable))) {
      throw new Error("Run npm run migrate to create the admin table first.");
    }
    const admin = await findAdmin(db);
    if (reset && !admin) throw new Error("Run npm run create-admin first.");
    if (!reset && admin) throw new Error("An administrator already exists. Use npm run reset-admin-password.");

    password = randomBytes(24).toString("base64url");
    const salt = randomBytes(16).toString("hex");
    const hash = scryptSync(password, salt, 64).toString("hex");
    const passwordHash = `${salt}:${hash}`;
    if (reset) {
      username = admin.username;
      const updated = await db(adminTable)
        .where({ id: adminId, password_hash: admin.password_hash })
        .update({ password_hash: passwordHash });
      if (!updated) throw new Error("The admin password changed during the reset. Run the command again.");
    } else {
      await db(adminTable).insert({ id: adminId, username, password_hash: passwordHash });
    }
  } finally {
    await db.destroy();
  }

  console.log(`Login: ${username}\nPassword: ${password}`);
}

const argument = process.argv[2];
configureAdmin(argument ?? "admin", argument === "--reset").catch((error) => {
  if (error.code === "SQLITE_CONSTRAINT" || error.code === "ER_DUP_ENTRY") {
    console.error("An administrator already exists.");
  } else {
    console.error(error.code ? `Database operation failed (${error.code}).` : error.message);
  }
  process.exitCode = 1;
});
