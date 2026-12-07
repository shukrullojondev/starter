const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");

module.exports = async function (fastify) {
  fastify.get("/", async (request, reply) =>
    reply.preact(h(Page, { ...reply.locals, name: "home" }), {
      document: true,
    }),
  );
};
