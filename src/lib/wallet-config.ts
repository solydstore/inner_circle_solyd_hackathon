export const WALLET_CONFIG = {
  appName: "SOLYD",

  routes: {
    wallet: "/wallet",
    vip: "/inner",
  },

  sources: {
    cdp: "cdp",
    external: "external",
  } as const,

  sessionKeys: {
    returnUrl: "wallet_return_url",
    customerId: "wallet_customer_id",
    walletSource: "wallet_source",
  },
} as const;

export type WalletSource = (typeof WALLET_CONFIG.sources)[keyof typeof WALLET_CONFIG.sources];

export function storeWalletSession(customerId: string | null, source: WalletSource) {
  if (typeof window === "undefined") return;

  if (customerId) {
    sessionStorage.setItem(WALLET_CONFIG.sessionKeys.customerId, customerId);
  }
  sessionStorage.setItem(WALLET_CONFIG.sessionKeys.walletSource, source);
}

export function getWalletSession() {
  if (typeof window === "undefined") return { customerId: null, source: null };

  const customerId = sessionStorage.getItem(WALLET_CONFIG.sessionKeys.customerId);
  const source = sessionStorage.getItem(WALLET_CONFIG.sessionKeys.walletSource) as WalletSource | null;

  return { customerId, source };
}

export function clearWalletSession() {
  if (typeof window === "undefined") return;

  sessionStorage.removeItem(WALLET_CONFIG.sessionKeys.customerId);
  sessionStorage.removeItem(WALLET_CONFIG.sessionKeys.walletSource);
}