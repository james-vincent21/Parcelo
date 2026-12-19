/**
 * Browser calls to the Parcelo API (/api/v1/*). They go to this site's own
 * origin; Next.js (or nginx in production) forwards them to the API, so the
 * session cookie goes along and no CORS is needed.
 */
export class ApiRequestError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "ApiRequestError";
  }
}

type Options = {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  signal?: AbortSignal;
};

export async function api<T>(
  path: string,
  { method = "GET", body, signal }: Options = {},
): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`/api/v1${path}`, {
      method,
      signal,
      credentials: "same-origin",
      cache: "no-store",
      headers: {
        accept: "application/json",
        ...(body !== undefined && { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (error) {
    if ((error as Error).name === "AbortError") throw error;
    throw new ApiRequestError(0, "NETWORK", "You seem to be offline. Check your connection.");
  }

  const json = (await response.json().catch(() => null)) as {
    data?: T;
    error?: { code?: string; message?: string };
  } | null;
  if (!response.ok) {
    throw new ApiRequestError(
      response.status,
      json?.error?.code ?? "ERROR",
      json?.error?.message ?? "Something went wrong. Please try again.",
    );
  }
  return json?.data as T;
}

/** A message to show for any error thrown by `api`. */
export function errorMessage(error: unknown): string {
  return error instanceof ApiRequestError
    ? error.message
    : "Something went wrong. Please try again.";
}
