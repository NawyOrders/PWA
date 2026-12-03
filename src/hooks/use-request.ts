"use client";

import { useEffect, useRef, useState } from "react";

export type RequestState<T> = { data: T; loading: boolean; error: boolean };
export type RequestSeed<T> = { key: string; data: T };
export function useRequest<T>(enabled: boolean, key: string, load: () => Promise<T>, initial: T, seed?: RequestSeed<T> | null): RequestState<T> {
  // Server-fetched data for the first render; it replaces the first client fetch when the key matches
  const seeded = Boolean(seed) && seed!.key === key;
  const skipFirst = useRef(seeded);
  const [state, setState] = useState<RequestState<T>>(seeded ? { data: seed!.data, loading: false, error: false } : { data: initial, loading: enabled, error: false });
  useEffect(() => {
    if (skipFirst.current) { skipFirst.current = false; return; }
    if (!enabled) { setState({ data: initial, loading: false, error: false }); return; }
    let cancelled = false;
    setState((current) => ({ ...current, loading: true, error: false }));
    load().then((data) => !cancelled && setState({ data, loading: false, error: false })).catch(() => !cancelled && setState({ data: initial, loading: false, error: true }));
    return () => { cancelled = true; };
  // `key` intentionally represents all request inputs; callers supply stable loaders.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, key]);
  return state;
}

