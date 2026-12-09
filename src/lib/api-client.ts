export async function postJsonWithStatus<T>(
  url: string,
  body: unknown,
  onRetryStatus?: (message: string) => void,
  fallbackError = "Erreur serveur inattendue."
): Promise<T> {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });

    if ((res.status === 503 || res.status === 429) && attempt === 0) {
      onRetryStatus?.("Serveur occupé, nouvelle tentative...");
      await new Promise((resolve) => setTimeout(resolve, 1200));
      continue;
    }

    let data: (T & { error?: string }) | null = null;
    try {
      data = (await res.json()) as T & { error?: string };
    } catch {
      data = null;
    }

    if (!res.ok || !data) {
      if (res.status === 503 || res.status === 429) {
        throw new Error("Serveur occupé, nouvelle tentative...");
      }
      throw new Error(data?.error || fallbackError);
    }

    if (data.error) {
      throw new Error(data.error);
    }

    return data;
  }

  throw new Error("Serveur occupé, nouvelle tentative...");
}

export class PromptPrefetchCache<T> {
  private entry: { key: string; promise: Promise<T> } | null = null;

  prefetch(key: string, fetcher: () => Promise<T>): void {
    if (this.entry && this.entry.key === key) {
      return;
    }
    const promise = fetcher().catch((err) => {
      if (this.entry?.key === key && this.entry.promise === promise) {
        this.entry = null;
      }
      throw err;
    });
    // Prevent unhandled rejection when a silent background prefetch fails
    promise.catch(() => {});
    this.entry = { key, promise };
  }

  consume(key: string): Promise<T> | null {
    if (!this.entry || this.entry.key !== key) {
      return null;
    }
    const { promise } = this.entry;
    this.entry = null;
    return promise;
  }

  clear(): void {
    this.entry = null;
  }
}
