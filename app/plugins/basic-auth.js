const { checkCredentials } = require("../auth/credentials");

exports.default = require("@fastify/basic-auth");
exports.autoConfig = {
  authenticate: { realm: "Studio" },
  async validate(username, password) {
    if (!(await checkCredentials(username, password))) {
      throw new Error("Invalid credentials");
    }
  },
};
