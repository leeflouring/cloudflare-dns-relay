import {
  AlertTriangle,
  Ban,
  Check,
  CircleDot,
  Play,
  Plus,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select } from "@/components/ui/field";
import type { MutationResult } from "@/modules/dns/hooks/use-cloudflare-dns";
import {
  buildTemplateDiff,
  extractTemplateVariables,
  prepareTemplateOperations,
  resolveTemplateRecords,
} from "@/modules/templates/template-utils";
import type {
  ConflictDecision,
  DnsTemplate,
  TemplateDiffKind,
} from "@/modules/templates/types";
import type { DnsRecord } from "@worker/routes/cloudflare/types";

const DIFF_LABELS: Record<TemplateDiffKind, string> = {
  unchanged: "不变",
  new: "新增",
  conflict: "冲突",
  invalid: "非法",
};

const DIFF_ICONS: Record<TemplateDiffKind, typeof Check> = {
  unchanged: Check,
  new: Plus,
  conflict: AlertTriangle,
  invalid: Ban,
};

type TemplateApplyDialogProps = {
  isOpen: boolean;
  template: DnsTemplate | null;
  zoneName: string;
  existingRecords: DnsRecord[];
  isMutating: boolean;
  onClose: () => void;
  onApply: (
    operations: ReturnType<typeof prepareTemplateOperations>,
  ) => Promise<MutationResult>;
};

export function TemplateApplyDialog({
  isOpen,
  template,
  zoneName,
  existingRecords,
  isMutating,
  onClose,
  onApply,
}: TemplateApplyDialogProps): React.ReactElement {
  const [enabledIds, setEnabledIds] = useState<Set<string>>(
    () =>
      new Set(
        template?.records
          .filter((record) => record.enabledByDefault)
          .map((record) => record.id) ?? [],
      ),
  );
  const [variables, setVariables] = useState<Partial<Record<string, string>>>(
    {},
  );
  const [decisions, setDecisions] = useState<
    Partial<Record<string, ConflictDecision>>
  >({});
  const [result, setResult] = useState<MutationResult | null>(null);

  const templateVariables = useMemo(
    () =>
      template === null
        ? []
        : extractTemplateVariables(template, enabledIds),
    [enabledIds, template],
  );
  const resolved = useMemo(
    () =>
      template === null
        ? { records: [], missingVariables: [] }
        : resolveTemplateRecords(template, enabledIds, variables, zoneName),
    [enabledIds, template, variables, zoneName],
  );
  const diffs = useMemo(
    () =>
      resolved.missingVariables.length === 0
        ? buildTemplateDiff(existingRecords, resolved.records)
        : [],
    [existingRecords, resolved],
  );
  const unresolvedConflicts = diffs.filter(
    (diff) =>
      diff.kind === "conflict" &&
      decisions[diff.templateRecordId] === undefined,
  ).length;
  const invalidCount = diffs.filter((diff) => diff.kind === "invalid").length;
  const operations = prepareTemplateOperations(diffs, decisions);
  const canApply =
    enabledIds.size > 0 &&
    resolved.missingVariables.length === 0 &&
    unresolvedConflicts === 0 &&
    invalidCount === 0 &&
    operations.length > 0;

  return (
    <Dialog
      isOpen={isOpen}
      title={template === null ? "应用模板" : `应用模板：${template.name}`}
      description={`目标区域：${zoneName}。确认后会先下载当前 DNS 快照，再执行下列变更。`}
      width="wide"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isMutating}>
            关闭
          </Button>
          <Button
            disabled={!canApply || isMutating}
            onClick={() => {
              void onApply(operations).then(setResult).catch(() => undefined);
            }}
          >
            <Play aria-hidden="true" size={16} />
            {isMutating
              ? "正在应用"
              : `应用 ${String(operations.length)} 项变更`}
          </Button>
        </>
      }
    >
      {template === null ? null : (
        <div className="grid gap-6">
          <section className="grid gap-3">
            <h3 className="font-display text-xl text-[var(--ink)]">
              选择记录
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {template.records.map((record) => (
                <label
                  key={record.id}
                  className="flex items-start gap-3 border border-[var(--line)] bg-[var(--canvas)] p-3"
                >
                  <input
                    type="checkbox"
                    checked={enabledIds.has(record.id)}
                    onChange={(event) => {
                      setEnabledIds((current) => {
                        const next = new Set(current);
                        if (event.currentTarget.checked) {
                          next.add(record.id);
                        } else {
                          next.delete(record.id);
                        }
                        return next;
                      });
                      setResult(null);
                    }}
                    className="mt-1 accent-[var(--orange)]"
                  />
                  <span className="min-w-0">
                    <span className="record-type mr-2">{record.type}</span>
                    <span className="font-mono text-sm text-[var(--ink)]">
                      {record.name}
                    </span>
                    <span className="mt-1 block truncate font-mono text-xs text-[var(--ink-muted)]">
                      {record.content}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </section>

          {templateVariables.length === 0 ? null : (
            <section className="grid gap-3">
              <h3 className="font-display text-xl text-[var(--ink)]">
                填写变量
              </h3>
              <div className="grid gap-4 sm:grid-cols-2">
                {templateVariables.map((variable) => (
                  <Field
                    key={variable.key}
                    label={variable.label}
                    htmlFor={`template-variable-${variable.key}`}
                    error={
                      resolved.missingVariables.includes(variable.key)
                        ? "此变量为必填项。"
                        : undefined
                    }
                  >
                    <Input
                      id={`template-variable-${variable.key}`}
                      value={variables[variable.key] ?? ""}
                      onChange={(event) => {
                        setVariables((current) => ({
                          ...current,
                          [variable.key]: event.currentTarget.value,
                        }));
                        setResult(null);
                      }}
                      placeholder={variable.key}
                    />
                  </Field>
                ))}
              </div>
            </section>
          )}

          <section className="grid gap-3">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h3 className="font-display text-xl text-[var(--ink)]">
                  差异预览
                </h3>
                <p className="text-sm text-[var(--ink-muted)]">
                  冲突记录必须逐条选择处理方式；非法组合无法提交。
                </p>
              </div>
              <span className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--ink-faint)]">
                {String(diffs.length)} proposed records
              </span>
            </div>

            {resolved.missingVariables.length > 0 ? (
              <div className="border border-[var(--warning)] bg-[color-mix(in_srgb,var(--warning)_8%,transparent)] p-4 text-sm text-[var(--warning)]">
                填写全部必需变量后生成差异预览。
              </div>
            ) : (
              <div className="grid gap-2">
                {diffs.map((diff) => {
                  const Icon = DIFF_ICONS[diff.kind];
                  return (
                    <article
                      key={diff.templateRecordId}
                      className="grid gap-3 border border-[var(--line)] bg-[var(--canvas)] p-4 md:grid-cols-[7rem_1fr_12rem] md:items-center"
                    >
                      <span
                        className={`diff-badge diff-${diff.kind} inline-flex w-fit items-center gap-2`}
                      >
                        <Icon aria-hidden="true" size={14} />
                        {DIFF_LABELS[diff.kind]}
                      </span>
                      <div className="min-w-0">
                        <p className="font-mono text-sm text-[var(--ink)]">
                          <span className="record-type mr-2">
                            {diff.desired.type}
                          </span>
                          {diff.desired.name}
                        </p>
                        <p className="mt-1 truncate font-mono text-xs text-[var(--ink-muted)]">
                          {diff.desired.content}
                        </p>
                        <p className="mt-2 text-xs text-[var(--ink-faint)]">
                          {diff.reason}
                        </p>
                      </div>
                      {diff.kind === "conflict" ? (
                        <label>
                          <span className="sr-only">
                            选择 {diff.desired.name} 的冲突处理方式
                          </span>
                          <Select
                            value={decisions[diff.templateRecordId] ?? ""}
                            onChange={(event) => {
                              setDecisions((current) => ({
                                ...current,
                                [diff.templateRecordId]: event.currentTarget
                                  .value as ConflictDecision,
                              }));
                              setResult(null);
                            }}
                          >
                            <option value="" disabled>
                              选择处理方式
                            </option>
                            <option value="keep">保留现有</option>
                            <option value="replace">替换第一条</option>
                            {diff.canAdd ? (
                              <option value="add">并行新增</option>
                            ) : null}
                          </Select>
                        </label>
                      ) : (
                        <span className="justify-self-start font-mono text-xs text-[var(--ink-faint)] md:justify-self-end">
                          {diff.kind === "new"
                            ? "自动创建"
                            : diff.kind === "unchanged"
                              ? "自动跳过"
                              : "阻止提交"}
                        </span>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>

          {unresolvedConflicts > 0 ? (
            <p className="flex items-center gap-2 text-sm text-[var(--warning)]">
              <CircleDot aria-hidden="true" size={15} />
              仍有 {String(unresolvedConflicts)} 条冲突未选择处理方式。
            </p>
          ) : null}

          {result === null ? null : (
            <section
              aria-live="polite"
              className="border border-[var(--line-strong)] bg-[var(--panel-raised)] p-4"
            >
              <p className="font-display text-lg text-[var(--ink)]">
                模板执行完成
              </p>
              <p className="mt-1 text-sm text-[var(--ink-muted)]">
                成功 {String(result.succeeded)} 项，失败{" "}
                {String(result.failed)} 项。记录列表已经重新同步。
              </p>
              {result.errors.length === 0 ? null : (
                <ul className="mt-3 grid gap-1 text-xs text-[var(--danger)]">
                  {result.errors.map((error, index) => (
                    <li key={`${error}-${String(index)}`}>{error}</li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </div>
      )}
    </Dialog>
  );
}
