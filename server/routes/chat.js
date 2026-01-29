import express from "express";
import fetch from "node-fetch";
import { getLastRepoContext } from "../services/repoState.js";

const router = express.Router();

/**
 * CHAT ROUTE
 * - Answers user questions about the analyzed repository
 * - Uses stored repo overview + metadata
 * - Uses GPT4All API (Mini Orca loaded in UI)
 * - Fully defensive against HTML / invalid responses
 */
router.post("/", async (req, res) => {
  try {
    const { question } = req.body;

    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Question missing" });
    }

    const repoContext = getLastRepoContext();

    // 🔍 DEBUG (keep this)
    console.log("CHAT CONTEXT:", repoContext);

    if (!repoContext) {
      return res.json({
        answer: "Please analyze a repository first."
      });
    }

    if (!process.env.LOCAL_LLM_URL) {
      return res.json({
        answer: "Local LLM is not connected."
      });
    }

    // 🔥 STRONG, GROUNDED PROMPT
    const prompt = `
You are a senior software engineer mentoring a newcomer.

Repository context:
- Overview: ${repoContext.overview}
- File count: ${repoContext.fileCount}
- Repository size: ${repoContext.isTinyRepo ? "Small" : "Medium / Large"}

User question:
${question}

Instructions:
- Answer strictly based on the repository
- Be confident and accurate
- Explain intent, architecture, or usage when relevant
- If information is missing, say so clearly
- Do NOT hallucinate
- Do NOT use meta commentary
- Do NOT reveal internal reasoning
`;

    let response;
    try {
      response = await fetch(process.env.LOCAL_LLM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          // ✅ CORRECT GPT4All API MODEL ID
          model: "gpt4all",
          messages: [{ role: "user", content: prompt }],
          temperature: 0.3,
          max_tokens: 350
        })
      });
    } catch (networkErr) {
      console.error("LLM network error:", networkErr);
      return res.json({
        answer: "Could not reach the local AI model."
      });
    }

    let rawText;
    try {
      rawText = await response.text();

      if (!rawText || rawText.trim().length === 0) {
        throw new Error("Empty LLM response");
      }

      // 🛡️ VERY IMPORTANT: prevent HTML crashes
      if (rawText.trim().startsWith("<")) {
        throw new Error("LLM returned HTML instead of JSON");
      }
    } catch (readErr) {
      console.error("LLM read error:", readErr);
      return res.json({
        answer: "AI returned an invalid response."
      });
    }

    let data;
    try {
      data = JSON.parse(rawText);
    } catch (parseErr) {
      console.error("LLM JSON parse error:", parseErr);
      return res.json({
        answer: "AI response could not be parsed."
      });
    }

    const answer =
      data?.choices?.[0]?.message?.content ||
      "AI did not return a valid answer.";

    return res.json({ answer });

  } catch (err) {
    console.error("Chat route fatal error:", err);
    return res.status(500).json({
      answer: "An unexpected error occurred in the chat system."
    });
  }
});

export default router;
