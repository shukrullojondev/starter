const { mkdir, readFile, writeFile } = require("node:fs/promises");
const path = require("node:path");
const postcss = require("postcss");
const tailwind = require("@tailwindcss/postcss");

async function buildCss() {
  const appDir = path.resolve(__dirname, "../../app");
  const from = path.join(appDir, "tailwind.css");
  const to = path.join(appDir, "public", "css", "styles.css");
  const css = await readFile(from, "utf8");
  const result = await postcss([tailwind({ base: appDir })]).process(css, {
    from,
    to,
    map: false,
  });
  await mkdir(path.dirname(to), { recursive: true });
  await writeFile(to, result.css);
}

module.exports = buildCss;

if (require.main === module) {
  buildCss().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
