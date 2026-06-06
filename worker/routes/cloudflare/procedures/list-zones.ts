import type { Handler } from "hono";

import type { AppEnv } from "../../../types";
import { listZonesOutputSchema } from "../types";
import { getCloudflareClient, toHttpException } from "../lib/request-helpers";

export const listZones: Handler<AppEnv> = async (c) => {
  try {
    const zones = await getCloudflareClient(c).listZones();
    return c.json(listZonesOutputSchema.parse({ success: true, zones }));
  } catch (error) {
    throw toHttpException(error);
  }
};
