import { describe, expect, it } from "vitest";

import {
  BUILT_IN_TEMPLATES,
  buildTemplateDiff,
  extractTemplateVariables,
  normalizeRecordName,
  prepareTemplateOperations,
  recordsToTemplateRecords,
  resolveTemplateRecords,
} from "@/modules/templates/template-utils";
import type { DnsTemplate } from "@/modules/templates/types";
import type {
  DnsRecord,
  DnsRecordInput,
} from "@worker/routes/cloudflare/types";

const BASE_RECORD: DnsRecord = {
  id: "record-1",
  type: "A",
  name: "example.com",
  content: "192.0.2.1",
  ttl: 1,
  proxied: true,
  proxiable: true,
};

const BASE_INPUT: DnsRecordInput = {
  type: "A",
  name: "example.com",
  content: "192.0.2.1",
  ttl: 1,
  proxied: true,
};

describe("normalizeRecordName", () => {
  it("normalizes root, relative, and fully qualified names", () => {
    expect(normalizeRecordName("@", "example.com")).toBe("example.com");
    expect(normalizeRecordName("www", "example.com")).toBe(
      "www.example.com",
    );
    expect(normalizeRecordName("api.example.com.", "example.com")).toBe(
      "api.example.com",
    );
  });
});

describe("template variables", () => {
  it("extracts variables only from enabled records", () => {
    const template = BUILT_IN_TEMPLATES[0];
    const enabledIds = new Set(["website-a", "website-verification"]);
    expect(extractTemplateVariables(template, enabledIds)).toEqual([
      { key: "ORIGIN_IPV4", label: "源站 IPv4" },
      { key: "VERIFICATION_TEXT", label: "TXT 验证内容" },
    ]);
  });

  it("blocks missing variables and resolves root aliases", () => {
    const template: DnsTemplate = {
      id: "test",
      name: "Test",
      description: "",
      isBuiltIn: false,
      records: [
        {
          id: "a",
          type: "A",
          name: "@",
          content: "{{IP}}",
          ttl: 1,
          proxied: true,
          enabledByDefault: true,
        },
        {
          id: "www",
          type: "CNAME",
          name: "www",
          content: "@",
          ttl: 1,
          proxied: true,
          enabledByDefault: true,
        },
      ],
    };
    const enabledIds = new Set(["a", "www"]);

    expect(
      resolveTemplateRecords(template, enabledIds, {}, "example.com"),
    ).toEqual({ records: [], missingVariables: ["IP"] });

    expect(
      resolveTemplateRecords(
        template,
        enabledIds,
        { IP: "192.0.2.10" },
        "example.com",
      ),
    ).toEqual({
      missingVariables: [],
      records: [
        {
          type: "A",
          name: "example.com",
          content: "192.0.2.10",
          ttl: 1,
          proxied: true,
          priority: undefined,
          comment: undefined,
        },
        {
          type: "CNAME",
          name: "www.example.com",
          content: "example.com",
          ttl: 1,
          proxied: true,
          priority: undefined,
          comment: undefined,
        },
      ],
    });
  });
});

describe("buildTemplateDiff", () => {
  it("classifies unchanged and new records", () => {
    expect(buildTemplateDiff([BASE_RECORD], [BASE_INPUT])[0]?.kind).toBe(
      "unchanged",
    );

    const txtInput: DnsRecordInput = {
      type: "TXT",
      name: "example.com",
      content: "verification=abc",
      ttl: 1,
      proxied: false,
    };
    expect(buildTemplateDiff([BASE_RECORD], [txtInput])[0]).toMatchObject({
      kind: "new",
      canAdd: true,
    });
  });

  it("treats same-type CNAME changes as replaceable conflicts", () => {
    const existing: DnsRecord = {
      ...BASE_RECORD,
      type: "CNAME",
      name: "www.example.com",
      content: "old.example.net",
      proxied: false,
    };
    const desired: DnsRecordInput = {
      type: "CNAME",
      name: "www.example.com",
      content: "new.example.net",
      ttl: 1,
      proxied: false,
    };

    expect(buildTemplateDiff([existing], [desired])[0]).toMatchObject({
      kind: "conflict",
      canAdd: false,
    });
  });

  it("blocks CNAME collisions with other record types and NS collisions", () => {
    const cname: DnsRecordInput = {
      type: "CNAME",
      name: "example.com",
      content: "target.example.net",
      ttl: 1,
      proxied: false,
    };
    expect(buildTemplateDiff([BASE_RECORD], [cname])[0]?.kind).toBe(
      "invalid",
    );

    const nsRecord: DnsRecord = {
      ...BASE_RECORD,
      type: "NS",
      content: "ns1.example.net",
      proxied: false,
      proxiable: false,
    };
    expect(buildTemplateDiff([nsRecord], [BASE_INPUT])[0]?.kind).toBe(
      "invalid",
    );
  });

  it("allows A conflicts to be added or replaced", () => {
    const desired = { ...BASE_INPUT, content: "192.0.2.2" };
    const diff = buildTemplateDiff([BASE_RECORD], [desired]);
    const diffId = diff[0].templateRecordId;
    expect(diff[0]).toMatchObject({ kind: "conflict", canAdd: true });

    expect(prepareTemplateOperations(diff, { [diffId]: "add" })).toEqual([
      {
        kind: "create",
        templateRecordId: diffId,
        input: desired,
      },
    ]);
    expect(
      prepareTemplateOperations(diff, { [diffId]: "replace" }),
    ).toEqual([
      {
        kind: "update",
        templateRecordId: diffId,
        recordId: BASE_RECORD.id,
        input: desired,
      },
    ]);
    expect(prepareTemplateOperations(diff, { [diffId]: "keep" })).toEqual([]);
  });
});

describe("recordsToTemplateRecords", () => {
  it("converts zone names and targets to portable aliases", () => {
    const records = [
      BASE_RECORD,
      {
        ...BASE_RECORD,
        id: "record-2",
        type: "CNAME",
        name: "www.example.com",
        content: "example.com",
      },
      {
        ...BASE_RECORD,
        id: "record-3",
        type: "NS",
      },
    ];

    expect(recordsToTemplateRecords(records, "example.com")).toMatchObject([
      { name: "@", content: "192.0.2.1" },
      { name: "www", content: "@" },
    ]);
  });
});
