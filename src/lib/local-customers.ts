// The customer table behind the two local transports

import { normalizeEgyptianPhone } from "@/lib/api";
import { readStorage, storageKeys, writeStorage } from "@/lib/storage";

export type LocalCustomer = {
  // Stable across reloads so the account screens keep one identity per phone
  id: string;
  fullName: string;
};

// The same ceiling customerName() in src/lib/api.ts applies to the API's name
const NAME_LIMIT = 200;

// One number, one row, however it was typed: 01012345678
function digitsOf(phone: string): string {
  return normalizeEgyptianPhone(phone).replace(/\D/g, "");
}

// Storage is untrusted input: anything that is not a row is dropped, not thrown
function readTable(): Record<string, LocalCustomer> {
  const raw = readStorage<unknown>(storageKeys.localCustomers, null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const table: Record<string, LocalCustomer> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) || !value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    if (typeof row.id !== "string" || !row.id || typeof row.fullName !== "string" || !row.fullName.trim()) continue;
    table[key] = { id: row.id, fullName: row.fullName };
  }
  return table;
}

// The remembered customer for a phone, or null when this phone never registered
export function localCustomer(phone: string): LocalCustomer | null {
  const digits = digitsOf(phone);
  if (!digits) return null;
  return readTable()[digits] ?? null;
}

// Writes the row for a phone
export function rememberLocalCustomer(phone: string, fullName: string, id?: string): LocalCustomer | null {
  const digits = digitsOf(phone);
  const name = fullName.trim().slice(0, NAME_LIMIT);
  if (!digits || !name) return null;
  const table = readTable();
  const row: LocalCustomer = { id: id ?? table[digits]?.id ?? `local-${digits}`, fullName: name };
  table[digits] = row;
  writeStorage(storageKeys.localCustomers, table);
  return row;
}

/** Lets the simulator's reset put the device back to a first-run state. */
export function clearLocalCustomers(): void {
  try {
    window.localStorage.removeItem(storageKeys.localCustomers);
  } catch {
    // Blocked storage is already behaving as if the table were empty.
  }
}