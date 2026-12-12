/**
 * Server-only Together AI provider.
 * Uses the same TOGETHER_API_KEY and model chain configured for Ask NatureAide.
 * The key stays on the server and is never returned to the browser.
 */

let envChecked = false;
function ensureTogetherEnvLoaded() {
  if (envChecked || process.env.TOGETHER_API_KEY) {
    envChecked = true;
    return;
  }
  envChecked = true;
  try {
    const proc = process as unknown as { loadEnvFile?: (path: string) => void };
    if (typeof process !== "undefined" && typeof proc.loadEnvFile === "function") {
      proc.loadEnvFile(".env.local");
    }
  } catch {
    // ignore env read errors
  }
}

export interface TogetherMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface TogetherResponse {
  success: boolean;
  content?: string;
  model: string;
  error?: string;
  finishReason?: string;
  truncated?: boolean;
}

function textFromUnknown(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (!Array.isArray(value)) return "";
  return value
    .map((part) => {
      if (typeof part === "string") return part;
      if (part && typeof part === "object") {
        const record = part as { text?: unknown; content?: unknown };
        return String(record.text || record.content || "");
      }
      return "";
    })
    .join("")
    .trim();
}

/**
 * Removes hidden chain-of-thought tags and internal planning narration
 * ("Let me think...", "Let me calculate...", "Let me structure...", etc.)
 * while preserving legitimate scientific explanations and calculations.
 */
export function sanitizeAssistantOutput(text: string): string {
  if (!text) return "";

  // 1. Strip explicit reasoning / thinking XML-like blocks (closed or unclosed)
  let cleaned = text
    .replace(/<(think|thinking|thought|reasoning|analysis_trace)>[\s\S]*?<\/\1>/gi, "")
    .replace(/<(think|thinking|thought|reasoning|analysis_trace)>[\s\S]*/gi, "")
    .trim();

  if (!cleaned) return "";

  // 2. Strip leading internal planning / drafting paragraphs (up to 4 passes)
  const planningLinePattern =
    /^(?:(?:let\s+me|let'?s)\s+(?:think|calculate|structure|organize|analyze|break\s+down|review|check|look\s+at|draft|plan|outline|consider|examine|work\s+through|make\s+sure|double[- ]check)|(?:thinking\s+process|thought\s+process|internal\s+reasoning|drafting\s+notes?|reasoning|thought|thinking)\s*:|(?:we\s+need\s+to|i\s+need\s+to|i\s+should|i\s+will\s+structure|i'?ll\s+(?:structure|organize|start\s+by|first)|first,?\s+let\s+me|okay,?\s+let(?:'s|\s+me)|alright,?\s+let(?:'s|\s+me)|hmm\b|wait,?\s+let\s+me))/i;

  for (let pass = 0; pass < 4; pass++) {
    const trimmed = cleaned.trim();
    if (!trimmed) return "";

    const firstParagraphBreak = trimmed.indexOf("\n\n");
    const firstParagraph =
      firstParagraphBreak === -1 ? trimmed : trimmed.slice(0, firstParagraphBreak).trim();

    if (planningLinePattern.test(firstParagraph)) {
      if (firstParagraphBreak !== -1) {
        cleaned = trimmed.slice(firstParagraphBreak + 2).trim();
        continue;
      }
      // Single paragraph: check if only the opening sentence is planning narration
      const sentenceSplit = firstParagraph.match(/^[^.!?]+[.!?]\s+([\s\S]+)$/);
      if (sentenceSplit && !planningLinePattern.test(sentenceSplit[1].trim())) {
        cleaned = sentenceSplit[1].trim();
        continue;
      }
      return "";
    }

    // Also strip standalone planning lines inside the opening block before a heading
    const lines = trimmed.split("\n");
    if (lines.length > 1 && planningLinePattern.test(lines[0].trim())) {
      cleaned = lines.slice(1).join("\n").trim();
      continue;
    }

    break;
  }

  return cleaned.trim();
}

function readCompletion(data: {
  choices?: {
    finish_reason?: unknown;
    message?: { content?: unknown; reasoning?: unknown; reasoning_content?: unknown };
    text?: unknown;
  }[];
}): { text: string; finishReason: string } {
  const choice = data?.choices?.[0];
  const finishReason = String(choice?.finish_reason || "stop").toLowerCase();
  const message = choice?.message;

  // NEVER expose internal `reasoning` or `reasoning_content` fields to users.
  const rawContent = textFromUnknown(message?.content) || textFromUnknown(choice?.text);
  if (!rawContent) {
    return { text: "", finishReason };
  }
  return { text: sanitizeAssistantOutput(rawContent), finishReason };
}

function togetherModels() {
  ensureTogetherEnvLoaded();
  return [
    process.env.TOGETHER_MODEL_PRIMARY,
    process.env.TOGETHER_MODEL_FALLBACK,
    process.env.TOGETHER_MODEL_FINAL,
  ]
    .map((model) => (model || "").trim())
    .filter(Boolean);
}

export function isTogetherConfigured() {
  ensureTogetherEnvLoaded();
  return Boolean(process.env.TOGETHER_API_KEY?.trim()) && togetherModels().length > 0;
}

async function completeWithModel(
  model: string,
  messages: TogetherMessage[],
  options: { timeoutMs: number; temperature: number; maxTokens: number; json: boolean }
): Promise<TogetherResponse> {
  const apiKey = process.env.TOGETHER_API_KEY?.trim() || "";
  const endpoint = "https://api.together.xyz/v1/chat/completions";
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs);
  const payload: Record<string, unknown> = {
    model,
    messages,
    temperature: options.temperature,
    max_tokens: options.maxTokens,
  };
  if (options.json) payload.response_format = { type: "json_object" };

  try {
    let response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    if (!response.ok && options.json && response.status === 400) {
      delete payload.response_format;
      response = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
    }

    if (!response.ok) {
      let detail = "";
      try {
        const body = await response.json();
        const message = body?.error?.message || body?.error || body?.message || "";
        detail = String(message).replace(/\s+/g, " ").trim().slice(0, 180);
      } catch {
        detail = "";
      }
      return { success: false, model, error: detail ? `HTTP_${response.status}: ${detail}` : `HTTP_${response.status}` };
    }

    const data = await response.json();
    const { text, finishReason } = readCompletion(data);
    if (!text && options.json) {
      delete payload.response_format;
      const retry = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      if (retry.ok) {
        const retried = readCompletion(await retry.json());
        if (retried.text) {
          return {
            success: true,
            content: retried.text,
            model,
            finishReason: retried.finishReason,
            truncated: retried.finishReason === "length",
          };
        }
      }
    }
    if (!text) {
      return { success: false, model, finishReason, error: `EMPTY_COMPLETION_RESPONSE:${finishReason}` };
    }
    return {
      success: true,
      content: text,
      model,
      finishReason,
      truncated: finishReason === "length",
    };
  } catch (error: unknown) {
    const name = error instanceof Error ? error.name : "";
    return { success: false, model, error: name === "AbortError" ? "REQUEST_TIMEOUT" : "NETWORK_ERROR" };
  } finally {
    clearTimeout(timer);
  }
}

export async function callTogetherChat(
  messages: TogetherMessage[],
  options?: { timeoutMs?: number; temperature?: number; maxTokens?: number; json?: boolean }
): Promise<TogetherResponse> {
  const models = togetherModels();
  const fallbackModel = models[0] || "unconfigured";
  if (!process.env.TOGETHER_API_KEY?.trim() || models.length === 0) {
    return { success: false, model: fallbackModel, error: "TOGETHER_NOT_CONFIGURED" };
  }

  const settings = {
    timeoutMs: options?.timeoutMs ?? 45000,
    temperature: options?.temperature ?? 0.2,
    maxTokens: options?.maxTokens ?? 700,
    json: options?.json ?? false,
  };

  let lastError = "REQUEST_FAILED";
  let lastModel = fallbackModel;
  for (const model of models) {
    const result = await completeWithModel(model, messages, settings);
    if (result.success && result.content) return result;
    lastError = result.error || lastError;
    lastModel = model;
  }

  return { success: false, model: lastModel, error: lastError };
}
