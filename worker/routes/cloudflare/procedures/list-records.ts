import type { Handler } from "hono";

import type { AppEnv } from "../../../types";
import { listRecordsOutputSchema } from "../types";
import {
  getCloudflareClient,
  parseIdentifier,
  toHttpException,
} from "../lib/request-helpers";

export const listRecords: Handler<AppEnv> = async (c) => {
  try {
    const zoneId = parseIdentifier(c.req.param("zoneId"), "Zone ID");
    const records = await getCloudflareClient(c).listRecords(zoneId);
    return c.json(listRecordsOutputSchema.parse({ success: true, records }));
  } catch (error) {
    throw toHttpException(error);
  }
};
