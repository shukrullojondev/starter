const cookie = require("@fastify/cookie");

module.exports = async function cookiePlugin(fastify) {
  fastify.register(cookie, { secret: fastify.adminAuth.sessionKey });
};
module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = { name: "cookie", dependencies: ["admin-auth"] };
