module.exports = async function (fastify) {
  fastify.addHook("onRequest", fastify.auth([fastify.basicAuth]));
};
