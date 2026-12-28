"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

type Props = { onSubmitText: (text: string) => void; disabled: boolean };

export default function EmbedInput({ onSubmitText, disabled }: Props) {
  const [text, setText] = useState("");
  return (
    <form className="flex w-full gap-2" onSubmit={(event) => {
      event.preventDefault();
      if (disabled || !text.trim()) return;
      onSubmitText(text.trim());
      setText("");
    }}>
      <Input aria-label="Message" placeholder="Message…" value={text} disabled={disabled}
        onChange={(event) => setText(event.target.value)} />
      <Button type="submit" disabled={disabled || !text.trim()}>Submit</Button>
    </form>
  );
}
