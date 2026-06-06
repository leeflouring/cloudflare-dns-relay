import type { Handler } from "hono";

import type { AppEnv } from "../../../types";
import { dnsRecordInputSchema, recordOutputSchema } from "../types";
import {
  getCloudflareClient,
  parseIdentifier,
  toHttpException,
} from "../lib/request-helpers";

export const updateRecord: Handler<AppEnv> = async (c) => {
  try {
    const zoneId = parseIdentifier(c.req.param("zoneId"), "Zone ID");
    const recordId = parseIdentifier(c.req.param("recordId"), "Record ID");
    const body: unknown = await c.req.json();
    const input = dnsRecordInputSchema.parse(body);
    const record = await getCloudflareClient(c).updateRecord(
      zoneId,
      recordId,
      input,
    );
    c.get("logger").info("dns_record_updated", {
      zoneId,
      recordId,
      recordType: record.type,
    });
    return c.json(recordOutputSchema.parse({ success: true, record }));
  } catch (error) {
    throw toHttpException(error);
  }
};
