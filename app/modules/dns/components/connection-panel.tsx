import { ExternalLink, KeyRound, LogOut, ShieldCheck } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import type { Zone } from "@worker/routes/cloudflare/types";

type ConnectionPanelProps = {
  token: string;
  zones: Zone[];
  selectedZone: Zone | null;
  isConnecting: boolean;
  isRestoringToken: boolean;
  hasStoredToken: boolean;
  isTokenPersisted: boolean;
  isLoadingRecords: boolean;
  onConnect: (token: string) => Promise<void>;
  onDisconnect: () => void;
  onClearSavedToken: () => void;
  onSelectZone: (zone: Zone) => Promise<void>;
};

export function ConnectionPanel({
  token,
  zones,
  selectedZone,
  isConnecting,
  isRestoringToken,
  hasStoredToken,
  isTokenPersisted,
  isLoadingRecords,
  onConnect,
  onDisconnect,
  onClearSavedToken,
  onSelectZone,
}: ConnectionPanelProps): React.ReactElement {
  const [tokenInput, setTokenInput] = useState("");

  if (token !== "") {
    return (
      <section className="panel-grid min-w-0 border border-[var(--line)] bg-[var(--panel)] p-5">
        <div className="flex items-start gap-3">
          <span className="status-led status-led-active mt-1" aria-hidden="true" />
          <div>
            <p className="font-mono text-xs uppercase tracking-[0.14em] text-[var(--success)]">
              Session connected
            </p>
            <p className="mt-1 text-sm text-[var(--ink-muted)]">
              {isTokenPersisted
                ? "令牌已保存在当前浏览器，下次打开将自动连接。"
                : "浏览器存储不可用，本次连接仅在当前页面有效。"}
            </p>
          </div>
        </div>

        <div className="mt-5 grid gap-4 md:grid-cols-[1fr_auto] md:items-end">
          <Field
            label="Active zone"
            htmlFor="zone-select"
            hint={
              selectedZone === null
                ? "该令牌没有可访问域名。"
                : `${selectedZone.accountName} · ${selectedZone.status}`
            }
          >
            <Select
              id="zone-select"
              value={selectedZone?.id ?? ""}
              disabled={isLoadingRecords || zones.length === 0}
              onChange={(event) => {
                const zone = zones.find(
                  (item) => item.id === event.currentTarget.value,
                );
                if (zone !== undefined) {
                  void onSelectZone(zone);
                }
              }}
            >
              {zones.map((zone) => (
                <option key={zone.id} value={zone.id}>
                  {zone.name}
                </option>
              ))}
            </Select>
          </Field>
          <Button variant="ghost" onClick={onDisconnect}>
            <LogOut aria-hidden="true" size={16} />
            断开并清除
          </Button>
        </div>
      </section>
    );
  }

  return (
    <section className="panel-grid min-w-0 border border-[var(--line)] bg-[var(--panel)] p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-[0.18em] text-[var(--orange)]">
            01 / Connect
          </p>
          <h2 className="mt-2 font-display text-2xl text-[var(--ink)]">
            建立 Cloudflare 会话
          </h2>
        </div>
        <div className="grid size-11 place-items-center border border-[var(--line-strong)] text-[var(--orange)]">
          <KeyRound aria-hidden="true" size={20} />
        </div>
      </div>

      <form
        className="mt-5 grid gap-4"
        onSubmit={(event) => {
          event.preventDefault();
          const nextToken = tokenInput.trim();
          if (nextToken !== "") {
            void onConnect(nextToken).catch(() => undefined);
          }
        }}
      >
        <Field
          label="Cloudflare API token"
          htmlFor="api-token"
          hint="连接成功后保存在当前浏览器。请使用最小权限 Token，并确保设备和浏览器账户可信。"
        >
          <Input
            id="api-token"
            type="password"
            name="cloudflare-token"
            autoComplete="off"
            spellCheck={false}
            value={tokenInput}
            onChange={(event) => { setTokenInput(event.currentTarget.value); }}
            placeholder="粘贴 Cloudflare API Token"
            disabled={isRestoringToken}
          />
        </Field>

        {hasStoredToken ? (
          <div className="border-l-2 border-[var(--orange)] pl-3 text-sm leading-6 text-[var(--ink-muted)]">
            {isRestoringToken
              ? "正在使用浏览器中保存的 Token 自动连接。"
              : "浏览器中仍保存着一个 Token。可重试连接，或立即清除。"}
            {isRestoringToken ? null : (
              <button
                type="button"
                onClick={onClearSavedToken}
                className="ml-2 underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--ink)]"
              >
                清除已保存 Token
              </button>
            )}
          </div>
        ) : null}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="https://dash.cloudflare.com/profile/api-tokens"
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 text-sm text-[var(--ink-muted)] underline decoration-[var(--line-strong)] underline-offset-4 hover:text-[var(--ink)]"
          >
            创建最小权限令牌
            <ExternalLink aria-hidden="true" size={14} />
          </a>
          <Button
            type="submit"
            disabled={
              isConnecting || isRestoringToken || tokenInput.trim() === ""
            }
          >
            <ShieldCheck aria-hidden="true" size={17} />
            {isConnecting || isRestoringToken
              ? "连接中"
              : "连接并保存 Token"}
          </Button>
        </div>
      </form>
    </section>
  );
}
