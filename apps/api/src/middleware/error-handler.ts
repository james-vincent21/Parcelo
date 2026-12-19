import type { ErrorRequestHandler, RequestHandler } from "express";
import { HttpError } from "../lib/http-error";

export const notFound: RequestHandler = (req, _res, next) => {
  next(HttpError.notFound(`No route for ${req.method} ${req.path}.`));
};

/**
 * The last middleware: every error ends here. Known errors keep their status
 * and message; anything unexpected is logged in full and answered with a
 * generic 500, so internals never leak to the client.
 */
export const errorHandler: ErrorRequestHandler = (error, req, res, _next) => {
  if (error instanceof HttpError) {
    res.status(error.status).json({ error: { code: error.code, message: error.message } });
    return;
  }

  // Malformed JSON body from express.json().
  if (error instanceof SyntaxError && "body" in error) {
    res
      .status(400)
      .json({ error: { code: "BAD_JSON", message: "The request body isn't valid JSON." } });
    return;
  }

  req.log.error({ err: error }, "Unhandled error");
  res.status(500).json({
    error: { code: "INTERNAL", message: "Something went wrong on our side. Please try again." },
  });
};
