export const endpoints = {
  openai: "/api/openai/responses",
  anthropic: "/api/anthropic/chat",
  google: "/api/google/chat",
  mistral: "/api/mistral/chat",
  huggingface: "/api/huggingface/chat",
  xai: "/api/xai/chat",
} as const;

export type Provider = keyof typeof endpoints;
export type Turn = { role: "user" | "assistant"; content: string };
const maxMessages = 20;
const maxCharacters = 32000;

// Accept only complete exchanges. Rebuild each item so extra SDK fields never pass through.
export function parseHistory(value: unknown = []): Turn[] | null {
  if (!Array.isArray(value) || value.length > maxMessages || value.length % 2) return null;
  const history: Turn[] = [];
  let length = 0;
  for (const item of value) {
    const role = history.length % 2 ? "assistant" : "user";
    if (item?.role !== role || typeof item.content !== "string" || !item.content.trim()) return null;
    length += item.content.length;
    if (length > maxCharacters) return null;
    history.push({ role, content: item.content });
  }
  return history;
}

export class ChatSession {
  readonly provider: Provider;
  readonly model: string;
  private history: Turn[] = [];
  private pending = false;

  constructor(provider: Provider, model: string) {
    if (!Object.hasOwn(endpoints, provider) || !model.trim()) throw new Error("Invalid model");
    this.provider = provider;
    this.model = model;
  }

  async send(input: string, request = fetch): Promise<string> {
    const message = input.trim();
    if (!message || this.pending) throw new Error("Cannot submit message");
    this.pending = true;
    try {
      const response = await request(endpoints[this.provider], {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ model: this.model, message, history: this.history }),
      });
      if (!response.ok) throw new Error("Chat request failed");
      const { text } = await response.json();
      if (typeof text !== "string" || !text.trim()) throw new Error("Empty reply");

      this.history.push({ role: "user", content: message }, { role: "assistant", content: text });
      let size = this.history.reduce((sum, item) => sum + item.content.length, 0);
      while (this.history.length > maxMessages || size > maxCharacters) {
        for (const item of this.history.splice(0, 2)) size -= item.content.length;
      }
      return text;
    } finally {
      this.pending = false;
    }
  }
}
