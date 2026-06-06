import type { DnsRecord, Zone } from "@worker/routes/cloudflare/types";

export type ZoneSnapshot = {
  schemaVersion: 1;
  exportedAt: number;
  zone: Pick<Zone, "id" | "name" | "accountName">;
  records: DnsRecord[];
};

function sanitizeFilenamePart(value: string): string {
  return value.replace(/[^a-z0-9.-]+/gi, "-").replace(/^-+|-+$/g, "");
}

export function createZoneSnapshot(
  zone: Zone,
  records: DnsRecord[],
  exportedAt = Date.now(),
): ZoneSnapshot {
  return {
    schemaVersion: 1,
    exportedAt,
    zone: {
      id: zone.id,
      name: zone.name,
      accountName: zone.accountName,
    },
    records,
  };
}

export function downloadZoneSnapshot(snapshot: ZoneSnapshot): void {
  const blob = new Blob([JSON.stringify(snapshot, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  const date = new Date(snapshot.exportedAt).toISOString().replace(/[:.]/g, "-");
  const zoneName = sanitizeFilenamePart(snapshot.zone.name) || "zone";

  anchor.href = url;
  anchor.download = `${zoneName}-dns-snapshot-${date}.json`;
  anchor.hidden = true;
  document.body.append(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
