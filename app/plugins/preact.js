const { renderToString } = require("preact-render-to-string");

module.exports = async function preactPlugin(fastify) {
  fastify.decorateReply("preact", function (element) {
    return this.type("text/html; charset=utf-8").send(renderToString(element));
  });
};

module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = { name: "preact" };
