import { useCallback, useEffect, useRef, useState } from "react";

import {
  createDnsRecord,
  deleteDnsRecord,
  fetchRecords,
  fetchZones,
  updateDnsRecord,
} from "@/lib/api";
import {
  clearStoredCloudflareToken,
  readStoredCloudflareToken,
  storeCloudflareToken,
} from "@/lib/cloudflare-token-storage";
import { createZoneSnapshot, downloadZoneSnapshot } from "@/lib/snapshot";
import type { TemplateOperation } from "@/modules/templates/types";
import type {
  DnsRecord,
  DnsRecordInput,
  Zone,
} from "@worker/routes/cloudflare/types";

export type MutationResult = {
  succeeded: number;
  failed: number;
  errors: string[];
};

export function useCloudflareDns(): {
  token: string;
  zones: Zone[];
  selectedZone: Zone | null;
  records: DnsRecord[];
  isConnecting: boolean;
  isRestoringToken: boolean;
  hasStoredToken: boolean;
  isTokenPersisted: boolean;
  isLoadingRecords: boolean;
  isMutating: boolean;
  error: string | null;
  connect: (token: string) => Promise<void>;
  disconnect: () => void;
  clearSavedToken: () => void;
  selectZone: (zone: Zone) => Promise<void>;
  refreshRecords: () => Promise<void>;
  createRecord: (input: DnsRecordInput) => Promise<void>;
  updateRecord: (recordId: string, input: DnsRecordInput) => Promise<void>;
  deleteRecord: (recordId: string) => Promise<void>;
  applyOperations: (operations: TemplateOperation[]) => Promise<MutationResult>;
  clearError: () => void;
} {
  const [token, setToken] = useState("");
  const [zones, setZones] = useState<Zone[]>([]);
  const [selectedZone, setSelectedZone] = useState<Zone | null>(null);
  const [records, setRecords] = useState<DnsRecord[]>([]);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isRestoringToken, setIsRestoringToken] = useState(false);
  const [hasStoredToken, setHasStoredToken] = useState(false);
  const [isTokenPersisted, setIsTokenPersisted] = useState(false);
  const [isLoadingRecords, setIsLoadingRecords] = useState(false);
  const [isMutating, setIsMutating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const restoreAttemptedRef = useRef(false);

  const loadRecords = useCallback(
    async (activeToken: string, zone: Zone): Promise<DnsRecord[]> => {
      setIsLoadingRecords(true);
      try {
        const response = await fetchRecords(activeToken, zone.id);
        setRecords(response.records);
        return response.records;
      } finally {
        setIsLoadingRecords(false);
      }
    },
    [],
  );

  const connectToken = useCallback(
    async (nextToken: string, shouldPersist: boolean): Promise<void> => {
      setIsConnecting(true);
      setError(null);
      try {
        const response = await fetchZones(nextToken);
        setToken(nextToken);
        setZones(response.zones);
        const firstZone = response.zones.at(0) ?? null;
        setSelectedZone(firstZone);
        if (firstZone !== null) {
          await loadRecords(nextToken, firstZone);
        } else {
          setRecords([]);
        }
        const persisted =
          shouldPersist ? storeCloudflareToken(nextToken) : true;
        setHasStoredToken(persisted);
        setIsTokenPersisted(persisted);
      } catch (connectError) {
        setToken("");
        setZones([]);
        setSelectedZone(null);
        setRecords([]);
        setError(
          connectError instanceof Error
            ? connectError.message
            : "Cloudflare 连接失败。",
        );
        throw connectError;
      } finally {
        setIsConnecting(false);
      }
    },
    [loadRecords],
  );

  const connect = useCallback(
    async (nextToken: string): Promise<void> => {
      await connectToken(nextToken, true);
    },
    [connectToken],
  );

  useEffect(() => {
    let isActive = true;
    queueMicrotask(() => {
      if (!isActive || restoreAttemptedRef.current) {
        return;
      }
      restoreAttemptedRef.current = true;

      const storedToken = readStoredCloudflareToken();
      if (storedToken === "") {
        return;
      }

      setHasStoredToken(true);
      setIsRestoringToken(true);
      void connectToken(storedToken, false)
        .catch(() => undefined)
        .finally(() => {
          if (isActive) {
            setIsRestoringToken(false);
          }
        });
    });

    return (): void => {
      isActive = false;
    };
  }, [connectToken]);

  const disconnect = useCallback((): void => {
    clearStoredCloudflareToken();
    setToken("");
    setZones([]);
    setSelectedZone(null);
    setRecords([]);
    setHasStoredToken(false);
    setIsTokenPersisted(false);
    setError(null);
  }, []);

  const clearSavedToken = useCallback((): void => {
    clearStoredCloudflareToken();
    setHasStoredToken(false);
    setIsTokenPersisted(false);
    setError(null);
  }, []);

  const selectZone = useCallback(
    async (zone: Zone): Promise<void> => {
      setSelectedZone(zone);
      setError(null);
      try {
        await loadRecords(token, zone);
      } catch (loadError) {
        setError(
          loadError instanceof Error ? loadError.message : "DNS 记录加载失败。",
        );
      }
    },
    [loadRecords, token],
  );

  const refreshRecords = useCallback(async (): Promise<void> => {
    if (selectedZone === null || token === "") {
      return;
    }
    setError(null);
    try {
      await loadRecords(token, selectedZone);
    } catch (loadError) {
      setError(
        loadError instanceof Error ? loadError.message : "DNS 记录刷新失败。",
      );
    }
  }, [loadRecords, selectedZone, token]);

  const createSnapshotBeforeMutation =
    useCallback(async (): Promise<DnsRecord[]> => {
      if (selectedZone === null || token === "") {
        throw new Error("请先连接 Cloudflare 并选择域名。");
      }
      const freshRecords = (await fetchRecords(token, selectedZone.id)).records;
      downloadZoneSnapshot(createZoneSnapshot(selectedZone, freshRecords));
      return freshRecords;
    }, [selectedZone, token]);

  const runMutation = useCallback(
    async (action: () => Promise<unknown>): Promise<void> => {
      setIsMutating(true);
      setError(null);
      try {
        await createSnapshotBeforeMutation();
        await action();
        if (selectedZone !== null) {
          await loadRecords(token, selectedZone);
        }
      } catch (mutationError) {
        const message =
          mutationError instanceof Error
            ? mutationError.message
            : "DNS 变更失败。";
        setError(message);
        throw mutationError;
      } finally {
        setIsMutating(false);
      }
    },
    [createSnapshotBeforeMutation, loadRecords, selectedZone, token],
  );

  const createRecord = useCallback(
    async (input: DnsRecordInput): Promise<void> => {
      if (selectedZone === null) {
        throw new Error("请先选择域名。");
      }
      await runMutation(() => createDnsRecord(token, selectedZone.id, input));
    },
    [runMutation, selectedZone, token],
  );

  const updateRecord = useCallback(
    async (recordId: string, input: DnsRecordInput): Promise<void> => {
      if (selectedZone === null) {
        throw new Error("请先选择域名。");
      }
      await runMutation(() =>
        updateDnsRecord(token, selectedZone.id, recordId, input),
      );
    },
    [runMutation, selectedZone, token],
  );

  const deleteRecord = useCallback(
    async (recordId: string): Promise<void> => {
      if (selectedZone === null) {
        throw new Error("请先选择域名。");
      }
      await runMutation(() =>
        deleteDnsRecord(token, selectedZone.id, recordId),
      );
    },
    [runMutation, selectedZone, token],
  );

  const applyOperations = useCallback(
    async (operations: TemplateOperation[]): Promise<MutationResult> => {
      if (selectedZone === null) {
        throw new Error("请先选择域名。");
      }

      setIsMutating(true);
      setError(null);
      try {
        await createSnapshotBeforeMutation();
        const results = await Promise.allSettled(
          operations.map((operation) => {
            if (operation.kind === "create") {
              return createDnsRecord(token, selectedZone.id, operation.input);
            }
            return updateDnsRecord(
              token,
              selectedZone.id,
              operation.recordId,
              operation.input,
            );
          }),
        );
        const errors = results
          .filter(
            (result): result is PromiseRejectedResult =>
              result.status === "rejected",
          )
          .map((result) =>
            result.reason instanceof Error
              ? result.reason.message
              : "未知变更错误",
          );
        await loadRecords(token, selectedZone);
        return {
          succeeded: results.length - errors.length,
          failed: errors.length,
          errors,
        };
      } catch (mutationError) {
        const message =
          mutationError instanceof Error
            ? mutationError.message
            : "模板应用失败。";
        setError(message);
        throw mutationError;
      } finally {
        setIsMutating(false);
      }
    },
    [createSnapshotBeforeMutation, loadRecords, selectedZone, token],
  );

  const clearError = useCallback((): void => {
    setError(null);
  }, []);

  return {
    token,
    zones,
    selectedZone,
    records,
    isConnecting,
    isRestoringToken,
    hasStoredToken,
    isTokenPersisted,
    isLoadingRecords,
    isMutating,
    error,
    connect,
    disconnect,
    clearSavedToken,
    selectZone,
    refreshRecords,
    createRecord,
    updateRecord,
    deleteRecord,
    applyOperations,
    clearError,
  };
}
