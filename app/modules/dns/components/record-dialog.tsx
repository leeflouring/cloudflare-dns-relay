import { Save } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { normalizeRecordName } from "@/modules/templates/template-utils";
import type {
  DnsRecord,
  DnsRecordInput,
  SupportedRecordType,
} from "@worker/routes/cloudflare/types";

const RECORD_TYPES: SupportedRecordType[] = [
  "A",
  "AAAA",
  "CNAME",
  "TXT",
  "MX",
  "CAA",
];

type RecordFormState = {
  type: SupportedRecordType;
  name: string;
  content: string;
  ttl: string;
  proxied: boolean;
  priority: string;
  comment: string;
};

const EMPTY_FORM: RecordFormState = {
  type: "A",
  name: "@",
  content: "",
  ttl: "1",
  proxied: true,
  priority: "10",
  comment: "",
};

function recordToForm(record: DnsRecord | null): RecordFormState {
  if (
    record === null ||
    !RECORD_TYPES.includes(record.type as SupportedRecordType)
  ) {
    return EMPTY_FORM;
  }

  return {
    type: record.type as SupportedRecordType,
    name: record.name,
    content: record.content,
    ttl: String(record.ttl),
    proxied: record.proxied,
    priority: String(record.priority ?? 10),
    comment: record.comment ?? "",
  };
}

type RecordDialogProps = {
  isOpen: boolean;
  zoneName: string;
  record: DnsRecord | null;
  isSaving: boolean;
  onClose: () => void;
  onSubmit: (input: DnsRecordInput) => Promise<void>;
};

export function RecordDialog({
  isOpen,
  zoneName,
  record,
  isSaving,
  onClose,
  onSubmit,
}: RecordDialogProps): React.ReactElement {
  const [form, setForm] = useState<RecordFormState>(() =>
    recordToForm(record),
  );
  const [formError, setFormError] = useState<string | null>(null);

  const isProxyEligible =
    form.type === "A" || form.type === "AAAA" || form.type === "CNAME";

  return (
    <Dialog
      isOpen={isOpen}
      title={record === null ? "新增 DNS 记录" : "编辑 DNS 记录"}
      description="提交前会重新获取当前记录并下载 JSON 快照。快照失败时不会发送变更。"
      onClose={onClose}
      footer={
        <>
          <Button variant="ghost" onClick={onClose} disabled={isSaving}>
            取消
          </Button>
          <Button
            type="submit"
            form="record-form"
            disabled={isSaving}
          >
            <Save aria-hidden="true" size={16} />
            {isSaving ? "处理中" : "保存记录"}
          </Button>
        </>
      }
    >
      <form
        id="record-form"
        className="grid gap-5"
        onSubmit={(event) => {
          event.preventDefault();
          const ttl = Number(form.ttl);
          const priority =
            form.type === "MX" ? Number(form.priority) : undefined;

          if (form.name.trim() === "" || form.content.trim() === "") {
            setFormError("名称和内容不能为空。");
            return;
          }
          if (ttl !== 1 && (ttl < 60 || ttl > 86400)) {
            setFormError("TTL 必须为自动 1，或 60 到 86400 秒。");
            return;
          }
          if (
            form.type === "MX" &&
            (priority === undefined ||
              !Number.isInteger(priority) ||
              priority < 0 ||
              priority > 65535)
          ) {
            setFormError("MX 优先级必须是 0 到 65535 的整数。");
            return;
          }

          setFormError(null);
          void onSubmit({
            type: form.type,
            name: normalizeRecordName(form.name, zoneName),
            content:
              form.type === "CNAME" && form.content.trim() === "@"
                ? zoneName
                : form.content.trim(),
            ttl,
            proxied: isProxyEligible && form.proxied,
            priority,
            comment: form.comment.trim() || undefined,
          });
        }}
      >
        <div className="grid gap-4 sm:grid-cols-[10rem_1fr]">
          <Field label="类型" htmlFor="record-type">
            <Select
              id="record-type"
              value={form.type}
              onChange={(event) => {
                const type = event.currentTarget.value as SupportedRecordType;
                setForm((current) => ({
                  ...current,
                  type,
                  proxied:
                    type === "A" || type === "AAAA" || type === "CNAME"
                      ? current.proxied
                      : false,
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
          <Field
            label="名称"
            htmlFor="record-name"
            hint={`可填 @、子域前缀或完整域名，当前区域为 ${zoneName}。`}
          >
            <Input
              id="record-name"
              value={form.name}
              onChange={(event) => {
                const name = event.currentTarget.value;
                setForm((current) => ({
                  ...current,
                  name,
                }));
              }}
              placeholder="@ 或 www"
            />
          </Field>
        </div>

        <Field label="内容" htmlFor="record-content">
          <Textarea
            id="record-content"
            value={form.content}
            onChange={(event) => {
              const content = event.currentTarget.value;
              setForm((current) => ({
                ...current,
                content,
              }));
            }}
            placeholder={
              form.type === "A"
                ? "192.0.2.1"
                : form.type === "CNAME"
                  ? "@ 或 target.example.com"
                  : "记录内容"
            }
          />
        </Field>

        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label="TTL"
            htmlFor="record-ttl"
            hint="1 表示 Cloudflare 自动，或输入 60–86400 秒。"
          >
            <Input
              id="record-ttl"
              type="number"
              min={1}
              value={form.ttl}
              onChange={(event) => {
                const ttl = event.currentTarget.value;
                setForm((current) => ({
                  ...current,
                  ttl,
                }));
              }}
            />
          </Field>
          {form.type === "MX" ? (
            <Field label="优先级" htmlFor="record-priority">
              <Input
                id="record-priority"
                type="number"
                min={0}
                max={65535}
                value={form.priority}
                onChange={(event) => {
                  const priority = event.currentTarget.value;
                  setForm((current) => ({
                    ...current,
                    priority,
                  }));
                }}
              />
            </Field>
          ) : (
            <Field
              label="Cloudflare 代理"
              htmlFor="record-proxied"
              hint={
                isProxyEligible
                  ? "仅 A、AAAA、CNAME 可启用。"
                  : "当前记录类型不支持代理。"
              }
            >
              <label className="flex min-h-11 items-center gap-3 rounded-md border border-[var(--line-strong)] bg-[var(--canvas)] px-3">
                <input
                  id="record-proxied"
                  type="checkbox"
                  checked={isProxyEligible && form.proxied}
                  disabled={!isProxyEligible}
                  onChange={(event) => {
                    const proxied = event.currentTarget.checked;
                    setForm((current) => ({
                      ...current,
                      proxied,
                    }));
                  }}
                  className="accent-[var(--orange)]"
                />
                <span className="text-sm text-[var(--ink-muted)]">
                  {isProxyEligible && form.proxied ? "已代理" : "仅 DNS"}
                </span>
              </label>
            </Field>
          )}
        </div>

        <Field label="备注" htmlFor="record-comment" hint="可选，最多 100 字符。">
          <Input
            id="record-comment"
            maxLength={100}
            value={form.comment}
            onChange={(event) => {
              const comment = event.currentTarget.value;
              setForm((current) => ({
                ...current,
                comment,
              }));
            }}
          />
        </Field>

        {formError === null ? null : (
          <p role="alert" className="border-l-2 border-[var(--danger)] pl-3 text-sm text-[var(--danger)]">
            {formError}
          </p>
        )}
      </form>
    </Dialog>
  );
}
