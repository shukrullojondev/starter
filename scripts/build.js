function build() {
  return Promise.all([
    require("./shared/build-css")(),
    require("./shared/build-ui")(),
  ]);
}

module.exports = build;

if (require.main === module) {
  build().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
