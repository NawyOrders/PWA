import { headers } from "next/headers";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { AppProvider } from "@/components/providers";
import { fetchTenantBranding, type TenantBrandingResult } from "@/lib/tenant-branding";
import { isTenantRootHost, tenantApiBaseUrl, tenantSlugFromHost } from "@/lib/tenant";

// Server half of the storefront's tenant bootstrap
export async function TenantProvider({ children }: { children: React.ReactNode }) {
  // Opt into a per-request render before the branding fetch
  await connection();
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const slug = requestHeaders.get("x-tenant-slug") ?? tenantSlugFromHost(host);

  // A host under the storefront domain must resolve to a tenant
  if (!slug && isTenantRootHost(host)) notFound();

  // The single-tenant env name is a local-development fallback only
  const fallbackApiBaseUrl = (process.env.TENANT_API_BASE_URL ?? "").trim();
  const apiBaseUrl = slug ? tenantApiBaseUrl(slug) : fallbackApiBaseUrl || null;

  // Middleware already fetched branding for a document request so it could // answer 404
  const encodedBranding = requestHeaders.get("x-tenant-branding");
  let branding: TenantBrandingResult | null = null;
  if (encodedBranding) {
    try {
      branding = {
        status: "ok" as const,
        branding: JSON.parse(decodeURIComponent(encodedBranding)),
        etag: requestHeaders.get("x-tenant-branding-etag"),
      };
    } catch {
      branding = null;
    }
  }
  if (!branding && apiBaseUrl) branding = await fetchTenantBranding(apiBaseUrl);

  if (branding?.status === "not-found") notFound();

  return (
    <AppProvider
      initialBranding={branding?.status === "ok" ? branding.branding : null}
      initialBrandingEtag={branding?.status === "ok" ? branding.etag : null}
      tenantApiBaseUrl={apiBaseUrl ?? ""}
    >
      {children}
    </AppProvider>
  );
}
