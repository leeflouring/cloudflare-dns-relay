import { Hono } from "hono";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import { z } from "zod";

import { requestContext } from "./middleware/request-context";
import cloudflareRouter from "./routes/cloudflare/router";
import type { AppEnv } from "./types";

const app = new Hono<AppEnv>();

app.use("*", requestContext());
app.use("*", secureHeaders());

app.get("/api/health", (c) =>
  c.json({
    success: true,
    service: "cloudflare-dns-console",
    requestId: c.get("requestId"),
  }),
);

app.route("/api/cloudflare", cloudflareRouter);

app.notFound((c) =>
  c.json(
    {
      success: false,
      error: "API route not found.",
      code: "NOT_FOUND",
      requestId: c.get("requestId"),
    },
    404,
  ),
);

app.onError((error, c) => {
  const logger = c.get("logger");
  const requestId = c.get("requestId");

  if (error instanceof HTTPException) {
    const cause = error.cause;
    if (cause instanceof z.ZodError) {
      logger.warn("validation_error", {
        issueCount: cause.issues.length,
      });
      return c.json(
        {
          success: false as const,
          error: error.message,
          code: "VALIDATION_ERROR",
          requestId,
          details: cause.issues.map((issue) => ({
            path: issue.path,
            message: issue.message,
          })),
        },
        400,
      );
    }

    logger.warn("http_exception", {
      status: error.status,
      message: error.message,
    });
    return c.json(
      {
        success: false as const,
        error: error.message,
        code:
          cause instanceof Error && "code" in cause
            ? String(cause.code)
            : "REQUEST_FAILED",
        requestId,
      },
      error.status,
    );
  }

  logger.error("unhandled_error", error);
  return c.json(
    {
      success: false as const,
      error: "Internal server error.",
      code: "INTERNAL_ERROR",
      requestId,
    },
    500,
  );
});

export default app;
