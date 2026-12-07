const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");

module.exports = async function (fastify) {
  fastify.get("/about", async (_request, reply) =>
    reply.redirect(`${reply.locals.langPrefix}/contacts`, 301),
  );

  fastify.get("/contacts", async (request, reply) => {
    if (request.account.isSuper) {
      return reply.redirect(`${reply.locals.langPrefix}/chats`);
    }
    return reply.preact(h(Page, { ...reply.locals, name: "contacts" }), {
      document: true,
    });
  });

  fastify.get("/contacts/chat", async (request, reply) => {
    if (request.account.isSuper) {
      return reply.redirect(`${reply.locals.langPrefix}/chats`);
    }
    return reply.preact(h(Page, { ...reply.locals, name: "supportChat" }), {
      document: true,
    });
  });
};
