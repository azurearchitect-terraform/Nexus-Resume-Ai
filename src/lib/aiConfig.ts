export const GEMINI_4_MODELS = ["gemini-4-hydrogen", "gemini-4-neon", "gemini-4-carbon"] as const;
export const FREE_TIER_FALLBACK_MODELS = ["gemini-3.6-flash", "gemini-3.1-flash-lite"] as const;
export const DEFAULT_GEMINI_MODEL = "gemini-4-hydrogen";
export const DEFAULT_GEMINI_LITE_MODEL = "gemini-4-hydrogen";
export const DEFAULT_GEMINI_PRO_MODEL = "gemini-4-carbon";

const PLACEHOLDER_KEYS = new Set([
  "MY_GEMINI_API_KEY",
  "MY_OPENAI_API_KEY",
  "YOUR_API_KEY",
  "YOUR_GEMINI_API_KEY",
  "YOUR_OPENAI_API_KEY",
  "undefined",
  "null",
]);

/**
 * Normalizes an API key string and rejects placeholder/empty values.
 */
export function sanitizeApiKey(key?: string | null): string {
  const trimmed = typeof key === "string" ? key.trim() : "";
  if (!trimmed || PLACEHOLDER_KEYS.has(trimmed)) {
    return "";
  }
  return trimmed;
}

/**
 * Normalizes a user-supplied AI provider name to a supported provider key.
 */
export function normalizeAiProvider(provider?: string | null): "gemini" | "openai" | "" {
  const normalized = typeof provider === "string" ? provider.trim().toLowerCase() : "";
  if (!normalized) return "";
  if (normalized === "gemini" || normalized === "google" || normalized === "google-gemini") {
    return "gemini";
  }
  if (normalized === "openai" || normalized === "gpt") {
    return "openai";
  }
  return "";
}

/**
 * Extracts a readable message string from arbitrary SDK/HTTP error values.
 */
export function extractErrorMessage(error: unknown): string {
  if (!error) return "";
  let raw = error instanceof Error ? error.message : typeof error === "string" ? error : JSON.stringify(error);
  const trimmed = raw.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed?.error?.message) {
        return String(parsed.error.message);
      }
      if (parsed?.message) {
        return String(parsed.message);
      }
    } catch {
      // Not valid JSON; keep raw string.
    }
  }
  return raw;
}

/**
 * Returns true if an error indicates an invalid, expired, or unauthorized API key.
 */
export function isAuthKeyError(error: unknown): boolean {
  const msg = extractErrorMessage(error).toLowerCase();
  const status = (error as any)?.status ?? (error as any)?.code;
  if (status === 401 || status === 403) return true;
  return (
    msg.includes("api_key_invalid") ||
    msg.includes("api key not valid") ||
    msg.includes("invalid api key") ||
    msg.includes("invalid_api_key") ||
    msg.includes("incorrect api key") ||
    msg.includes("permission_denied") ||
    msg.includes("unauthorized")
  );
}

/**
 * Returns true when an error indicates a hard 0-limit / daily-exhausted quota (retrying in 1-2s will never succeed).
 */
export function isZeroQuotaError(error: unknown): boolean {
  const msg = extractErrorMessage(error).toLowerCase();
  return (
    msg.includes("limit: 0") ||
    msg.includes("free_tier") ||
    msg.includes("per day limit exceeded") ||
    /retry in \d+h/i.test(msg)
  );
}

/**
 * Returns true if an error is transient (rate limit, quota, or server overload / 503).
 */
export function isRetryableAiError(error: unknown): boolean {
  if (isAuthKeyError(error)) return false;
  const status = Number((error as any)?.status ?? (error as any)?.code);
  if (status === 429 || status === 502 || status === 503 || status === 504) {
    return true;
  }
  const msg = extractErrorMessage(error).toLowerCase();
  return (
    msg.includes("429") ||
    msg.includes("503") ||
    msg.includes("502") ||
    msg.includes("504") ||
    msg.includes("resource_exhausted") ||
    msg.includes("unavailable") ||
    msg.includes("overloaded") ||
    msg.includes("high demand") ||
    msg.includes("quota") ||
    msg.includes("exhausted") ||
    msg.includes("rate_limit") ||
    msg.includes("rate limit") ||
    msg.includes("try again") ||
    msg.includes("try after")
  );
}

/**
 * Returns true if the caller should try the next model in a fallback chain.
 */
export function shouldFallbackModel(error: unknown, modelName: string = ""): boolean {
  if (isAuthKeyError(error)) return false;
  if (isRetryableAiError(error)) return true;

  const status = Number((error as any)?.status ?? (error as any)?.code);
  if (status === 404) return true;

  const msg = extractErrorMessage(error).toLowerCase();
  if (
    msg.includes("not found") ||
    msg.includes("404") ||
    msg.includes("deprecated") ||
    msg.includes("retired") ||
    msg.includes("not supported") ||
    msg.includes("unsupported") ||
    msg.includes("does not exist") ||
    msg.includes("is not available")
  ) {
    return true;
  }

  const lowerModel = modelName.toLowerCase();
  return lowerModel.includes("pro") || lowerModel.includes("preview") || lowerModel.includes("thinking");
}

/**
 * Normalizes legacy or alias Gemini model identifiers to the Gemini 4 lineup.
 */
export function normalizeGeminiModel(model?: string | null): string {
  const cleaned = (model || DEFAULT_GEMINI_MODEL).trim().replace(/:thinking$/i, "");
  if (cleaned === "gemini-4-hydrogen" || cleaned === "gemini-4-neon" || cleaned === "gemini-4-carbon") {
    return cleaned;
  }
  const lower = cleaned.toLowerCase();
  if (lower.includes("carbon")) return "gemini-4-carbon";
  if (lower.includes("neon")) return "gemini-4-neon";
  if (lower.includes("pro")) return DEFAULT_GEMINI_PRO_MODEL;
  return DEFAULT_GEMINI_MODEL;
}

/**
 * Builds an ordered, deduplicated Gemini fallback chain:
 * selected Gemini 4 model first, remaining Gemini 4 models next, then free-tier-friendly
 * Flash models as a last resort when Gemini 4 hits 503 overload or 429 (limit: 0 / quota).
 */
export function getGeminiFallbackChain(primaryModel?: string | null): string[] {
  const normalized = normalizeGeminiModel(primaryModel);
  const ordered = [
    normalized,
    ...GEMINI_4_MODELS.filter((m) => m !== normalized),
    ...FREE_TIER_FALLBACK_MODELS,
  ];
  return Array.from(new Set(ordered));
}

/**
 * Formats an AI error into a clear, actionable message for UI display.
 */
export function formatAiErrorMessage(error: unknown): string {
  const msg = extractErrorMessage(error);
  if (!msg) return "An unexpected AI error occurred. Please try again.";
  if (isAuthKeyError(error)) {
    return "API key is invalid or expired. Please check your Gemini/OpenAI API key in Profile Settings or AI Model Manager.";
  }
  if (isZeroQuotaError(error)) {
    return "The active API key hit a Free-Tier / 0-quota limit (429) on the tried Gemini models. Try again later, optimize 1 audience at a time, or check your Google AI Studio key/billing in Profile Settings.";
  }
  if (isRetryableAiError(error) && (msg.toLowerCase().includes("overloaded") || msg.toLowerCase().includes("503") || msg.toLowerCase().includes("unavailable"))) {
    return "The AI model is temporarily overloaded (503). All fallback models were also busy—please retry in a moment or switch models in Engine Settings.";
  }
  return msg;
}
