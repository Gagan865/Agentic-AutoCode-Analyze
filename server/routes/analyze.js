import express from "express";
import fs from "fs";
import path from "path";
import simpleGit from "simple-git";
import fetch from "node-fetch";
import { buildRepoContext } from "../services/analyzer.js";
import { setRepoDir } from "./file.js";
import { setLastRepoContext } from "../services/repoState.js";

const router = express.Router();
const git = simpleGit();

/**
 * ANALYZE ROUTE
 * - Clone repository
 * - Build static repo context
 * - Generate project overview (LLM only for small repos)
 * - Store context for chatbot usage
 */
router.post("/", async (req, res) => {
  console.log("===== ANALYZE ROUTE HIT =====");

  try {
    const { repo } = req.body;
    if (!repo) {
      return res.status(400).json({ error: "Repo URL is required" });
    }

    const id = Date.now().toString();
    const repoDir = path.join("repos", id);

    console.log("Repo:", repo);
    console.log("Repo dir:", repoDir);

    fs.mkdirSync(repoDir, { recursive: true });
    console.log("Directory created");

    console.log("Cloning repo...");
    await git.clone(repo, repoDir, ["--depth", "1"]);
    setRepoDir(repoDir);
    console.log("Clone successful");

    console.log("Building static repo context...");
    const context = buildRepoContext(repoDir);
    console.log("Context:", {
      fileCount: context.fileCount,
      isTinyRepo: context.isTinyRepo
    });

    // ---------- DEFAULT OVERVIEW ----------
    let aiExplanation =
      context.isTinyRepo
        ? "This is a minimal repository primarily used for demonstration or testing purposes."
        : "Repository analyzed successfully. You can explore the files to understand the project structure and behavior.";

    // ---------- LLM OVERVIEW (ONLY FOR SMALL REPOS) ----------
    if (
      !context.isTinyRepo &&
      context.fileCount < 80 &&
      process.env.LOCAL_LLM_URL
    ) {
      console.log("Preparing project overview prompt...");

      // README (small slice)
      let readme = "";
      const readmePath = path.join(repoDir, "README.md");
      if (fs.existsSync(readmePath)) {
        readme = fs.readFileSync(readmePath, "utf8").slice(0, 1200);
      }

      // package.json
      let packageJson = "";
      const pkgPath = path.join(repoDir, "package.json");
      if (fs.existsSync(pkgPath)) {
        packageJson = fs.readFileSync(pkgPath, "utf8");
      }

      // Top-level structure
      const topLevelFiles = fs.readdirSync(repoDir).join(", ");

      const overviewPrompt = `
You are a senior software architect.

Using ONLY the repository information below, explain the project clearly.

Explain:
1. What the project does
2. Problem it solves
3. Tech stack used
4. Core concepts or architecture
5. Real-world applications
6. How a beginner should approach it

Repository structure:
${topLevelFiles}

package.json:
${packageJson}

README:
${readme}

Rules:
- Do NOT assume features not present
- Do NOT hallucinate
- Keep explanation concise and confident
`;

      try {
        console.log("Calling LLM for project overview...");
        const llmResponse = await fetch(process.env.LOCAL_LLM_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: "gpt4all",
            messages: [{ role: "user", content: overviewPrompt }],
            max_tokens: 250
          })
        });

        const llmData = await llmResponse.json();
        aiExplanation =
          llmData?.choices?.[0]?.message?.content || aiExplanation;
      } catch (llmErr) {
        console.error("⚠️ LLM OVERVIEW FAILED:", llmErr);
      }
    } else {
      console.log("Skipping LLM overview (repo too large or LLM unavailable)");
    }

    // ---------- STORE CONTEXT FOR CHATBOT ----------
    setLastRepoContext({
      overview: aiExplanation,
      fileCount: context.fileCount,
      isTinyRepo: context.isTinyRepo
    });

    console.log("===== ANALYZE ROUTE END =====");

    return res.json({
      context,
      aiExplanation
    });
  } catch (err) {
    console.error("❌ ANALYZE ERROR:", err);
    return res.status(500).json({ error: err.message });
  }
});

export default router;
