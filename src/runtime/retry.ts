export interface RetryTimeoutOptions {
  timeoutMs?: number;
  retries?: number;
  retryDelayMs?: number;
}

export class CallTimeoutError extends Error {
  constructor(label: string, timeoutMs: number) {
    super(`Timed out ${label} after ${timeoutMs}ms`);
    this.name = "CallTimeoutError";
  }
}

export async function withTimeoutRetry<T>(
  label: string,
  operation: () => Promise<T>,
  options: RetryTimeoutOptions = {}
): Promise<T> {
  const timeoutMs = options.timeoutMs ?? 20_000;
  const retries = options.retries ?? 1;
  const retryDelayMs = options.retryDelayMs ?? 150;
  let attempt = 0;
  let lastError: unknown;

  while (attempt <= retries) {
    try {
      return await withTimeout(label, operation, timeoutMs);
    } catch (error) {
      lastError = error;
      if (!isRetryable(error) || attempt >= retries) {
        throw error;
      }
      await sleep(retryDelayMs * (attempt + 1));
      attempt += 1;
    }
  }

  throw lastError instanceof Error ? lastError : new Error(String(lastError));
}

async function withTimeout<T>(
  label: string,
  operation: () => Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<T>((_, reject) => {
        timer = setTimeout(() => reject(new CallTimeoutError(label, timeoutMs)), timeoutMs);
      })
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function isRetryable(error: unknown): boolean {
  if (error instanceof CallTimeoutError) {
    return true;
  }
  if (!(error instanceof Error)) {
    return false;
  }
  const message = error.message.toLowerCase();
  return (
    message.includes("timed out") ||
    message.includes("timeout") ||
    message.includes("econnreset") ||
    message.includes("socket hang up") ||
    message.includes("temporarily unavailable")
  );
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
