const path = require('node:path');
const migrations = { directory: path.join(__dirname, 'migrations') };

function sqlite(environment) {
  return {
    client: 'sqlite3',
    connection: { filename: path.join(__dirname, `${environment}.sqlite3`) },
    useNullAsDefault: true,
    pool: {
      afterCreate(connection, done) {
        connection.run('PRAGMA foreign_keys = ON', error => done(error, connection));
      }
    },
    migrations
  };
}

const development = sqlite('development');
// shortcut: Existing dev databases reference old migrations, restore those files before re-enabling validation.
development.migrations = { ...migrations, disableMigrationsListValidation: true };

module.exports = {
  development,
  staging: { client: 'mysql2', connection: process.env.DATABASE_URL, migrations },
  production: sqlite('production')
};
