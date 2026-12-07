const { GraphQLError, parse } = require("graphql");
const { GRAPHQL_TRANSPORT_WS_PROTOCOL } = require("graphql-ws");
const { makeHandler } = require("graphql-ws/use/@fastify/websocket");
const { authenticateSession } = require("../../../utils/auth/session");
const {
  chatResolvers,
  schema,
  accessDenied,
} = require("../../../utils/support/chat");
const operations = require("../../../utils/support/operations");

const documents = new Map(
  Object.values(operations).map((source) => [source, parse(source)]),
);

function publicErrors(request, errors) {
  return errors.map((error) => {
    const cause = error.cause ?? error.originalError;
    if (cause && !(cause instanceof GraphQLError)) {
      request.log.error({ code: cause.code }, "Support chat error");
      return new GraphQLError("Support chat error");
    }
    return cause ?? error;
  });
}

module.exports = async function supportChat(fastify) {
  const rootValue = chatResolvers(fastify.knex);
  const handler = makeHandler({
    schema,
    rootValue,
    async onSubscribe({ extra: { request }, subscriptions }, _id, payload) {
      const document = documents.get(payload.query);
      if (!document || Object.keys(subscriptions).length > 5) {
        return [new GraphQLError("Unsupported chat operation")];
      }
      if (!(await authenticateSession(request))) return [accessDenied()];
      return {
        schema,
        document,
        rootValue,
        variableValues: payload.variables,
        contextValue: { account: request.account, request },
      };
    },
    onError({ extra: { request } }, _id, _payload, errors) {
      return publicErrors(request, errors);
    },
    onNext({ extra: { request } }, _id, _payload, _args, result) {
      if (!result.errors) return;
      return {
        ...result,
        errors: publicErrors(request, result.errors),
      };
    },
  });

  fastify.get(
    "/",
    {
      websocket: true,
      config: { websocketSession: true },
      async preValidation(request, reply) {
        const protocols =
          request.headers["sec-websocket-protocol"]?.split(/,\s*/);
        if (!protocols?.includes(GRAPHQL_TRANSPORT_WS_PROTOCOL)) {
          return reply.code(400).send();
        }
      },
    },
    handler,
  );
};
