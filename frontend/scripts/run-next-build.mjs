import { spawn } from "node:child_process";
import { createRequire } from "node:module";
import fs from "node:fs/promises";
import path from "node:path";

const require = createRequire(import.meta.url);
const workspaceRoot = path.resolve(import.meta.dirname, "..");
const distDirName =
  process.env.NEXT_DIST_DIR?.trim() || path.join("..", ".next-frontend-out");

async function main() {
  await fs.rm(path.resolve(workspaceRoot, distDirName), {
    recursive: true,
    force: true,
  });

  const nextBin = require.resolve("next/dist/bin/next");
  const child = spawn(
    process.execPath,
    [nextBin, "build", "--webpack"],
    {
      cwd: workspaceRoot,
      stdio: "inherit",
      env: {
        ...process.env,
        NEXT_DIST_DIR: distDirName,
      },
    },
  );

  child.on("exit", (code) => {
    process.exit(code ?? 1);
  });

  child.on("error", (error) => {
    console.error(error);
    process.exit(1);
  });
}

await main();
