import { env } from "@/config/env";

/** Error thrown for any non-2xx response from the Parcelo API. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type RequestOptions = Omit<RequestInit, "body"> & {
  /** JSON-serialisable request body. */
  body?: unknown;
  /** JWT access token, sent as a Bearer header. */
  token?: string;
};

/**
 * Thin fetch wrapper for the Node.js API: sets JSON headers, attaches the token
 * and turns error responses into ApiError. Every feature module calls the API
 * through this one function, so auth, retries or logging change in one place.
 */
export async function apiFetch<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { body, token, headers, ...init } = options;

  const response = await fetch(`${env.apiUrl}${path}`, {
    ...init,
    headers: {
      Accept: "application/json",
      ...(body !== undefined && { "Content-Type": "application/json" }),
      ...(token && { Authorization: `Bearer ${token}` }),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });

  const data: unknown = response.status === 204 ? null : await response.json().catch(() => null);

  if (!response.ok) {
    const message =
      (data as { message?: string } | null)?.message ?? `Request failed (${response.status})`;
    throw new ApiError(response.status, message, data);
  }

  return data as T;
}
