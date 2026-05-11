export const runtime = "nodejs";

import { redirect } from "next/navigation";
import { getCookie, SESSION_COOKIE } from "../../lib/cookies";
import { unseal } from "../../lib/sealed-cookie";
import { queryCustomerApi } from "../../lib/customer-api";
import VipDashboard from "./vip-dashboard";

type Session = {
  accessToken: string;
  accessTokenExpiresAt: number;
};

export default async function VipPage() {
  const shopDomain = process.env.SHOP_DOMAIN!;
  const sessionCookie = await getCookie(SESSION_COOKIE);
  const session = sessionCookie ? await unseal<Session>(sessionCookie) : null;

  if (!session || Date.now() > session.accessTokenExpiresAt) {
    redirect("/");
  }

  const data = await queryCustomerApi<{
    customer: {
      id: string;
      displayName: string | null;
      firstName: string | null;
      lastName: string | null;
      imageUrl: string | null;

      emailAddress: { emailAddress: string } | null;
      phoneNumber: { phoneNumber: string } | null;

      defaultAddress: {
        city: string | null;
        zoneCode: string | null;
        territoryCode: string | null;
      } | null;

      wallet: { value: string | null } | null;

      orders: {
        nodes: Array<{
          id: string;
          name: string;
          processedAt: string;
          totalPrice: { amount: string; currencyCode: string } | null;

          financialStatus: string | null;
          fulfillments: {
            nodes: Array<{ status: string }>;
          } | null;

          mintData: { value: string | null } | null;

          lineItems: {
            nodes: Array<{
              id: string;
              name: string;
              quantity: number;
              sku: string | null;
              variantTitle: string | null;
              image: { url: string; altText: string | null } | null;
              totalPrice: { amount: string; currencyCode: string } | null;
            }>;
          } | null;
        }>;
      } | null;
    } | null;
  }>(
    shopDomain,
    session.accessToken,
    `
      query VipPage {
        customer {
          id
          displayName
          firstName
          lastName
          imageUrl

          emailAddress { emailAddress }
          phoneNumber { phoneNumber }
          defaultAddress { city zoneCode territoryCode }

          wallet: metafield(namespace: "custom", key: "wallet_address") {
            value
          }

          orders(first: 50, reverse: true) {
            nodes {
              id
              name
              processedAt
              totalPrice { amount currencyCode }

              financialStatus
              fulfillments(first: 10) {
                nodes { status }
              }

              mintData: metafield(namespace: "sbt", key: "mint_data") {
                value
              }

              lineItems(first: 50) {
                nodes {
                  id
                  name
                  quantity
                  sku
                  variantTitle
                  image { url altText }
                  totalPrice { amount currencyCode }
                }
              }
            }
          }
        }
      }
    `
  );

  if (!data?.customer) {
    redirect("/");
  }

  // Only customers who have placed at least one order may access the Inner Circle.
  if ((data.customer.orders?.nodes?.length ?? 0) === 0) {
    redirect("/");
  }

  return <VipDashboard customer={data.customer} />;
}