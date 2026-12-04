const cookie = require("@fastify/cookie");
const { getSessionKey } = require("../auth/credentials");

module.exports = async function cookiePlugin(fastify) {
  fastify.register(cookie, { secret: await getSessionKey() });
};
module.exports[Symbol.for("skip-override")] = true;
