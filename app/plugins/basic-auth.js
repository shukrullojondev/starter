const { organizationCookie } = require("../utils/auth/session");
const basicAuth = require("@fastify/basic-auth");
const { loadAdminAuth } = require("../utils/auth/credentials");

module.exports = async function adminAuthPlugin(fastify) {
  const adminAuth = await loadAdminAuth(fastify.knex);
  fastify.decorate("adminAuth", adminAuth);
  fastify.decorateRequest("account", null);
  fastify.register(basicAuth, {
    authenticate: { realm: "Studio" },
    async validate(username, password, request) {
      request.account = await adminAuth.verify(
        username,
        password,
        request.cookies[organizationCookie],
      );
      if (!request.account) {
        throw new Error("Invalid credentials");
      }
    },
  });
};
module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = {
  name: "admin-auth",
  dependencies: ["knex"],
};
