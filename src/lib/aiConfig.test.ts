import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_GEMINI_MODEL,
  DEFAULT_GEMINI_PRO_MODEL,
  FREE_TIER_FALLBACK_MODELS,
  GEMINI_4_MODELS,
  formatAiErrorMessage,
  getGeminiFallbackChain,
  isAuthKeyError,
  isRetryableAiError,
  isZeroQuotaError,
  normalizeAiProvider,
  normalizeGeminiModel,
  sanitizeApiKey,
  shouldFallbackModel,
} from "./aiConfig";

test("sanitizeApiKey rejects placeholder and empty values", () => {
  assert.equal(sanitizeApiKey("MY_GEMINI_API_KEY"), "");
  assert.equal(sanitizeApiKey("  MY_OPENAI_API_KEY "), "");
  assert.equal(sanitizeApiKey("undefined"), "");
  assert.equal(sanitizeApiKey("null"), "");
  assert.equal(sanitizeApiKey("   "), "");
  assert.equal(sanitizeApiKey("AIzaSyRealKey123"), "AIzaSyRealKey123");
});

test("normalizeAiProvider handles case-insensitive provider aliases", () => {
  assert.equal(normalizeAiProvider("Gemini"), "gemini");
  assert.equal(normalizeAiProvider(" google "), "gemini");
  assert.equal(normalizeAiProvider("OpenAI"), "openai");
  assert.equal(normalizeAiProvider("anthropic"), "");
  assert.equal(normalizeAiProvider(""), "");
});

test("retryable and fallback classification handles 503 overload and auth failures", () => {
  const overloaded503 = Object.assign(new Error("The model is overloaded. Please try again later."), { status: 503 });
  assert.equal(isRetryableAiError(overloaded503), true);
  assert.equal(shouldFallbackModel(overloaded503, DEFAULT_GEMINI_MODEL), true);
  assert.equal(isAuthKeyError(overloaded503), false);

  const jsonOverloaded = new Error('{"error":{"code":503,"message":"The model is overloaded. Please try again later.","status":"UNAVAILABLE"}}');
  assert.equal(isRetryableAiError(jsonOverloaded), true);
  assert.equal(shouldFallbackModel(jsonOverloaded, DEFAULT_GEMINI_MODEL), true);
  assert.match(formatAiErrorMessage(jsonOverloaded), /temporarily overloaded \(503\)/);

  const invalidKey = new Error('{"error":{"code":400,"message":"API key not valid. Please pass a valid API key.","status":"INVALID_ARGUMENT"}}');
  assert.equal(isAuthKeyError(invalidKey), true);
  assert.equal(isRetryableAiError(invalidKey), false);
  assert.equal(shouldFallbackModel(invalidKey, DEFAULT_GEMINI_MODEL), false);
  assert.match(formatAiErrorMessage(invalidKey), /API key is invalid or expired/);

  const zeroQuota = new Error("Quota exceeded for metric: generate_content_free_tier_requests, limit: 0, model: gemini-4-neon. Please retry in 20h12m.");
  assert.equal(isZeroQuotaError(zeroQuota), true);
  assert.match(formatAiErrorMessage(zeroQuota), /Free-Tier \/ 0-quota limit \(429\)/);
  assert.match(formatAiErrorMessage(zeroQuota), /Google AI Studio key\/billing/);
});

test("model normalization maps older Gemini models to Gemini 4 and appends free-tier fallbacks", () => {
  assert.equal(DEFAULT_GEMINI_MODEL, "gemini-4-hydrogen");
  assert.equal(normalizeGeminiModel("gemini-2.5-flash"), "gemini-4-hydrogen");
  assert.equal(normalizeGeminiModel("gemini-3.8-flash"), "gemini-4-hydrogen");
  assert.equal(normalizeGeminiModel("gemini-3-flash-preview"), "gemini-4-hydrogen");
  assert.equal(normalizeGeminiModel("gemini-3.1-pro-preview"), DEFAULT_GEMINI_PRO_MODEL);
  assert.equal(normalizeGeminiModel("gemini-4-neon:thinking"), "gemini-4-neon");

  assert.deepEqual(getGeminiFallbackChain("gemini-4-hydrogen"), [...GEMINI_4_MODELS, ...FREE_TIER_FALLBACK_MODELS]);
  assert.deepEqual(getGeminiFallbackChain("gemini-4-neon"), ["gemini-4-neon", "gemini-4-hydrogen", "gemini-4-carbon", ...FREE_TIER_FALLBACK_MODELS]);
  assert.deepEqual(getGeminiFallbackChain("gemini-4-carbon"), ["gemini-4-carbon", "gemini-4-hydrogen", "gemini-4-neon", ...FREE_TIER_FALLBACK_MODELS]);
});
