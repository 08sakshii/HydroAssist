export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const STATUS_LABEL = {
  400: "Bad Request",
  401: "Unauthorized",
  403: "Forbidden",
  404: "Not Found",
  409: "Conflict",
  413: "Payload Too Large",
  415: "Unsupported Media Type",
  429: "Too Many Requests",
  503: "Service Unavailable",
};

// Express identifies error middleware by arity: it MUST have 4 parameters.
// (err, req, res, next) — `next` is required even though we rarely call it.
export function errorHandler(err, _req, res, _next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      status: err.status,
      error: STATUS_LABEL[err.status] || "Error",
      message: err.message,
    });
  }

  if (err.type === "entity.parse.failed" || err.name === "ZodError") {
    return res.status(400).json({
      status: 400,
      error: "Bad Request",
      message: err.message,
    });
  }

  if (err.type === "entity.too.large") {
    return res.status(413).json({
      status: 413,
      error: "Payload Too Large",
      message: "Request body too large",
    });
  }

  // Unexpected error: log server-side, never leak details to the client.
  console.error(err);
  if (res.headersSent) return _next(err);
  return res.status(500).json({
    status: 500,
    error: "Internal Server Error",
    message: "An unexpected error occurred",
  });
}
