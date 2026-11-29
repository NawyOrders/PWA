// The account data behind the two local transports

import { normalizeEgyptianPhone } from "@/lib/api";
import type { Order } from "@/lib/data";
import { readStorage, storageKeys, writeStorage } from "@/lib/storage";

// What the provider writes: state it already holds, validated, in memory
export type LocalAccount = {
  points: number;
  favorites: string[];
  orders: Order[];
};

// What a slot reads back as
export type StoredLocalAccount = {
  points: number;
  favorites: unknown[];
  orders: unknown[];
};

// One number, one slot, however it was typed: 01012345678
function digitsOf(phone: string): string {
  return normalizeEgyptianPhone(phone).replace(/\D/g, "");
}

// Storage is untrusted input: anything that is not a slot is dropped, not thrown
function readTable(): Record<string, StoredLocalAccount> {
  const raw = readStorage<unknown>(storageKeys.localAccounts, null);
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const table: Record<string, StoredLocalAccount> = {};
  for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
    if (!/^\d+$/.test(key) || !value || typeof value !== "object") continue;
    const row = value as Record<string, unknown>;
    if (!Array.isArray(row.favorites) || !Array.isArray(row.orders)) continue;
    // A tampered balance is repaired to nothing rather than believed
    const points =
      typeof row.points === "number" && Number.isSafeInteger(row.points) && row.points >= 0
        ? row.points
        : 0;
    table[key] = { points, favorites: row.favorites, orders: row.orders };
  }
  return table;
}

// The saved account for a phone, or null when this phone has never saved one
export function localAccount(phone: string): StoredLocalAccount | null {
  const digits = digitsOf(phone);
  if (!digits) return null;
  return readTable()[digits] ?? null;
}

// Writes the slot for a phone, replacing whatever that phone had before
export function rememberLocalAccount(phone: string, account: LocalAccount): void {
  const digits = digitsOf(phone);
  if (!digits) return;
  const table = readTable();
  table[digits] = {
    points: Number.isSafeInteger(account.points) && account.points >= 0 ? account.points : 0,
    favorites: account.favorites,
    orders: account.orders,
  };
  writeStorage(storageKeys.localAccounts, table);
}

/** Lets the simulator's reset put the device back to a first-run state. */
export function clearLocalAccounts(): void {
  try {
    window.localStorage.removeItem(storageKeys.localAccounts);
  } catch {
    // Blocked storage is already behaving as if the table were empty.
  }
}