/**
 * An error with an HTTP status that is safe to show to the client. Throw it
 * from any route or service; the error handler turns it into
 * `{ error: { code, message } }`. Anything else becomes a generic 500.
 */
export class HttpError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = "HttpError";
  }

  static unauthorized(message = "Please log in to continue.") {
    return new HttpError(401, "UNAUTHORIZED", message);
  }

  static forbidden(message = "You don't have access to this.") {
    return new HttpError(403, "FORBIDDEN", message);
  }

  static notFound(message = "Not found.") {
    return new HttpError(404, "NOT_FOUND", message);
  }
}
