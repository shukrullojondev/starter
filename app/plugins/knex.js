const knex = require("knex");
const databases = require("../../database/knexfile");

function openDatabase() {
  const environment = process.env.NODE_ENV || "development";
  if (!Object.hasOwn(databases, environment)) {
    throw new Error("NODE_ENV must match an environment in database/knexfile.js.");
  }
  return knex(databases[environment]);
}

module.exports = async function knexPlugin(fastify) {
  const db = openDatabase();
  fastify.decorate("knex", db);
  fastify.addHook("onClose", () => db.destroy());
};
module.exports.openDatabase = openDatabase;
module.exports[Symbol.for("skip-override")] = true;
module.exports[Symbol.for("plugin-meta")] = { name: "knex" };
