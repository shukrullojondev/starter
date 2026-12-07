const { renderToString } = require("preact-render-to-string");

module.exports = async function preactPlugin(fastify) {
  fastify.decorateReply("locals", null);
  fastify.decorateReply(
    "preact",
    function (element, { document = false } = {}) {
      const html = renderToString(element);
      return this.type("text/html; charset=utf-8").send(
        document ? "<!doctype html>" + html : html,
      );
    },
  );
};

module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = { name: "preact" };
