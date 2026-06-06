import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  BookOpen,
  LockKeyhole,
  Network,
  Trash2,
  X,
} from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ConnectionPanel } from "@/modules/dns/components/connection-panel";
import { RecordDialog } from "@/modules/dns/components/record-dialog";
import { RecordsPanel } from "@/modules/dns/components/records-panel";
import { useCloudflareDns } from "@/modules/dns/hooks/use-cloudflare-dns";
import { TemplateApplyDialog } from "@/modules/templates/components/template-apply-dialog";
import { TemplateEditorDialog } from "@/modules/templates/components/template-editor-dialog";
import { TemplatesPanel } from "@/modules/templates/components/templates-panel";
import { useCustomTemplates } from "@/modules/templates/hooks/use-custom-templates";
import {
  BUILT_IN_TEMPLATES,
  recordsToTemplateRecords,
} from "@/modules/templates/template-utils";
import type { DnsTemplate } from "@/modules/templates/types";
import type {
  DnsRecord,
  DnsRecordInput,
} from "@worker/routes/cloudflare/types";

export function HomePage(): React.ReactElement {
  const dns = useCloudflareDns();
  const customTemplates = useCustomTemplates();
  const [editingRecord, setEditingRecord] = useState<DnsRecord | null>(null);
  const [isRecordDialogOpen, setIsRecordDialogOpen] = useState(false);
  const [deletingRecord, setDeletingRecord] = useState<DnsRecord | null>(null);
  const [editingTemplate, setEditingTemplate] =
    useState<DnsTemplate | null>(null);
  const [isTemplateEditorOpen, setIsTemplateEditorOpen] = useState(false);
  const [applyingTemplate, setApplyingTemplate] =
    useState<DnsTemplate | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const templates = useMemo(
    () => [...BUILT_IN_TEMPLATES, ...customTemplates.templates],
    [customTemplates.templates],
  );

  const openTemplateEditor = (template: DnsTemplate | null): void => {
    setEditingTemplate(template);
    setIsTemplateEditorOpen(true);
  };

  const duplicateTemplate = (template: DnsTemplate): void => {
    openTemplateEditor({
      ...template,
      id: crypto.randomUUID(),
      name: `${template.name} 副本`,
      isBuiltIn: false,
      records: template.records.map((record) => ({
        ...record,
        id: crypto.randomUUID(),
      })),
    });
  };

  const saveCurrentZoneAsTemplate = (): void => {
    if (dns.selectedZone === null) {
      return;
    }
    openTemplateEditor({
      id: crypto.randomUUID(),
      name: `${dns.selectedZone.name} 当前配置`,
      description: `从 ${dns.selectedZone.name} 的当前记录创建。`,
      isBuiltIn: false,
      records: recordsToTemplateRecords(
        dns.records,
        dns.selectedZone.name,
      ),
    });
  };

  const handleRecordSubmit = async (
    input: DnsRecordInput,
  ): Promise<void> => {
    try {
      if (editingRecord === null) {
        await dns.createRecord(input);
        setNotice("DNS 记录已创建，变更前快照已下载。");
      } else {
        await dns.updateRecord(editingRecord.id, input);
        setNotice("DNS 记录已更新，变更前快照已下载。");
      }
      setIsRecordDialogOpen(false);
    } catch {
      // Hook exposes the safe error message in the page-level alert.
    }
  };

  const handleDeleteRecord = async (): Promise<void> => {
    if (deletingRecord === null) {
      return;
    }
    try {
      await dns.deleteRecord(deletingRecord.id);
      setDeletingRecord(null);
      setNotice("DNS 记录已删除，变更前快照已下载。");
    } catch {
      // Hook exposes the safe error message in the page-level alert.
    }
  };

  return (
    <div className="min-h-screen">
      <header className="border-b border-[var(--line)] bg-[color-mix(in_srgb,var(--canvas)_88%,transparent)] backdrop-blur">
        <div className="mx-auto flex max-w-[1500px] items-center justify-between gap-4 px-4 py-4 sm:px-6 lg:px-8">
          <a href="/" className="group flex items-center gap-3">
            <span className="grid size-10 place-items-center border border-[var(--orange)] text-[var(--orange)] transition-colors group-hover:bg-[var(--orange)] group-hover:text-[#17130d]">
              <Network aria-hidden="true" size={20} />
            </span>
            <span>
              <span className="block font-display text-xl leading-none text-[var(--ink)]">
                DNS Relay
              </span>
              <span className="mt-1 block font-mono text-[0.6rem] uppercase tracking-[0.2em] text-[var(--ink-faint)]">
                Cloudflare control surface
              </span>
            </span>
          </a>
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-2 font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--ink-faint)] sm:flex">
              <LockKeyhole aria-hidden="true" size={13} />
              private / browser saved
            </span>
            <a
              href="https://developers.cloudflare.com/api/resources/dns/subresources/records/"
              target="_blank"
              rel="noreferrer"
              aria-label="Cloudflare API 文档"
              className="grid size-10 place-items-center rounded-md text-[var(--ink-muted)] transition-colors hover:bg-[var(--panel)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--orange)]"
            >
              <BookOpen aria-hidden="true" size={18} />
            </a>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1500px] px-4 py-8 sm:px-6 lg:px-8 lg:py-12">
        <section className="hero-grid mb-8 grid gap-8 border-b border-[var(--line)] pb-8 lg:grid-cols-[1.3fr_0.7fr] lg:items-end">
          <div>
            <p className="mb-4 flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-[var(--orange)]">
              <span className="h-px w-10 bg-[var(--orange)]" />
              Fast path to authoritative DNS
            </p>
            <h1 className="max-w-4xl font-display text-4xl leading-[1.02] text-[var(--ink)] sm:text-6xl lg:text-7xl">
              跳过控制台层级，
              <span className="text-[var(--ink-muted)]">直接配置 DNS。</span>
            </h1>
          </div>
          <div className="grid gap-3 border-l border-[var(--line-strong)] pl-5">
            <p className="max-w-md text-sm leading-6 text-[var(--ink-muted)]">
              面向私有部署的轻量控制台。令牌保存在当前浏览器，写入前自动刷新并下载区域快照。
            </p>
            <div className="flex flex-wrap gap-x-5 gap-y-2 font-mono text-[0.68rem] uppercase tracking-[0.1em] text-[var(--ink-faint)]">
              <span>6 record types</span>
              <span>zero database</span>
              <span>preview first</span>
            </div>
          </div>
        </section>

        {dns.error === null ? null : (
          <div
            role="alert"
            className="mb-5 flex items-start justify-between gap-4 border border-[var(--danger)] bg-[color-mix(in_srgb,var(--danger)_8%,transparent)] p-4 text-sm text-[var(--danger)]"
          >
            <span className="flex items-start gap-3">
              <AlertCircle aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
              {dns.error}
            </span>
            <button
              type="button"
              aria-label="关闭错误提示"
              onClick={dns.clearError}
              className="shrink-0 rounded p-1 hover:bg-[color-mix(in_srgb,var(--danger)_12%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--danger)]"
            >
              <X aria-hidden="true" size={16} />
            </button>
          </div>
        )}

        {notice === null ? null : (
          <div
            aria-live="polite"
            className="mb-5 flex items-start justify-between gap-4 border border-[var(--success)] bg-[color-mix(in_srgb,var(--success)_8%,transparent)] p-4 text-sm text-[var(--success)]"
          >
            <span className="flex items-start gap-3">
              <CheckCircle2 aria-hidden="true" size={18} className="mt-0.5 shrink-0" />
              {notice}
            </span>
            <button
              type="button"
              aria-label="关闭成功提示"
              onClick={() => { setNotice(null); }}
              className="shrink-0 rounded p-1 hover:bg-[color-mix(in_srgb,var(--success)_12%,transparent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--success)]"
            >
              <X aria-hidden="true" size={16} />
            </button>
          </div>
        )}

        <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_23rem]">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-5">
            <ConnectionPanel
              token={dns.token}
              zones={dns.zones}
              selectedZone={dns.selectedZone}
              isConnecting={dns.isConnecting}
              isRestoringToken={dns.isRestoringToken}
              hasStoredToken={dns.hasStoredToken}
              isTokenPersisted={dns.isTokenPersisted}
              isLoadingRecords={dns.isLoadingRecords}
              onConnect={dns.connect}
              onDisconnect={dns.disconnect}
              onClearSavedToken={dns.clearSavedToken}
              onSelectZone={dns.selectZone}
            />
            <RecordsPanel
              zoneName={dns.selectedZone?.name ?? null}
              records={dns.records}
              isLoading={dns.isLoadingRecords}
              isMutating={dns.isMutating}
              onRefresh={dns.refreshRecords}
              onCreate={() => {
                setEditingRecord(null);
                setIsRecordDialogOpen(true);
              }}
              onEdit={(record) => {
                setEditingRecord(record);
                setIsRecordDialogOpen(true);
              }}
              onDelete={setDeletingRecord}
            />
          </div>
          <aside>
            <TemplatesPanel
              templates={templates}
              customTemplateCount={customTemplates.templates.length}
              zoneName={dns.selectedZone?.name ?? null}
              recordCount={dns.records.length}
              isHydrated={customTemplates.isHydrated}
              onApply={setApplyingTemplate}
              onCreate={() => { openTemplateEditor(null); }}
              onSaveCurrentZone={saveCurrentZoneAsTemplate}
              onDuplicate={duplicateTemplate}
              onEdit={openTemplateEditor}
              onDelete={(template) => {
                customTemplates.deleteTemplate(template.id);
                setNotice(`已删除本地模板“${template.name}”。`);
              }}
            />
          </aside>
        </div>

        <section className="mt-5 grid gap-px border border-[var(--line)] bg-[var(--line)] md:grid-cols-3">
          <article className="bg-[var(--canvas)] p-5">
            <DatabaseBackup aria-hidden="true" size={19} className="text-[var(--orange)]" />
            <h2 className="mt-4 font-display text-lg text-[var(--ink)]">
              写入前快照
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">
              每次增删改都会先重新读取 Cloudflare，并下载带时间戳的 JSON。
            </p>
          </article>
          <article className="bg-[var(--canvas)] p-5">
            <LockKeyhole aria-hidden="true" size={19} className="text-[var(--orange)]" />
            <h2 className="mt-4 font-display text-lg text-[var(--ink)]">
              浏览器持久登录
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">
              API Token 仅写入当前站点的浏览器存储，不进入 Worker、数据库、日志或分析服务。
            </p>
          </article>
          <article className="bg-[var(--canvas)] p-5">
            <AlertCircle aria-hidden="true" size={19} className="text-[var(--orange)]" />
            <h2 className="mt-4 font-display text-lg text-[var(--ink)]">
              部署后加 Access
            </h2>
            <p className="mt-2 text-sm leading-6 text-[var(--ink-muted)]">
              生产环境必须使用 Cloudflare Access，仅允许指定账户成员访问。
            </p>
          </article>
        </section>
      </main>

      <footer className="border-t border-[var(--line)]">
        <div className="mx-auto flex max-w-[1500px] flex-wrap items-center justify-between gap-3 px-4 py-5 font-mono text-[0.66rem] uppercase tracking-[0.12em] text-[var(--ink-faint)] sm:px-6 lg:px-8">
          <span>DNS Relay / private operator console</span>
          <span>Token saved in this browser</span>
        </div>
      </footer>

      {isRecordDialogOpen ? (
        <RecordDialog
          isOpen
          zoneName={dns.selectedZone?.name ?? ""}
          record={editingRecord}
          isSaving={dns.isMutating}
          onClose={() => { setIsRecordDialogOpen(false); }}
          onSubmit={handleRecordSubmit}
        />
      ) : null}

      <Dialog
        isOpen={deletingRecord !== null}
        title="确认删除 DNS 记录"
        description="删除操作不可由本工具自动回滚。执行前会下载当前区域的 JSON 快照。"
        onClose={() => { setDeletingRecord(null); }}
        footer={
          <>
            <Button
              variant="ghost"
              onClick={() => { setDeletingRecord(null); }}
              disabled={dns.isMutating}
            >
              取消
            </Button>
            <Button
              variant="danger"
              onClick={() => void handleDeleteRecord()}
              disabled={dns.isMutating}
            >
              <Trash2 aria-hidden="true" size={16} />
              {dns.isMutating ? "正在删除" : "确认删除"}
            </Button>
          </>
        }
      >
        <div className="border border-[var(--line)] bg-[var(--canvas)] p-4">
          <p className="font-mono text-sm text-[var(--ink)]">
            {deletingRecord?.type} {deletingRecord?.name}
          </p>
          <p className="mt-2 break-all font-mono text-xs text-[var(--ink-muted)]">
            {deletingRecord?.content}
          </p>
        </div>
      </Dialog>

      {isTemplateEditorOpen ? (
        <TemplateEditorDialog
          isOpen
          template={editingTemplate}
          onClose={() => { setIsTemplateEditorOpen(false); }}
          onSave={(template) => {
            customTemplates.saveTemplate(template);
            setNotice(`本地模板“${template.name}”已保存。`);
          }}
        />
      ) : null}

      {applyingTemplate === null ? null : (
        <TemplateApplyDialog
          isOpen
          template={applyingTemplate}
          zoneName={dns.selectedZone?.name ?? ""}
          existingRecords={dns.records}
          isMutating={dns.isMutating}
          onClose={() => { setApplyingTemplate(null); }}
          onApply={dns.applyOperations}
        />
      )}
    </div>
  );
}
