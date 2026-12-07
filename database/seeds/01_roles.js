const { v7 } = require("uuid");

exports.seed = function (knex) {
  return knex("roles")
    .insert(["admin", "user", "super"].map((name) => ({ name, uuid: v7() })))
    .onConflict("name")
    .ignore();
};
