export class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    return res.status(err.status).json({
      status: err.status,
      error:
        err.status === 400
          ? "Bad Request"
          : err.status === 404
            ? "Not Found"
            : "Error",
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

  console.error(err);
  res.status(500).json({
    status: 500,
    error: "Internal Server Error",
    message: "An unexpected error occurred",
  });
}
