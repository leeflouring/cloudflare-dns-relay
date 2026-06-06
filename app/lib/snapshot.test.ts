import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createZoneSnapshot,
  downloadZoneSnapshot,
} from "@/lib/snapshot";
import type { DnsRecord, Zone } from "@worker/routes/cloudflare/types";

const ZONE: Zone = {
  id: "zone-id",
  name: "example.com",
  status: "active",
  accountName: "Example account",
};

const RECORDS: DnsRecord[] = [
  {
    id: "record-id",
    type: "A",
    name: "example.com",
    content: "192.0.2.1",
    ttl: 1,
    proxied: true,
    proxiable: true,
  },
];

afterEach(() => {
  vi.restoreAllMocks();
});

describe("createZoneSnapshot", () => {
  it("creates a versioned snapshot without credentials", () => {
    const snapshot = createZoneSnapshot(ZONE, RECORDS, 1_750_000_000_000);

    expect(snapshot).toEqual({
      schemaVersion: 1,
      exportedAt: 1_750_000_000_000,
      zone: {
        id: "zone-id",
        name: "example.com",
        accountName: "Example account",
      },
      records: RECORDS,
    });
    expect(JSON.stringify(snapshot)).not.toContain("token");
  });
});

describe("downloadZoneSnapshot", () => {
  it("downloads a timestamped JSON file and revokes the object URL", () => {
    const createObjectURL = vi.fn(() => "blob:snapshot");
    const revokeObjectURL = vi.fn();
    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: createObjectURL,
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: revokeObjectURL,
    });
    const click = vi
      .spyOn(HTMLAnchorElement.prototype, "click")
      .mockImplementation(() => undefined);

    downloadZoneSnapshot(createZoneSnapshot(ZONE, RECORDS, 0));

    expect(createObjectURL).toHaveBeenCalledOnce();
    expect(click).toHaveBeenCalledOnce();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:snapshot");
    expect(document.querySelector("a[download]")).toBeNull();
  });
});
