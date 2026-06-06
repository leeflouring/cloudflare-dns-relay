import {
  Cloud,
  CloudOff,
  FilePlus2,
  Pencil,
  RefreshCw,
  Search,
  Trash2,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import type { DnsRecord } from "@worker/routes/cloudflare/types";

const FILTER_TYPES = ["ALL", "A", "AAAA", "CNAME", "TXT", "MX", "CAA"] as const;
type FilterType = (typeof FILTER_TYPES)[number];

function displayName(name: string, zoneName: string): string {
  return name.toLowerCase() === zoneName.toLowerCase() ? "@" : name;
}

type RecordsPanelProps = {
  zoneName: string | null;
  records: DnsRecord[];
  isLoading: boolean;
  isMutating: boolean;
  onRefresh: () => Promise<void>;
  onCreate: () => void;
  onEdit: (record: DnsRecord) => void;
  onDelete: (record: DnsRecord) => void;
};

export function RecordsPanel({
  zoneName,
  records,
  isLoading,
  isMutating,
  onRefresh,
  onCreate,
  onEdit,
  onDelete,
}: RecordsPanelProps): React.ReactElement {
  const [query, setQuery] = useState("");
  const [filterType, setFilterType] = useState<FilterType>("ALL");

  const visibleRecords = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return records.filter((record) => {
      const matchesType =
        filterType === "ALL" || record.type === filterType;
      const matchesQuery =
        normalizedQuery === "" ||
        record.name.toLowerCase().includes(normalizedQuery) ||
        record.content.toLowerCase().includes(normalizedQuery);
      return matchesType && matchesQuery;
    });
  }, [filterType, query, records]);

  return (
    <section className="min-w-0 border border-[var(--line)] bg-[var(--panel)]">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-[var(--line)] p-5">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--orange)]">
            02 / Records
          </p>
          <h2 className="mt-2 font-display text-2xl text-[var(--ink)]">
            DNS 记录
          </h2>
          <p className="mt-1 text-sm text-[var(--ink-muted)]">
            {zoneName === null
              ? "连接后显示区域记录。"
              : `${zoneName} · ${String(records.length)} 条记录`}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="ghost"
            size="compact"
            disabled={zoneName === null || isLoading || isMutating}
            onClick={() => void onRefresh()}
          >
            <RefreshCw
              aria-hidden="true"
              size={15}
              className={isLoading ? "animate-spin" : ""}
            />
            刷新
          </Button>
          <Button
            size="compact"
            disabled={zoneName === null || isMutating}
            onClick={onCreate}
          >
            <FilePlus2 aria-hidden="true" size={15} />
            新增记录
          </Button>
        </div>
      </header>

      <div className="grid gap-3 border-b border-[var(--line)] p-4 sm:grid-cols-[1fr_9rem]">
        <label className="relative">
          <span className="sr-only">搜索记录</span>
          <Search
            aria-hidden="true"
            size={16}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[var(--ink-faint)]"
          />
          <Input
            type="search"
            value={query}
            onChange={(event) => { setQuery(event.currentTarget.value); }}
            placeholder="搜索名称或内容"
            className="pl-9"
          />
        </label>
        <label>
          <span className="sr-only">记录类型</span>
          <Select
            value={filterType}
            onChange={(event) =>
              { setFilterType(event.currentTarget.value as FilterType); }
            }
          >
            {FILTER_TYPES.map((type) => (
              <option key={type} value={type}>
                {type === "ALL" ? "全部类型" : type}
              </option>
            ))}
          </Select>
        </label>
      </div>

      <div className="records-scroll overflow-x-auto" aria-busy={isLoading}>
        <table className="w-full min-w-[780px] border-collapse text-left">
          <thead>
            <tr className="border-b border-[var(--line)] font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--ink-faint)]">
              <th className="px-4 py-3 font-medium">类型</th>
              <th className="px-4 py-3 font-medium">名称</th>
              <th className="px-4 py-3 font-medium">内容</th>
              <th className="px-4 py-3 font-medium">TTL</th>
              <th className="px-4 py-3 font-medium">状态</th>
              <th className="px-4 py-3 text-right font-medium">操作</th>
            </tr>
          </thead>
          <tbody>
            {visibleRecords.map((record) => (
              <tr
                key={record.id}
                className="border-b border-[var(--line)] last:border-b-0 hover:bg-[color-mix(in_srgb,var(--panel-raised)_55%,transparent)]"
              >
                <td className="px-4 py-3">
                  <span className="record-type">{record.type}</span>
                </td>
                <td className="max-w-52 px-4 py-3 font-mono text-sm text-[var(--ink)]">
                  <span className="block truncate" title={record.name}>
                    {zoneName === null
                      ? record.name
                      : displayName(record.name, zoneName)}
                  </span>
                </td>
                <td className="max-w-sm px-4 py-3 font-mono text-xs text-[var(--ink-muted)]">
                  <span className="block truncate" title={record.content}>
                    {record.priority === undefined
                      ? record.content
                      : `${String(record.priority)} ${record.content}`}
                  </span>
                </td>
                <td className="px-4 py-3 font-mono text-xs text-[var(--ink-muted)]">
                  {record.ttl === 1 ? "AUTO" : `${String(record.ttl)}s`}
                </td>
                <td className="px-4 py-3">
                  <span className="inline-flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                    {record.proxied ? (
                      <Cloud aria-hidden="true" size={15} className="text-[var(--orange)]" />
                    ) : (
                      <CloudOff aria-hidden="true" size={15} />
                    )}
                    {record.proxied ? "代理" : "DNS"}
                  </span>
                </td>
                <td className="px-4 py-3">
                  <div className="flex justify-end gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`编辑 ${record.name}`}
                      disabled={
                        isMutating ||
                        ![
                          "A",
                          "AAAA",
                          "CNAME",
                          "TXT",
                          "MX",
                          "CAA",
                        ].includes(record.type)
                      }
                      onClick={() => { onEdit(record); }}
                    >
                      <Pencil aria-hidden="true" size={15} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`删除 ${record.name}`}
                      disabled={isMutating}
                      onClick={() => { onDelete(record); }}
                    >
                      <Trash2 aria-hidden="true" size={15} />
                    </Button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {!isLoading && visibleRecords.length === 0 ? (
          <div className="grid min-h-44 place-items-center p-8 text-center">
            <div>
              <p className="font-display text-xl text-[var(--ink)]">
                {zoneName === null ? "等待连接" : "没有匹配的记录"}
              </p>
              <p className="mt-2 text-sm text-[var(--ink-muted)]">
                {zoneName === null
                  ? "输入 API Token 后即可开始。"
                  : "调整筛选条件，或创建一条新记录。"}
              </p>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
