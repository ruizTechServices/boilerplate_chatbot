"use client";

import { useEffect, useState } from "react";
import { endpoints, type Provider } from "@/lib/chatSession";
import { allowModel } from "@/lib/models/allowModel";

type Model = { provider: Provider; id: string; key: string };

export function useModels() {
  const [models, setModels] = useState<Model[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const controller = new AbortController();
    const providers = Object.keys(endpoints) as Provider[];
    const requests = providers.map(async (provider) => {
      const response = await fetch(`/api/${provider}/models`, {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!response.ok) return [];
      const { models } = await response.json();
      if (!Array.isArray(models)) return [];
      return [...new Set<unknown>(models)]
        .filter((id): id is string => typeof id === "string" && !!id.trim() && allowModel(id))
        .map((id) => ({ provider, id, key: provider + ": " + id }));
    });
    Promise.allSettled(requests).then((results) => {
      if (controller.signal.aborted) return;
      setModels(results.flatMap((result) => result.status === "fulfilled" ? result.value : []));
      setLoading(false);
    });
    return () => controller.abort();
  }, []);

  return { models, loading };
}
