import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { z } from "zod";

import type { AppEnv } from "../../../types";
import { CloudflareApiError, CloudflareClient } from "./cloudflare-client";

const identifierSchema = z.string().regex(/^[a-f0-9]{32}$/i);

export function getCloudflareClient(c: Context<AppEnv>): CloudflareClient {
  const token = c.req.header("X-Cloudflare-Api-Token")?.trim();
  if (token === undefined || token.length < 20 || token.length > 2048) {
    throw new HTTPException(401, {
      message: "A valid Cloudflare API token is required.",
    });
  }

  return new CloudflareClient(token);
}

export function parseIdentifier(
  value: string | undefined,
  label: string,
): string {
  const result = identifierSchema.safeParse(value);
  if (!result.success) {
    throw new HTTPException(400, {
      message: `${label} is invalid.`,
    });
  }
  return result.data;
}

export function toHttpException(error: unknown): HTTPException {
  if (error instanceof HTTPException) {
    return error;
  }

  if (error instanceof CloudflareApiError) {
    return new HTTPException(error.status, {
      message: error.message,
      cause: error,
    });
  }

  if (error instanceof z.ZodError) {
    return new HTTPException(400, {
      message: "The DNS record input is invalid.",
      cause: error,
    });
  }

  return new HTTPException(500, {
    message: "The request could not be completed.",
    cause: error,
  });
}
