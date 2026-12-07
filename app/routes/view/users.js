const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");

module.exports = async function (fastify) {
  fastify.get("/users", async (request, reply) => {
    if (!request.account.canManageUsers)
      throw Object.assign(new Error("Access denied"), { statusCode: 403 });
    return reply.preact(h(Page, { ...reply.locals, name: "users" }), {
      document: true,
    });
  });
};
