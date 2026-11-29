// The tenant API base URL for the current browser tab

let currentTenantApiBaseUrl = "";

export function setRuntimeTenantApiBaseUrl(value: string | null | undefined): void {
  currentTenantApiBaseUrl = (value ?? "").trim().replace(/\/+$/, "");
}

export function getRuntimeTenantApiBaseUrl(): string {
  return currentTenantApiBaseUrl;
}
