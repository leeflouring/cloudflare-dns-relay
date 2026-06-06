import { useCallback } from "react";

import { useLocalStorage } from "@/hooks/use-local-storage";
import type { DnsTemplate } from "@/modules/templates/types";

const STORAGE_KEY = "cloudflare-dns-console.custom-templates.v1";

export function useCustomTemplates(): {
  templates: DnsTemplate[];
  isHydrated: boolean;
  saveTemplate: (template: DnsTemplate) => void;
  deleteTemplate: (templateId: string) => void;
} {
  const [templates, setTemplates, isHydrated] = useLocalStorage<DnsTemplate[]>(
    STORAGE_KEY,
    [],
  );

  const saveTemplate = useCallback(
    (template: DnsTemplate): void => {
      setTemplates((current) => {
        const existingIndex = current.findIndex(
          (item) => item.id === template.id,
        );
        if (existingIndex === -1) {
          return [...current, template];
        }
        return current.map((item) =>
          item.id === template.id ? template : item,
        );
      });
    },
    [setTemplates],
  );

  const deleteTemplate = useCallback(
    (templateId: string): void => {
      setTemplates((current) =>
        current.filter((template) => template.id !== templateId),
      );
    },
    [setTemplates],
  );

  return {
    templates,
    isHydrated,
    saveTemplate,
    deleteTemplate,
  };
}
