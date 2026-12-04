const path = require("node:path");

exports.default = require("@fastify/view");

/**
 * @type {import('@fastify/view').FastifyViewOptions}
 */
const autoConfig = {
  engine: {
    ejs: require("ejs"),
  },
  root: path.join(__dirname, "..", "templates"),
};

exports.autoConfig = autoConfig;
