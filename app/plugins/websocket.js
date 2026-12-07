exports.default = require("@fastify/websocket");
const { handleProtocols } = require("graphql-ws");
exports.autoConfig = { options: { maxPayload: 16 * 1024, handleProtocols } };
