import fetch from "node-fetch";

const LLM_URL = process.env.LOCAL_LLM_URL;

export async function explain(prompt) {
  try {
    const res = await fetch(LLM_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "gpt4all",
        messages: [
          {
            role: "system",
            content:
              "You are a senior software engineer. " +
              "Explain ONLY what is present in the repository. " +
              "If it is a demo or placeholder, say so clearly."
          },
          { role: "user", content: prompt }
        ],
        temperature: 0.2,
        max_tokens: 400
      })
    });

    const raw = await res.text();
    if (!raw) throw new Error("Empty LLM response");

    let json;
    try {
      json = JSON.parse(raw);
    } catch {
      return raw; // fallback to raw text
    }

    return json?.choices?.[0]?.message?.content || "No explanation generated.";
  } catch (err) {
    console.error("LLM failure:", err.message);
    return "AI explanation unavailable. Repository analyzed successfully.";
  }
}
