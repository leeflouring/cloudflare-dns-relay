import type { MiddlewareHandler } from "hono";

import { RequestLogger } from "../lib/logger";
import type { AppEnv } from "../types";

export function requestContext(): MiddlewareHandler<AppEnv> {
  return async (c, next): Promise<void> => {
    const requestId = crypto.randomUUID();
    const logger = new RequestLogger({
      requestId,
      method: c.req.method,
      path: c.req.path,
    });
    const startedAt = performance.now();

    c.set("requestId", requestId);
    c.set("logger", logger);
    c.header("X-Request-Id", requestId);

    logger.info("request_start");

    try {
      await next();
      logger.info("request_end", {
        status: c.res.status,
        durationMs: Math.round(performance.now() - startedAt),
      });
    } catch (error) {
      logger.error("request_error", error);
      throw error;
    }
  };
}
