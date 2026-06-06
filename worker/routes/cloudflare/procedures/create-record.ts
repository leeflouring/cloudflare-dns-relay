import type { Handler } from "hono";

import type { AppEnv } from "../../../types";
import { dnsRecordInputSchema, recordOutputSchema } from "../types";
import {
  getCloudflareClient,
  parseIdentifier,
  toHttpException,
} from "../lib/request-helpers";

export const createRecord: Handler<AppEnv> = async (c) => {
  try {
    const zoneId = parseIdentifier(c.req.param("zoneId"), "Zone ID");
    const body: unknown = await c.req.json();
    const input = dnsRecordInputSchema.parse(body);
    const record = await getCloudflareClient(c).createRecord(zoneId, input);
    c.get("logger").info("dns_record_created", {
      zoneId,
      recordId: record.id,
      recordType: record.type,
    });
    return c.json(recordOutputSchema.parse({ success: true, record }), 201);
  } catch (error) {
    throw toHttpException(error);
  }
};
