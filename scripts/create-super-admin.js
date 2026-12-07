const { v7 } = require("uuid");
const { hashPassword } = require("../app/utils/auth/credentials");
const { reportError, updateSuperAdmin } = require("./shared/super-admin");

async function createSuperAdmin(login) {
  if (login === "--reset")
    throw new Error("Run npm run reset-super-admin-password instead.");
  if (!/^[\w.-]+$/.test(login) || login.length > 255) {
    throw new Error(
      "Use 1–255 letters A-Z, digits, dots, underscores or hyphens in the login.",
    );
  }

  await updateSuperAdmin(async (db, roleId, admin, password) => {
    if (admin) {
      throw new Error(
        "A super administrator already exists. Run npm run reset-super-admin-password.",
      );
    }
    if (await db("users").where({ login }).first("id")) {
      throw new Error("That login is already in use.");
    }

    await db("users").insert({
      uuid: v7(),
      name: login.slice(0, 80),
      login,
      role_ids: JSON.stringify([roleId]),
      password_hash: await hashPassword(password),
    });
    return login;
  });
}

createSuperAdmin(process.argv[2] ?? "admin").catch(reportError);
