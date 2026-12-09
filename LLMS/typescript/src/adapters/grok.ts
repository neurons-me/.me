// xAI API adapter: https://api.x.ai/v1/chat/completions, default model grok-4.7, key from XAI_API_KEY.
// OpenAI-compatible POST. response_format json_object is documented for xAI structured output and accepted on this endpoint.
import { openAICompatible } from "./openai-compatible.ts";
import type { ChatModel } from "../types.ts";

const env = (name: string) => (typeof process !== "undefined" && process.env ? process.env[name] : undefined);

export const GROK_DEFAULTS = { baseUrl: "https://api.x.ai/v1", model: "grok-4.7" };

export function grokModel(o: { apiKey?: string; baseUrl?: string; model?: string; temperature?: number; fetchImpl?: typeof fetch } = {}): ChatModel {
  return openAICompatible({
    label: "xAI API", keyEnv: "XAI_API_KEY",
    apiKey: o.apiKey ?? env("XAI_API_KEY"),
    baseUrl: o.baseUrl ?? env("XAI_BASE_URL") ?? GROK_DEFAULTS.baseUrl,
    model: o.model ?? env("XAI_MODEL") ?? GROK_DEFAULTS.model,
    temperature: o.temperature, fetchImpl: o.fetchImpl, responseFormat: { type: "json_object" },
  });
}
