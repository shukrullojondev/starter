exports.seed = function (knex) {
  return knex("roles")
    .insert([{ name: "admin" }, { name: "user" }])
    .onConflict("name")
    .ignore();
};
