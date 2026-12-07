const { h } = require("preact");
const { Page } = require("../../.build/pages.cjs");
const { listSupportThreads } = require("../../utils/support/chat");
const { whereEntity } = require("../../utils/entity-id");

async function requireSuper(request) {
  if (!request.account.isSuper)
    throw Object.assign(new Error("Access denied"), { statusCode: 403 });
}

module.exports = async function (fastify) {
  const options = { preHandler: requireSuper };

  fastify.get("/chats", options, async (_request, reply) => {
    const threads = await listSupportThreads(fastify.knex);
    const chats = threads.map(({ uuid, name }) => ({ uuid, name }));
    return reply.preact(h(Page, { ...reply.locals, name: "chats", chats }), {
      document: true,
    });
  });

  fastify.get("/chats/:chatId", options, async (request, reply) => {
    const { chatId } = request.params;
    const chat = await whereEntity(fastify.knex("organizations"), chatId).first(
      "uuid",
      "name",
    );
    if (!chat) return reply.callNotFound();

    return reply.preact(
      h(Page, { ...reply.locals, name: "supportChat", chat }),
      {
        document: true,
      },
    );
  });
};
