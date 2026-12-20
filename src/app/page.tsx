import type { Metadata } from "next";
import { headers } from "next/headers";
import { HomeView, type HomeSeed } from "@/components/home-view";
import { tenantApiBaseUrl, tenantSlugFromHost } from "@/lib/tenant";
import type { MenuCategory, MenuItemDto, PagedMenuItems } from "@/lib/tenant-menu";

export const metadata: Metadata = {
  title: "الرئيسية",
};

// Fetch one public menu endpoint on the server; any failure falls back to the client fetch
async function load<T>(base: string, path: string): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const response = await fetch(`${base}${path}`, {
      headers: { Accept: "application/json" },
      signal: controller.signal,
      next: { revalidate: 60 },
    });
    if (!response.ok) return null;
    const body = (await response.json()) as { isSuccess?: boolean; data?: T | null };
    return body?.isSuccess && body.data != null ? body.data : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

async function homeSeed(): Promise<HomeSeed | null> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("host");
  const slug = requestHeaders.get("x-tenant-slug") ?? tenantSlugFromHost(host);
  const fallback = (process.env.TENANT_API_BASE_URL ?? "").trim();
  const base = ((slug ? tenantApiBaseUrl(slug) : fallback) ?? "").replace(/\/+$/, "");
  if (!base) return null;
  const [categories, items, mostSold] = await Promise.all([
    load<MenuCategory[]>(base, "/api/v1/menu/categories"),
    load<PagedMenuItems>(base, "/api/v1/menu/items?pageNumber=1&pageSize=20"),
    load<MenuItemDto[]>(base, "/api/v1/menu/most-sold?limit=10"),
  ]);
  return {
    categories: categories ? { key: "categories", data: categories } : null,
    // Same key the client computes for the default (no category, no branch) listing
    items: items ? { key: JSON.stringify({}), data: items } : null,
    mostSold: mostSold ? { key: "most-sold::10", data: mostSold } : null,
  };
}

export default async function HomePage() {
  return <HomeView seed={await homeSeed()} />;
}
