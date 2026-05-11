export const runtime = "nodejs";

import { redirect } from "next/navigation";
import { getCookie, SESSION_COOKIE } from "../../lib/cookies";
import { unseal } from "../../lib/sealed-cookie";
import { queryCustomerApi } from "../../lib/customer-api";
import WalletClient from "./wallet-client";

type Session = {
  accessToken: string;
  accessTokenExpiresAt: number;
};

export default async function WalletPage() {
  const sessionCookie = await getCookie(SESSION_COOKIE);
  const session = sessionCookie ? await unseal<Session>(sessionCookie) : null;

  if (!session || Date.now() > session.accessTokenExpiresAt) {
    redirect("/api/auth/shopify/start");
  }

  // Block ineligible customers (no orders) from reaching the wallet step.
  let hasOrders = false;
  try {
    const shopDomain = process.env.SHOP_DOMAIN!;
    const data = await queryCustomerApi<{
      customer: { orders: { nodes: Array<{ id: string }> } | null } | null;
    }>(
      shopDomain,
      session.accessToken,
      `query CheckOrders { customer { orders(first: 1) { nodes { id } } } }`
    );
    hasOrders = (data?.customer?.orders?.nodes?.length ?? 0) > 0;
  } catch (e) {
    console.error("Failed to verify customer eligibility on /wallet:", e);
  }
  if (!hasOrders) redirect("/");

  return <WalletClient />;
}