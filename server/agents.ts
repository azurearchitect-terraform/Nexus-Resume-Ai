import { GoogleGenAI } from "@google/genai";
import {
  DEFAULT_GEMINI_MODEL,
  getGeminiFallbackChain,
  isAuthKeyError,
  shouldFallbackModel,
} from "../src/lib/aiConfig";

export async function runAgents(input: any, geminiKey: string) {
  const genAI = new GoogleGenAI({ apiKey: geminiKey });

  const agents = {
    hr: "Improve clarity, impact, and signal-to-noise ratio. ANTI-BUZZWORD rule: Replace 'Strategic', 'Visionary', 'Spearheaded' with direct outcomes.",
    ats: "Optimize for ATS keywords. Ensure clean hierarchy.",
    architect: "Enhance technical depth. ANTI-BUZZWORD rule: Forbidden: 'Architected', 'Engineered', 'Orchestrated'. Allowed: 'Designed', 'Built', 'Optimized'."
  };

  const results: any = {};
  const chain = getGeminiFallbackChain(DEFAULT_GEMINI_MODEL);

  for (const [key, instruction] of Object.entries(agents)) {
    const prompt = `
You are a ${key.toUpperCase()} resume expert.

${instruction}

INPUT:
${JSON.stringify(input)}

Return structured JSON.
`;

    try {
      let res: any = null;
      let lastError: any = null;
      for (const model of chain) {
        try {
          res = await genAI.models.generateContent({
            model,
            contents: [{ role: 'user', parts: [{ text: prompt }] }],
            config: { responseMimeType: "application/json" }
          });
          break;
        } catch (e: any) {
          lastError = e;
          if (isAuthKeyError(e) || !shouldFallbackModel(e, model)) {
            throw e;
          }
          console.warn(`[Agent] ${model} failed (${e?.message || e}), trying next fallback...`);
        }
      }
      if (!res) throw lastError || new Error("All models failed");

      results[key] = JSON.parse(res.text || "{}");
    } catch (err) {
      console.error(`[Agent ${key}] Failed:`, err);
      results[key] = { error: "Agent failed" };
    }
  }

  return results;
}
