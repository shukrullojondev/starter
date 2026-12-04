const path = require("node:path");

exports.default = require("@fastify/static");

/**
 * @type {import('@fastify/static').FastifyStaticOptions}
 */
const autoConfig = {
  root: path.join(__dirname, "..", "public"),
  prefix: "/assets/",
};

exports.autoConfig = autoConfig;
