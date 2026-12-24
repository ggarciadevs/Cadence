const CONFIGURED_API_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, "") || "http://localhost:4000";

function getApiBaseUrl(): string {
  if (typeof window === "undefined") {
    return CONFIGURED_API_URL;
  }

  try {
    const parsed = new URL(CONFIGURED_API_URL);
    const currentHost = window.location.hostname;
    if (
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1") &&
      currentHost &&
      currentHost !== "localhost" &&
      currentHost !== "127.0.0.1"
    ) {
      parsed.hostname = currentHost;
      return parsed.toString().replace(/\/$/, "");
    }
  } catch {
    return CONFIGURED_API_URL;
  }

  return CONFIGURED_API_URL;
}

export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: Record<string, string[] | undefined>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, string[] | undefined>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

interface ErrorEnvelope {
  error?: {
    code?: string;
    message?: string;
    details?: Record<string, string[] | undefined>;
  };
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(`${getApiBaseUrl()}${path}`, {
    ...init,
    headers,
    // Required so the browser stores and forwards the HTTP-only JWT cookie cross-origin.
    credentials: "include",
  });

  const contentType = response.headers.get("content-type") ?? "";
  const data = contentType.includes("application/json")
    ? ((await response.json()) as unknown)
    : null;

  if (!response.ok) {
    const errBody = (data as ErrorEnvelope | null)?.error;
    throw new ApiError(
      response.status,
      errBody?.code ?? "REQUEST_FAILED",
      errBody?.message ?? "Something went wrong. Please try again.",
      errBody?.details,
    );
  }

  return data as T;
}
