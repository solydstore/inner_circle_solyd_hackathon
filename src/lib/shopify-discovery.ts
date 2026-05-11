type OpenIdConfig = {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  issuer: string;
};

export async function getOpenIdConfig(shopDomain: string): Promise<OpenIdConfig> {
  const res = await fetch(`https://${shopDomain}/.well-known/openid-configuration`, { cache: "no-store" });
  if (!res.ok) throw new Error(`OpenID discovery failed: ${res.status}`);
  return res.json();
}

export async function getCustomerApiConfig(shopDomain: string): Promise<{ graphql_api: string }> {
  const res = await fetch(`https://${shopDomain}/.well-known/customer-account-api`, { cache: "no-store" });
  if (!res.ok) throw new Error(`Customer API discovery failed: ${res.status}`);
  return res.json();
}