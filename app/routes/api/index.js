/**
 *
 * @param {import('fastify').FastifyInstance} fastify
 * @param {Record<string, string>} options
 */
module.exports = async function (fastify, options) {
  fastify.get("/", async (request, reply) => {
    return reply.send("Hello, World!");
  });
};
