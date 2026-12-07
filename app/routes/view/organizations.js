const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");

module.exports = async function (fastify) {
  fastify.get("/organizations", async (request, reply) => {
    if (!request.account.isSuper)
      throw Object.assign(new Error("Access denied"), { statusCode: 403 });
    return reply.preact(h(Page, { ...reply.locals, name: "organizations" }), {
      document: true,
    });
  });
};
