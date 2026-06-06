import type {
  DnsRecord,
  DnsRecordInput,
  SupportedRecordType,
} from "@worker/routes/cloudflare/types";

export type TemplateRecord = {
  id: string;
  type: SupportedRecordType;
  name: string;
  content: string;
  ttl: number;
  proxied: boolean;
  priority?: number;
  comment?: string;
  enabledByDefault: boolean;
};

export type DnsTemplate = {
  id: string;
  name: string;
  description: string;
  isBuiltIn: boolean;
  records: TemplateRecord[];
};

export type TemplateVariable = {
  key: string;
  label: string;
};

export type TemplateDiffKind = "unchanged" | "new" | "conflict" | "invalid";

export type TemplateDiff = {
  templateRecordId: string;
  desired: DnsRecordInput;
  kind: TemplateDiffKind;
  reason: string;
  existing: DnsRecord[];
  canAdd: boolean;
};

export type ConflictDecision = "keep" | "replace" | "add";

export type TemplateOperation =
  | {
      kind: "create";
      templateRecordId: string;
      input: DnsRecordInput;
    }
  | {
      kind: "update";
      templateRecordId: string;
      recordId: string;
      input: DnsRecordInput;
    };
