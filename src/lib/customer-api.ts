import { getCustomerApiConfig } from "./shopify-discovery";

export async function queryCustomerApi<T>(
  shopDomain: string,
  accessToken: string,
  query: string,
  variables: any = {}
) {
  const { graphql_api } = await getCustomerApiConfig(shopDomain);
  
  const res = await fetch(graphql_api, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      // 🔴 IMPORTANT: DO NOT use Bearer
      Authorization: accessToken,
    },
    body: JSON.stringify({ query, variables }),
    cache: "no-store",
  });

  if (!res.ok) {
    const text = await res.text();
    console.error("❌ Customer API ERROR:", res.status, text);
    throw new Error(`Customer API error: ${res.status}`);
  }

  const json = await res.json();

  if (json.errors) {
    console.error("❌ GraphQL errors:", JSON.stringify(json.errors));
    throw new Error(JSON.stringify(json.errors));
  }

  return json.data as T;
}