"use client";

import { useState } from "react";
import { useModels } from "@/hooks/useModels";
import { ChatSession, type Provider } from "@/lib/chatSession";
import generateUUID from "@/lib/functions/generateUUID";
import ChatContext, { type ChatMessage } from "./ChatContext";
import EmbedInput from "./EmbedInput";
import ModelSelect from "./ModelSelect";

export default function ChatbotBasicContainer() {
  const { models, loading } = useModels();
  const [selection, setSelection] = useState("");
  const [pending, setPending] = useState(false);
  const selected = models.find((m) => m.key === selection)
    ?? models.find((m) => m.provider === "openai" && m.id === "gpt-4o")
    ?? models[0];

  if (loading) return <p role="status">Loading models…</p>;
  if (!selected) return <p role="alert">No chat models available. Check provider settings.</p>;

  return (
    <div className="flex flex-col items-center w-full max-w-2xl mx-auto p-4 gap-4">
      <ModelSelect models={models.map((m) => m.key)} value={selected.key}
        onChange={setSelection} disabled={pending} />
      <p className="text-sm">Changing models starts a new chat and clears this conversation.</p>
      <Conversation key={selected.key} provider={selected.provider} model={selected.id}
        pending={pending} setPending={setPending} />
    </div>
  );
}

type Props = {
  provider: Provider;
  model: string;
  pending: boolean;
  setPending: (pending: boolean) => void;
};

function Conversation({ provider, model, pending, setPending }: Props) {
  const [session] = useState(() => new ChatSession(provider, model));
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [error, setError] = useState("");

  async function submit(text: string) {
    if (pending) return;
    setPending(true);
    setError("");
    const user: ChatMessage = { id: generateUUID(), role: "user", text };
    setMessages((prev) => [...prev, user]);
    try {
      const reply = await session.send(text);
      const assistant: ChatMessage = { id: generateUUID(), role: "assistant", text: reply };
      setMessages((prev) => [...prev, assistant]);
    } catch {
      setMessages((prev) => prev.filter((m) => m.id !== user.id));
      setError("Could not get a reply. Please try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <>
      <ChatContext messages={messages} />
      {pending && <p role="status">Waiting for reply…</p>}
      {error && <p role="alert">{error}</p>}
      <EmbedInput onSubmitText={submit} disabled={pending} />
    </>
  );
}
