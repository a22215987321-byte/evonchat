// A separate stylesheet is loaded only inside the same-origin worker iframe.
const fs = require("fs");
const path = require("path");
const { compile } = require("@tailwindcss/node");
const { Scanner } = require("@tailwindcss/oxide");
const source = path.resolve(__dirname, "../components/worker/taskflow/worker.css");
const output = path.resolve(__dirname, "../public/worker/ui.css");
async function main() {
  const compiler = await compile(fs.readFileSync(source, "utf8"), {
    base: path.dirname(source), onDependency() {},
  });
  // Use an explicit, normalized source root so Windows does not treat a
  // leading './' glob as a literal path. Include the session chrome as well.
  const scanner = new Scanner({ sources: [{
    base: path.resolve(__dirname, "../components/worker"),
    pattern: "**/*.{ts,tsx}", negated: false,
  }] });
  const css = compiler.build(scanner.scan());
  if (!css.includes(".flex {") || !css.includes(".min-w-0 {")) {
    throw new Error("Worker stylesheet is missing required utilities; build stopped.");
  }
  fs.mkdirSync(path.dirname(output), { recursive: true });
  fs.writeFileSync(output, css);
  process.stdout.write("Worker stylesheet generated.\n");
}
main().catch(error => { process.stderr.write(error.message + "\n"); process.exitCode = 1; });
