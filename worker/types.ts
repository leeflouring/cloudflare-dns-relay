import type { RequestLogger } from "./lib/logger";

export type Bindings = Record<string, never>;

export type Variables = {
  requestId: string;
  logger: RequestLogger;
};

export type AppEnv = {
  Bindings: Bindings;
  Variables: Variables;
};
