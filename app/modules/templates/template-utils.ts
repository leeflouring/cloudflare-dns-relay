import type {
  DnsRecord,
  DnsRecordInput,
  SupportedRecordType,
} from "@worker/routes/cloudflare/types";

import type {
  ConflictDecision,
  DnsTemplate,
  TemplateDiff,
  TemplateOperation,
  TemplateRecord,
  TemplateVariable,
} from "./types";

const VARIABLE_PATTERN = /\{\{([A-Z0-9_]+)\}\}/g;
const MULTI_VALUE_TYPES = new Set<SupportedRecordType>(["TXT", "MX", "CAA"]);

export const BUILT_IN_TEMPLATES: DnsTemplate[] = [
  {
    id: "builtin-basic-website",
    name: "基础网站",
    description: "根域地址、www 别名与可选验证记录。",
    isBuiltIn: true,
    records: [
      {
        id: "website-a",
        type: "A",
        name: "@",
        content: "{{ORIGIN_IPV4}}",
        ttl: 1,
        proxied: true,
        enabledByDefault: true,
      },
      {
        id: "website-aaaa",
        type: "AAAA",
        name: "@",
        content: "{{ORIGIN_IPV6}}",
        ttl: 1,
        proxied: true,
        enabledByDefault: false,
      },
      {
        id: "website-www",
        type: "CNAME",
        name: "www",
        content: "@",
        ttl: 1,
        proxied: true,
        enabledByDefault: true,
      },
      {
        id: "website-verification",
        type: "TXT",
        name: "@",
        content: "{{VERIFICATION_TEXT}}",
        ttl: 1,
        proxied: false,
        enabledByDefault: false,
      },
    ],
  },
];

const VARIABLE_LABELS = new Map<string, string>([
  ["ORIGIN_IPV4", "源站 IPv4"],
  ["ORIGIN_IPV6", "源站 IPv6"],
  ["VERIFICATION_TEXT", "TXT 验证内容"],
]);

export function normalizeRecordName(name: string, zoneName: string): string {
  const trimmedName = name.trim().replace(/\.$/, "");
  const normalizedZone = zoneName.trim().replace(/\.$/, "");

  if (trimmedName === "@") {
    return normalizedZone;
  }

  if (
    trimmedName.toLowerCase() === normalizedZone.toLowerCase() ||
    trimmedName.toLowerCase().endsWith(`.${normalizedZone.toLowerCase()}`)
  ) {
    return trimmedName;
  }

  return `${trimmedName}.${normalizedZone}`;
}

export function extractTemplateVariables(
  template: DnsTemplate,
  enabledIds?: Set<string>,
): TemplateVariable[] {
  const keys = new Set<string>();

  for (const record of template.records) {
    if (enabledIds !== undefined && !enabledIds.has(record.id)) {
      continue;
    }

    for (const source of [record.name, record.content]) {
      for (const match of source.matchAll(VARIABLE_PATTERN)) {
        keys.add(match[1]);
      }
    }
  }

  return Array.from(keys)
    .sort()
    .map((key) => ({
      key,
      label: VARIABLE_LABELS.get(key) ?? key.replaceAll("_", " "),
    }));
}

function replaceVariables(
  value: string,
  variables: Partial<Record<string, string>>,
): string {
  return value.replace(VARIABLE_PATTERN, (_, key: string) => {
    return variables[key]?.trim() ?? "";
  });
}

export function resolveTemplateRecords(
  template: DnsTemplate,
  enabledIds: Set<string>,
  variables: Partial<Record<string, string>>,
  zoneName: string,
): { records: DnsRecordInput[]; missingVariables: string[] } {
  const missingVariables = extractTemplateVariables(template, enabledIds)
    .filter((variable) => (variables[variable.key]?.trim() ?? "") === "")
    .map((variable) => variable.key);

  if (missingVariables.length > 0) {
    return { records: [], missingVariables };
  }

  const records = template.records
    .filter((record) => enabledIds.has(record.id))
    .map((record): DnsRecordInput => {
      const resolvedContent = replaceVariables(record.content, variables);
      const content = resolvedContent === "@" ? zoneName : resolvedContent;

      return {
        type: record.type,
        name: normalizeRecordName(
          replaceVariables(record.name, variables),
          zoneName,
        ),
        content,
        ttl: record.ttl,
        proxied: record.proxied,
        priority: record.priority,
        comment: record.comment,
      };
    });

  return { records, missingVariables: [] };
}

function isSameRecord(existing: DnsRecord, desired: DnsRecordInput): boolean {
  return (
    existing.type === desired.type &&
    existing.name.toLowerCase() === desired.name.toLowerCase() &&
    existing.content === desired.content &&
    existing.ttl === desired.ttl &&
    existing.proxied === desired.proxied &&
    (existing.priority ?? undefined) === (desired.priority ?? undefined)
  );
}

function canCoexistWithSameType(type: SupportedRecordType): boolean {
  return MULTI_VALUE_TYPES.has(type);
}

export function buildTemplateDiff(
  existingRecords: DnsRecord[],
  desiredRecords: DnsRecordInput[],
): TemplateDiff[] {
  return desiredRecords.map((desired, index) => {
    const sameName = existingRecords.filter(
      (record) => record.name.toLowerCase() === desired.name.toLowerCase(),
    );
    const exact = sameName.find((record) => isSameRecord(record, desired));
    const templateRecordId = `resolved-${String(index)}`;

    if (exact !== undefined) {
      return {
        templateRecordId,
        desired,
        kind: "unchanged",
        reason: "Cloudflare 中已存在完全相同的记录。",
        existing: [exact],
        canAdd: false,
      };
    }

    const hasNs = sameName.some((record) => record.type === "NS");
    const hasCname = sameName.some((record) => record.type === "CNAME");
    const conflictsWithCname =
      (desired.type === "CNAME" &&
        sameName.some((record) => record.type !== "CNAME")) ||
      (desired.type !== "CNAME" && hasCname);

    if (hasNs || conflictsWithCname) {
      return {
        templateRecordId,
        desired,
        kind: "invalid",
        reason: hasNs
          ? "同名 NS 记录不能与其他类型共存。"
          : "CNAME 不能与同名的其他记录共存。",
        existing: sameName,
        canAdd: false,
      };
    }

    const sameType = sameName.filter(
      (record) => record.type === desired.type,
    );
    if (sameType.length === 0 || canCoexistWithSameType(desired.type)) {
      return {
        templateRecordId,
        desired,
        kind: "new",
        reason: "将创建新记录。",
        existing: sameType,
        canAdd: true,
      };
    }

    return {
      templateRecordId,
      desired,
      kind: "conflict",
      reason: "存在同名同类型但内容不同的记录。",
      existing: sameType,
      canAdd: desired.type === "A" || desired.type === "AAAA",
    };
  });
}

export function prepareTemplateOperations(
  diffs: TemplateDiff[],
  decisions: Partial<Record<string, ConflictDecision>>,
): TemplateOperation[] {
  const operations: TemplateOperation[] = [];

  for (const diff of diffs) {
    if (diff.kind === "new") {
      operations.push({
        kind: "create",
        templateRecordId: diff.templateRecordId,
        input: diff.desired,
      });
      continue;
    }

    if (diff.kind !== "conflict") {
      continue;
    }

    const decision = decisions[diff.templateRecordId] ?? "keep";
    if (decision === "add" && diff.canAdd) {
      operations.push({
        kind: "create",
        templateRecordId: diff.templateRecordId,
        input: diff.desired,
      });
      continue;
    }

    if (decision === "replace") {
      const existing = diff.existing.at(0);
      if (existing !== undefined) {
        operations.push({
          kind: "update",
          templateRecordId: diff.templateRecordId,
          recordId: existing.id,
          input: diff.desired,
        });
      }
    }
  }

  return operations;
}

export function recordsToTemplateRecords(
  records: DnsRecord[],
  zoneName?: string,
): TemplateRecord[] {
  return records
    .filter((record) =>
      ["A", "AAAA", "CNAME", "TXT", "MX", "CAA"].includes(record.type),
    )
    .map((record, index) => {
      const normalizedZone = zoneName?.toLowerCase();
      const normalizedName = record.name.toLowerCase();
      let name = record.name;

      if (normalizedZone !== undefined && zoneName !== undefined) {
        if (normalizedName === normalizedZone) {
          name = "@";
        } else if (normalizedName.endsWith(`.${normalizedZone}`)) {
          name = record.name.slice(0, -(zoneName.length + 1));
        }
      }

      return {
        id: `imported-${String(index)}-${record.id}`,
        type: record.type as SupportedRecordType,
        name,
        content:
          normalizedZone !== undefined &&
          record.content.toLowerCase() === normalizedZone
            ? "@"
            : record.content,
        ttl: record.ttl,
        proxied: record.proxied,
        priority: record.priority,
        comment: record.comment,
        enabledByDefault: true,
      };
    });
}
