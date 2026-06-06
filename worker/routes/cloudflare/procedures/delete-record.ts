import type { Handler } from "hono";

import type { AppEnv } from "../../../types";
import { deleteRecordOutputSchema } from "../types";
import {
  getCloudflareClient,
  parseIdentifier,
  toHttpException,
} from "../lib/request-helpers";

export const deleteRecord: Handler<AppEnv> = async (c) => {
  try {
    const zoneId = parseIdentifier(c.req.param("zoneId"), "Zone ID");
    const recordId = parseIdentifier(c.req.param("recordId"), "Record ID");
    const id = await getCloudflareClient(c).deleteRecord(zoneId, recordId);
    c.get("logger").info("dns_record_deleted", { zoneId, recordId });
    return c.json(deleteRecordOutputSchema.parse({ success: true, id }));
  } catch (error) {
    throw toHttpException(error);
  }
};
