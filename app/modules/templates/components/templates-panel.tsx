import {
  Copy,
  FilePlus2,
  Pencil,
  Play,
  Save,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DnsTemplate } from "@/modules/templates/types";

type TemplatesPanelProps = {
  templates: DnsTemplate[];
  customTemplateCount: number;
  zoneName: string | null;
  recordCount: number;
  isHydrated: boolean;
  onApply: (template: DnsTemplate) => void;
  onCreate: () => void;
  onSaveCurrentZone: () => void;
  onDuplicate: (template: DnsTemplate) => void;
  onEdit: (template: DnsTemplate) => void;
  onDelete: (template: DnsTemplate) => void;
};

export function TemplatesPanel({
  templates,
  customTemplateCount,
  zoneName,
  recordCount,
  isHydrated,
  onApply,
  onCreate,
  onSaveCurrentZone,
  onDuplicate,
  onEdit,
  onDelete,
}: TemplatesPanelProps): React.ReactElement {
  return (
    <section className="min-w-0 border border-[var(--line)] bg-[var(--panel)]">
      <header className="border-b border-[var(--line)] p-5">
        <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--orange)]">
          03 / Templates
        </p>
        <h2 className="mt-2 font-display text-2xl text-[var(--ink)]">
          快速配置模板
        </h2>
        <p className="mt-1 text-sm leading-6 text-[var(--ink-muted)]">
          先预览差异，再决定冲突处理方式。自定义模板仅保存在当前浏览器。
        </p>
      </header>

      <div className="grid gap-3 p-4">
        {templates.map((template) => (
          <article
            key={template.id}
            className="group border border-[var(--line)] bg-[var(--canvas)] p-4 transition-colors hover:border-[var(--line-strong)]"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-lg text-[var(--ink)]">
                    {template.name}
                  </h3>
                  <span className="template-origin">
                    {template.isBuiltIn ? "内置" : "本地"}
                  </span>
                </div>
                <p className="mt-1 text-sm leading-5 text-[var(--ink-muted)]">
                  {template.description || "未填写模板说明。"}
                </p>
                <p className="mt-3 font-mono text-[0.68rem] uppercase tracking-[0.12em] text-[var(--ink-faint)]">
                  {String(template.records.length)} records
                </p>
              </div>
              <Button
                size="compact"
                disabled={zoneName === null}
                onClick={() => { onApply(template); }}
              >
                <Play aria-hidden="true" size={14} />
                应用
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-1 border-t border-[var(--line)] pt-3">
              <Button
                variant="ghost"
                size="compact"
                onClick={() => { onDuplicate(template); }}
              >
                <Copy aria-hidden="true" size={14} />
                复制
              </Button>
              {template.isBuiltIn ? null : (
                <>
                  <Button
                    variant="ghost"
                    size="compact"
                    onClick={() => { onEdit(template); }}
                  >
                    <Pencil aria-hidden="true" size={14} />
                    编辑
                  </Button>
                  <Button
                    variant="ghost"
                    size="compact"
                    onClick={() => { onDelete(template); }}
                  >
                    <Trash2 aria-hidden="true" size={14} />
                    删除
                  </Button>
                </>
              )}
            </div>
          </article>
        ))}
      </div>

      <footer className="grid gap-2 border-t border-[var(--line)] p-4">
        <Button variant="secondary" onClick={onCreate}>
          <FilePlus2 aria-hidden="true" size={16} />
          从空白创建模板
        </Button>
        <Button
          variant="ghost"
          disabled={zoneName === null || recordCount === 0}
          onClick={onSaveCurrentZone}
        >
          <Save aria-hidden="true" size={16} />
          保存当前区域为模板
        </Button>
        <p className="text-center font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--ink-faint)]">
          {isHydrated
            ? `${String(customTemplateCount)} local templates`
            : "loading local templates"}
        </p>
      </footer>
    </section>
  );
}
