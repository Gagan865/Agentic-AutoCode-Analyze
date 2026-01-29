import express from "express";
import fetch from "node-fetch";

const router = express.Router();

/**
 * EXPLAIN FILE ROUTE
 * - Explains a selected file
 * - NEVER crashes if LLM fails
 */
router.post("/", async (req, res) => {
  try {
    const { filePath, content } = req.body;

    if (!content || content.trim().length === 0) {
      return res.json({
        explanation: "No file content provided to explain."
      });
    }

    // If LLM is not configured, return safe fallback
    if (!process.env.LOCAL_LLM_URL) {
      return res.json({
        explanation:
          "AI explanation unavailable. Local LLM is not configured."
      });
    }

    const prompt = `
You are a senior software engineer.

Explain ONLY what is present in this file.

File path:
${filePath}

Code:
${content}

Rules:
- Do NOT assume other files
- Do NOT hallucinate
- Explain purpose, not every line
- Be concise and accurate
`;

    let response;
    try {
      response = await fetch(process.env.LOCAL_LLM_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "gpt4all",
          messages: [{ role: "user", content: prompt }],
          max_tokens: 200
        })
      });
    } catch (networkErr) {
      console.error("LLM network error:", networkErr);
      return res.json({
        explanation:
          "AI explanation failed due to LLM connection issue."
      });
    }

    let data;
    try {
      const text = await response.text();

      // Protect against empty or non-JSON responses
      if (!text || text.trim().length === 0) {
        throw new Error("Empty LLM response");
      }

      data = JSON.parse(text);
    } catch (parseErr) {
      console.error("LLM parse error:", parseErr);
      return res.json({
        explanation:
          "AI explanation could not be generated (invalid LLM response)."
      });
    }

    const explanation =
      data?.choices?.[0]?.message?.content ||
      "AI did not return a valid explanation.";

    return res.json({ explanation });
  } catch (err) {
    console.error("Explain route fatal error:", err);
    return res.json({
      explanation:
        "An unexpected error occurred while explaining the file."
    });
  }
});

export default router;
