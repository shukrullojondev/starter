const basicAuth = require("@fastify/basic-auth");
const { loadAdminAuth } = require("../auth/credentials");

module.exports = async function adminAuthPlugin(fastify) {
  const adminAuth = await loadAdminAuth(fastify.knex);
  fastify.decorate("adminAuth", adminAuth);
  fastify.register(basicAuth, {
    authenticate: { realm: "Studio" },
    async validate(username, password) {
      if (!(await adminAuth.verify(username, password))) {
        throw new Error("Invalid credentials");
      }
    },
  });
};
module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = { name: "admin-auth", dependencies: ["knex"] };
