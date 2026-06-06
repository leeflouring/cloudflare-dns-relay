import { Plus, Save, Trash2 } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import type {
  DnsTemplate,
  TemplateRecord,
} from "@/modules/templates/types";
import type { SupportedRecordType } from "@worker/routes/cloudflare/types";

const RECORD_TYPES: SupportedRecordType[] = [
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "CAA",
];

function createTemplateRecord(): TemplateRecord {
  return {
    id: crypto.randomUUID(),
    type: "A",
    name: "@",
    content: "",
    ttl: 1,
    proxied: true,
    enabledByDefault: true,
  };
}

function createEmptyTemplate(): DnsTemplate {
  return {
    id: crypto.randomUUID(),
    name: "新建模板",
    description: "",
    isBuiltIn: false,
    records: [createTemplateRecord()],
  };
}

type TemplateEditorDialogProps = {
  isOpen: boolean;
  template: DnsTemplate | null;
  onClose: () => void;
  onSave: (template: DnsTemplate) => void;
};

export function TemplateEditorDialog({
  isOpen,
  template,
  onClose,
  onSave,
}: TemplateEditorDialogProps): React.ReactElement {
  const [draft, setDraft] = useState<DnsTemplate>(() =>
    template === null
      ? createEmptyTemplate()
      : {
          ...template,
          isBuiltIn: false,
          records: template.records.map((record) => ({ ...record })),
        },
  );
  const [error, setError] = useState<string | null>(null);

  const updateRecord = (
    recordId: string,
    update: (record: TemplateRecord) => TemplateRecord,
  ): void => {
    setDraft((current) => ({
      ...current,
      records: current.records.map((record) =>
        record.id === recordId ? update(record) : record,
      ),
    }));
  };

  return (
    <Dialog
      isOpen={isOpen}
      title={template === null ? "创建自定义模板" : "编辑自定义模板"}
      description="模板只保存在当前浏览器的 localStorage，不包含 Cloudflare API Token。使用 {{VARIABLE_NAME}} 可创建应用时填写的变量。"
      width="wide"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            取消
          </Button>
          <Button type="submit" form="template-editor-form">
            <Save aria-hidden="true" size={16} />
            保存模板
          </Button>
        </>
      }
    >
      <form
        id="template-editor-form"
        className="grid gap-6"
        onSubmit={(event) => {
          event.preventDefault();
          if (draft.name.trim() === "") {
            setError("模板名称不能为空。");
            return;
          }
          if (draft.records.length === 0) {
            setError("模板至少需要一条 DNS 记录。");
            return;
          }
          const hasIncompleteRecord = draft.records.some(
            (record) =>
              record.name.trim() === "" || record.content.trim() === "",
          );
          if (hasIncompleteRecord) {
            setError("每条模板记录都必须填写名称和内容。");
            return;
          }

          onSave({
            ...draft,
            name: draft.name.trim(),
            description: draft.description.trim(),
            isBuiltIn: false,
          });
          onClose();
        }}
      >
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="模板名称" htmlFor="template-name">
            <Input
              id="template-name"
              value={draft.name}
              onChange={(event) =>
                { setDraft((current) => ({
                  ...current,
                  name: event.currentTarget.value,
                })); }
              }
            />
          </Field>
          <Field label="说明" htmlFor="template-description">
            <Input
              id="template-description"
              value={draft.description}
              onChange={(event) =>
                { setDraft((current) => ({
                  ...current,
                  description: event.currentTarget.value,
                })); }
              }
              placeholder="说明该模板适用的场景"
            />
          </Field>
        </div>

        <div className="grid gap-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display text-xl text-[var(--ink)]">
                模板记录
              </h3>
              <p className="text-sm text-[var(--ink-muted)]">
                @ 表示根域；目标内容也可使用 @。
              </p>
            </div>
            <Button
              variant="secondary"
              size="compact"
              onClick={() =>
                { setDraft((current) => ({
                  ...current,
                  records: [...current.records, createTemplateRecord()],
                })); }
              }
            >
              <Plus aria-hidden="true" size={15} />
              添加行
            </Button>
          </div>

          <div className="grid gap-3">
            {draft.records.map((record, index) => {
              const isProxyEligible =
                record.type === "A" ||
                record.type === "AAAA" ||
                record.type === "CNAME";
              return (
                <article
                  key={record.id}
                  className="grid gap-3 border border-[var(--line)] bg-[var(--canvas)] p-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs uppercase tracking-[0.12em] text-[var(--ink-faint)]">
                      Record {String(index + 1).padStart(2, "0")}
                    </span>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`删除模板记录 ${String(index + 1)}`}
                      disabled={draft.records.length === 1}
                      onClick={() =>
                        { setDraft((current) => ({
                          ...current,
                          records: current.records.filter(
                            (item) => item.id !== record.id,
                          ),
                        })); }
                      }
                    >
                      <Trash2 aria-hidden="true" size={15} />
                    </Button>
                  </div>

                  <div className="grid gap-3 md:grid-cols-[7rem_1fr_1.5fr]">
                    <Field label="类型" htmlFor={`template-type-${record.id}`}>
                      <Select
                        id={`template-type-${record.id}`}
                        value={record.type}
                        onChange={(event) => {
                          const type = event.currentTarget
                            .value as SupportedRecordType;
                          updateRecord(record.id, (current) => ({
                            ...current,
                            type,
                            proxied:
                              type === "A" ||
                              type === "AAAA" ||
                              type === "CNAME"
                                ? current.proxied
                                : false,
                            priority:
                              type === "MX" ? current.priority ?? 10 : undefined,
                          }));
                        }}
                      >
                        {RECORD_TYPES.map((type) => (
                          <option key={type} value={type}>
                            {type}
                          </option>
                        ))}
                      </Select>
                    </Field>
                    <Field label="名称" htmlFor={`template-name-${record.id}`}>
                      <Input
                        id={`template-name-${record.id}`}
                        value={record.name}
                        onChange={(event) =>
                          { updateRecord(record.id, (current) => ({
                            ...current,
                            name: event.currentTarget.value,
                          })); }
                        }
                      />
                    </Field>
                    <Field label="内容" htmlFor={`template-content-${record.id}`}>
                      <Textarea
                        id={`template-content-${record.id}`}
                        rows={2}
                        value={record.content}
                        onChange={(event) =>
                          { updateRecord(record.id, (current) => ({
                            ...current,
                            content: event.currentTarget.value,
                          })); }
                        }
                        className="min-h-11"
                      />
                    </Field>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <Field label="TTL" htmlFor={`template-ttl-${record.id}`}>
                      <Input
                        id={`template-ttl-${record.id}`}
                        type="number"
                        min={1}
                        value={record.ttl}
                        onChange={(event) =>
                          { updateRecord(record.id, (current) => ({
                            ...current,
                            ttl: Number(event.currentTarget.value),
                          })); }
                        }
                      />
                    </Field>
                    {record.type === "MX" ? (
                      <Field
                        label="优先级"
                        htmlFor={`template-priority-${record.id}`}
                      >
                        <Input
                          id={`template-priority-${record.id}`}
                          type="number"
                          min={0}
                          max={65535}
                          value={record.priority ?? 10}
                          onChange={(event) =>
                            { updateRecord(record.id, (current) => ({
                              ...current,
                              priority: Number(event.currentTarget.value),
                            })); }
                          }
                        />
                      </Field>
                    ) : (
                      <Field
                        label="Cloudflare 代理"
                        htmlFor={`template-proxied-${record.id}`}
                      >
                        <label className="flex min-h-11 items-center gap-3 rounded-md border border-[var(--line-strong)] px-3">
                          <input
                            id={`template-proxied-${record.id}`}
                            type="checkbox"
                            checked={isProxyEligible && record.proxied}
                            disabled={!isProxyEligible}
                            onChange={(event) =>
                              { updateRecord(record.id, (current) => ({
                                ...current,
                                proxied: event.currentTarget.checked,
                              })); }
                            }
                            className="accent-[var(--orange)]"
                          />
                          <span className="text-sm text-[var(--ink-muted)]">
                            {isProxyEligible && record.proxied
                              ? "已代理"
                              : "仅 DNS"}
                          </span>
                        </label>
                      </Field>
                    )}
                    <Field
                      label="默认启用"
                      htmlFor={`template-enabled-${record.id}`}
                    >
                      <label className="flex min-h-11 items-center gap-3 rounded-md border border-[var(--line-strong)] px-3">
                        <input
                          id={`template-enabled-${record.id}`}
                          type="checkbox"
                          checked={record.enabledByDefault}
                          onChange={(event) =>
                            { updateRecord(record.id, (current) => ({
                              ...current,
                              enabledByDefault: event.currentTarget.checked,
                            })); }
                          }
                          className="accent-[var(--orange)]"
                        />
                        <span className="text-sm text-[var(--ink-muted)]">
                          应用时默认选择
                        </span>
                      </label>
                    </Field>
                  </div>
                </article>
              );
            })}
          </div>
        </div>

        {error === null ? null : (
          <p role="alert" className="border-l-2 border-[var(--danger)] pl-3 text-sm text-[var(--danger)]">
            {error}
          </p>
        )}
      </form>
    </Dialog>
  );
}
