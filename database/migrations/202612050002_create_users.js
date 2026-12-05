exports.up = function (knex) {
  return knex.schema.createTable("users", (table) => {
    table.increments("id");
    table.string("name", 80).notNullable();
    table.string("login", 255).notNullable().unique();
    table.string("password_hash", 255);
    table.integer("role_id").unsigned().references("id").inTable("roles");
  });
};

exports.down = function (knex) {
  return knex.schema.dropTable("users");
};
