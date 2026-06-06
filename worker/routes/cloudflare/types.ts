import { z } from "zod";

export const supportedRecordTypeSchema = z.enum([
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "CAA",
]);

export const zoneSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  status: z.string(),
  accountName: z.string(),
});

export const dnsRecordSchema = z.object({
  id: z.string().min(1),
  type: z.string().min(1),
  name: z.string().min(1),
  content: z.string(),
  ttl: z.number().int().positive(),
  proxied: z.boolean(),
  proxiable: z.boolean(),
  priority: z.number().int().min(0).max(65535).optional(),
  comment: z.string().optional(),
  createdOn: z.string().optional(),
  modifiedOn: z.string().optional(),
});

const ttlSchema = z.union([
  z.literal(1),
  z.number().int().min(60).max(86400),
]);

export const dnsRecordInputSchema = z
  .object({
    type: supportedRecordTypeSchema,
    name: z.string().trim().min(1).max(255),
    content: z.string().trim().min(1).max(4096),
    ttl: ttlSchema.default(1),
    proxied: z.boolean().default(false),
    priority: z.number().int().min(0).max(65535).optional(),
    comment: z.string().trim().max(100).optional(),
  })
  .superRefine((value, context) => {
    if (value.type === "MX" && value.priority === undefined) {
      context.addIssue({
        code: "custom",
        path: ["priority"],
        message: "MX records require a priority.",
      });
    }

    if (
      value.proxied &&
      value.type !== "A" &&
      value.type !== "AAAA" &&
      value.type !== "CNAME"
    ) {
      context.addIssue({
        code: "custom",
        path: ["proxied"],
        message: "Only A, AAAA, and CNAME records can be proxied.",
      });
    }
  });

export const listZonesOutputSchema = z.object({
  success: z.literal(true),
  zones: z.array(zoneSchema),
});

export const listRecordsOutputSchema = z.object({
  success: z.literal(true),
  records: z.array(dnsRecordSchema),
});

export const recordOutputSchema = z.object({
  success: z.literal(true),
  record: dnsRecordSchema,
});

export const deleteRecordOutputSchema = z.object({
  success: z.literal(true),
  id: z.string(),
});

export const apiErrorSchema = z.object({
  success: z.literal(false),
  error: z.string(),
  code: z.string(),
  requestId: z.string().optional(),
  details: z
    .array(
      z.object({
        path: z.array(z.union([z.string(), z.number()])),
        message: z.string(),
      }),
    )
    .optional(),
});

export type SupportedRecordType = z.infer<typeof supportedRecordTypeSchema>;
export type Zone = z.infer<typeof zoneSchema>;
export type DnsRecord = z.infer<typeof dnsRecordSchema>;
export type DnsRecordInput = z.infer<typeof dnsRecordInputSchema>;
export type ListZonesOutput = z.infer<typeof listZonesOutputSchema>;
export type ListRecordsOutput = z.infer<typeof listRecordsOutputSchema>;
export type RecordOutput = z.infer<typeof recordOutputSchema>;
export type DeleteRecordOutput = z.infer<typeof deleteRecordOutputSchema>;
export type ApiError = z.infer<typeof apiErrorSchema>;
