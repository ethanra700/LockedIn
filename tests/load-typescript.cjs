/* eslint-disable @typescript-eslint/no-require-imports */
const { readFileSync } = require("node:fs");
const { join } = require("node:path");
const { compileFunction } = require("node:vm");
const ts = require("typescript");

function loadTypeScript(file, dependencies = {}, globals = {}) {
  const filename = join(__dirname, "..", file);
  const source = ts.transpileModule(readFileSync(filename, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
    fileName: filename,
  }).outputText;
  const loadedModule = { exports: {} };
  const execute = compileFunction(source, ["require", "module", "exports"], {
    filename,
    contextExtensions: [globals],
  });
  execute((name) => dependencies[name] ?? require(name), loadedModule, loadedModule.exports);
  return loadedModule.exports;
}

module.exports = { loadTypeScript };
