const { globSync } = require("node:fs");
const { readdir, rm } = require("node:fs/promises");
const path = require("node:path");
const esbuild = require("esbuild");

const islandSuffix = ".island.jsx";

async function buildUi() {
  const absWorkingDir = path.resolve(__dirname, "../..");
  const templates = path.join(absWorkingDir, "app/templates");
  const islands = globSync("**/*" + islandSuffix, { cwd: templates })
    .sort()
    .map((file) => ({
      file: path.join(templates, file),
      name: path.basename(file, islandSuffix),
    }));

  if (new Set(islands.map(({ name }) => name)).size !== islands.length) {
    throw new Error("Interactive JSX files must have unique .island.jsx names");
  }

  const registry = islands.map(
    ({ file }, index) => `import Island${index} from ${JSON.stringify(file)};`,
  );
  const names = islands.map(
    ({ name }, index) => `[Island${index}, ${JSON.stringify(name)}]`,
  );
  const modules = new Map([
    [
      "template:islands",
      registry.join("\n") + `\nexport default new Map([${names.join(",")}]);`,
    ],
  ]);

  const browserEntries = islands.map(({ file, name }) => {
    const entry = "template:hydrate:" + name;
    modules.set(
      entry,
      `
      import { h, hydrate } from "preact";
      import Component from ${JSON.stringify(file)};
      const name = ${JSON.stringify(name)};
      for (const root of document.querySelectorAll("[data-island=" + CSS.escape(name) + "]")) {
        hydrate(h(Component, JSON.parse(root.dataset.props)), root);
      }
    `,
    );
    return { in: entry, out: name };
  });

  const options = {
    absWorkingDir,
    bundle: true,
    jsx: "automatic",
    jsxImportSource: "preact",
    plugins: [
      {
        name: "template-islands",
        setup(build) {
          build.onResolve({ filter: /^template:/ }, ({ path }) => ({
            path,
            namespace: "template",
          }));
          build.onLoad({ filter: /.*/, namespace: "template" }, ({ path }) => ({
            contents: modules.get(path),
            resolveDir: absWorkingDir,
          }));
        },
      },
    ],
  };

  const outdir = path.join(absWorkingDir, "app/public/js");
  const [browser] = await Promise.all([
    esbuild.build({
      ...options,
      entryPoints: browserEntries,
      outdir,
      platform: "browser",
      format: "esm",
      splitting: true,
      entryNames: "[name].bundle",
      chunkNames: "shared-[hash]",
      minify: true,
      metafile: true,
    }),
    esbuild.build({
      ...options,
      entryPoints: ["app/templates/pages/index.jsx"],
      outfile: "app/.build/pages.cjs",
      platform: "node",
      format: "cjs",
      packages: "external",
    }),
  ]);

  const current = new Set(
    Object.keys(browser.metafile.outputs).map((file) => path.basename(file)),
  );
  const outdated = (await readdir(outdir)).filter(
    (file) =>
      /^(?:.+\.bundle|shared-[A-Z0-9]+)\.js$/.test(file) && !current.has(file),
  );
  await Promise.all(outdated.map((file) => rm(path.join(outdir, file))));
}

module.exports = buildUi;
