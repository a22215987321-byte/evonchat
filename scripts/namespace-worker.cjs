// Mechanical import rewrite for the copied, EVONCHAT-owned Taskflow sources.
const fs = require("fs");
const path = require("path");
const root = path.resolve(__dirname, "../components/worker/taskflow");
function visit(directory) {
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isSymbolicLink()) throw new Error("Worker source must not contain symlinks");
    if (entry.isDirectory()) visit(file);
    else if (/\.(tsx?|jsx?)$/.test(file)) {
      const source = fs.readFileSync(file, "utf8");
      const result = source.replace(/(["'])@\//g, "$1@worker/");
      if (source !== result) fs.writeFileSync(file, result);
    }
  }
}
visit(root);
