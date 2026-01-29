import express from "express";
import fs from "fs";
import path from "path";

const router = express.Router();

// This will be set by analyze.js
let CURRENT_REPO_DIR = null;

// Allow analyze route to set repo dir
export function setRepoDir(dir) {
  CURRENT_REPO_DIR = dir;
}

// Read file content
router.post("/", (req, res) => {
  try {
    if (!CURRENT_REPO_DIR) {
      return res.status(400).json({ error: "No repository analyzed yet." });
    }

    const { path: relativePath } = req.body;
    if (!relativePath) {
      return res.status(400).json({ error: "File path missing." });
    }

    // Prevent path traversal
    const safePath = path.normalize(relativePath).replace(/^(\.\.(\/|\\|$))+/, "");

    const fullPath = path.join(CURRENT_REPO_DIR, safePath);

    if (!fs.existsSync(fullPath)) {
      return res.status(404).json({ error: "File not found." });
    }

    const content = fs.readFileSync(fullPath, "utf-8");
    res.json({ content });
  } catch (err) {
    console.error("FILE READ ERROR:", err);
    res.status(500).json({ error: "Failed to read file." });
  }
});

export default router;
