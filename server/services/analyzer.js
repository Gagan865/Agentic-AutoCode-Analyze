import fs from "fs";
import path from "path";

function walk(dir, base, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === ".git" || entry.name === "node_modules") continue;

    const full = path.join(dir, entry.name);
    const rel = path.relative(base, full);

    if (entry.isDirectory()) {
      walk(full, base, files);
    } else {
      files.push(rel);
    }
  }
  return files;
}

function readReadme(repoDir) {
  const names = ["README.md", "Readme.md", "readme.md"];
  for (const n of names) {
    const p = path.join(repoDir, n);
    if (fs.existsSync(p)) {
      return fs.readFileSync(p, "utf8").slice(0, 2000);
    }
  }
  return "";
}

export function buildRepoContext(repoDir) {
  const files = walk(repoDir, repoDir);
  const readme = readReadme(repoDir);

  return {
    fileCount: files.length,
    files,
    readme,
    isTinyRepo: files.length <= 2
  };
}
