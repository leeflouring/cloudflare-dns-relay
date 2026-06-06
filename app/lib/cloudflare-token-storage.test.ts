import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  clearStoredCloudflareToken,
  CLOUDFLARE_TOKEN_STORAGE_KEY,
  readStoredCloudflareToken,
  storeCloudflareToken,
} from "@/lib/cloudflare-token-storage";

beforeEach(() => {
  window.localStorage.clear();
  vi.restoreAllMocks();
});

describe("Cloudflare token storage", () => {
  it("stores and reads a normalized token", () => {
    expect(storeCloudflareToken("  test-token  ")).toBe(true);
    expect(readStoredCloudflareToken()).toBe("test-token");
    expect(window.localStorage.getItem(CLOUDFLARE_TOKEN_STORAGE_KEY)).toBe(
      "test-token",
    );
  });

  it("rejects empty tokens", () => {
    expect(storeCloudflareToken("   ")).toBe(false);
    expect(readStoredCloudflareToken()).toBe("");
  });

  it("clears the persisted token", () => {
    window.localStorage.setItem(
      CLOUDFLARE_TOKEN_STORAGE_KEY,
      "test-token",
    );

    expect(clearStoredCloudflareToken()).toBe(true);
    expect(readStoredCloudflareToken()).toBe("");
  });

  it("degrades safely when storage operations fail", () => {
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("storage blocked");
    });

    expect(readStoredCloudflareToken()).toBe("");
    expect(storeCloudflareToken("test-token")).toBe(false);
    expect(clearStoredCloudflareToken()).toBe(false);
  });
});
