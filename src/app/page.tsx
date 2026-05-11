export const runtime = "nodejs";

import { getCookie, SESSION_COOKIE } from "../lib/cookies";
import { unseal } from "../lib/sealed-cookie";
import { redirect } from "next/navigation";
import { queryCustomerApi } from "../lib/customer-api";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import OnboardingFlow from "@/components/Onboardingflow";

type Session = {
  accessToken: string;
  accessTokenExpiresAt: number;
};

type Props = {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
};

export default async function Home({ searchParams }: Props) {
  const params = await searchParams;
  const walletJustSaved = params.wallet_saved === "1";

  const sessionCookie = await getCookie(SESSION_COOKIE);
  const session = sessionCookie ? await unseal<Session>(sessionCookie) : null;
  const hasValidSession = session && Date.now() < session.accessTokenExpiresAt;

  // No session → step 1 (Shopify connect)
  if (!hasValidSession) {
    return (
      <div style={{ minHeight: "100dvh", background: "#fff" }}>
        <Header />
        <OnboardingFlow initialStep={1} />
        <Footer />
      </div>
    );
  }

  // Has session → check if wallet is connected and that customer has at least one order
  let hasWallet = false;
  let hasOrders = false;
  let customerId: string | null = null;

  try {
    const shopDomain = process.env.SHOP_DOMAIN!;
    const data = await queryCustomerApi<{
      customer: {
        id: string;
        wallet: { value: string | null } | null;
        orders: { nodes: Array<{ id: string }> } | null;
      } | null;
    }>(
      shopDomain,
      session.accessToken,
      `
        query CheckEligibility {
          customer {
            id
            wallet: metafield(namespace: "custom", key: "wallet_address") {
              value
            }
            orders(first: 1) {
              nodes { id }
            }
          }
        }
      `
    );

    customerId = data?.customer?.id ?? null;
    hasWallet = !!data?.customer?.wallet?.value;
    hasOrders = (data?.customer?.orders?.nodes?.length ?? 0) > 0;
  } catch (e) {
    console.error("Failed to check customer eligibility:", e);
  }

  // Has session but no orders → not eligible
  if (!hasOrders) {
    return (
      <div style={{ minHeight: "100dvh", background: "#fff" }}>
        <Header />
        <OnboardingFlow ineligible />
        <Footer />
      </div>
    );
  }

  // Has session + has wallet + wallet was just saved → show step 3
  if (hasWallet && walletJustSaved) {
    return (
      <div style={{ minHeight: "100dvh", background: "#fff" }}>
        <Header />
        <OnboardingFlow initialStep={3} customerId={customerId} />
        <Footer />
      </div>
    );
  }

  // Has session + has wallet → all done, go to VIP
  if (hasWallet) {
    redirect("/inner#dashboard");
  }

  // Has session but no wallet → step 2 (wallet connect)
  return (
    <div style={{ minHeight: "100dvh", background: "#fff" }}>
      <Header />
      <OnboardingFlow initialStep={2} customerId={customerId} />
      <Footer />

    </div>
  );

  
}