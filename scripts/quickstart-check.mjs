import { spawn } from "node:child_process";
import { resolve } from "node:path";

const root = resolve(process.cwd());
const cli = resolve(root, "src/cli.ts");
const tsxCli = resolve(root, "node_modules/tsx/dist/cli.mjs");

function run(args, label) {
  return new Promise((resolvePromise, reject) => {
    const child = spawn(process.execPath, [tsxCli, cli, ...args], {
      cwd: root,
      stdio: ["ignore", "pipe", "pipe"],
      shell: false
    });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });
    child.on("close", (code) => {
      if (code !== 0) {
        reject(new Error(`${label} failed (${code}): ${stderr || stdout}`));
        return;
      }
      resolvePromise(stdout);
    });
  });
}

const demo = await run(
  [
    "serve",
    "--config",
    "examples/config.example.json",
    "--demo",
    "Find and read the repository README file."
  ],
  "demo serve"
);

if (!demo.includes('"demo": true') && !demo.includes('"demo":true')) {
  throw new Error("quickstart demo payload missing demo:true");
}
if (!demo.includes("filesystem.read_file")) {
  throw new Error("quickstart demo did not hit filesystem.read_file");
}

const compare = await run(
  ["compare", "--synthetic", "80", "--runs", "1", "--limit", "3"],
  "compare"
);
if (!compare.includes("facadec_hybrid")) {
  throw new Error("quickstart compare missing facadec_hybrid arm");
}

console.log("quickstart: demo + compare OK");
