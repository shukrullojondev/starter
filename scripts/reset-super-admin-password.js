const { hashPassword, usersWithRole } = require("../app/utils/auth/credentials");
const { reportError, updateSuperAdmin } = require("./shared/super-admin");

updateSuperAdmin(async (db, roleId, admin, password) => {
  if (!admin) throw new Error("Run npm run create-super-admin first.");

  const updated = await usersWithRole(db, roleId)
    .where({ id: admin.id, password_hash: admin.password_hash })
    .update({ password_hash: await hashPassword(password) });
  if (!updated) {
    throw new Error(
      "The super administrator changed during the reset. Run the command again.",
    );
  }
  return admin.login;
}).catch(reportError);
