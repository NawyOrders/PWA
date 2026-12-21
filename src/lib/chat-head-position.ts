// Pure placement rules for the floating chat head. No DOM access lives here,
// so snapping, clamping and stored-state parsing can be unit tested.

export const CHAT_HEAD_STORAGE_KEY = "nawy.servo.position";

export type ChatHeadEdge = "start" | "end";

export type ChatHeadPosition = {
  edge: ChatHeadEdge;
  y: number;
};

export type ChatHeadViewport = {
  width: number;
  height: number;
  /** env(safe-area-inset-top) */
  safeTop: number;
  /** env(safe-area-inset-bottom) */
  safeBottom: number;
  /** The bottom navigation and the cart button, in px */
  bottomInset: number;
};

export const DEFAULT_CHAT_HEAD_EDGE: ChatHeadEdge = "end";
export const DEFAULT_CHAT_HEAD_Y_RATIO = 0.7;

function isEdge(value: unknown): value is ChatHeadEdge {
  return value === "start" || value === "end";
}

export function defaultChatHeadPosition(viewportHeight: number): ChatHeadPosition {
  return {
    edge: DEFAULT_CHAT_HEAD_EDGE,
    y: Math.round(Math.max(0, viewportHeight) * DEFAULT_CHAT_HEAD_Y_RATIO),
  };
}

/** The nearest horizontal edge. In RTL the "start" edge is the right one. */
export function snapToEdge(x: number, viewportWidth: number, rtl = true): ChatHeadEdge {
  const nearRight = x >= viewportWidth / 2;
  return nearRight === rtl ? "start" : "end";
}

/** Keeps the head between the safe-area top and the bottom navigation/cart. */
export function clampPosition(
  state: ChatHeadPosition,
  viewport: ChatHeadViewport,
  size: number,
): ChatHeadPosition {
  const min = Math.max(0, viewport.safeTop);
  const max = viewport.height - size - viewport.safeBottom - viewport.bottomInset;
  const y = Number.isFinite(state.y) ? state.y : min;
  return {
    edge: isEdge(state.edge) ? state.edge : DEFAULT_CHAT_HEAD_EDGE,
    y: max <= min ? min : Math.min(Math.max(y, min), max),
  };
}

/**
 * Reads the persisted placement. Anything malformed falls back to the default,
 * and an out-of-range vertical position is clamped instead of trusted.
 */
export function readStoredPosition(
  raw: string | null | undefined,
  viewportHeight: number,
): ChatHeadPosition {
  const fallback = defaultChatHeadPosition(viewportHeight);
  if (!raw) return fallback;

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return fallback;
  }

  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return fallback;
  const record = parsed as Record<string, unknown>;
  if (!isEdge(record.edge) || typeof record.y !== "number" || !Number.isFinite(record.y)) {
    return fallback;
  }

  return {
    edge: record.edge,
    y: Math.min(Math.max(record.y, 0), Math.max(0, viewportHeight)),
  };
}

/**
 * Height of the mobile chat sheet: nearly the full visual viewport, with a
 * small gap at the top, and never so tall that the composer leaves the screen.
 */
export function chatSheetHeight(viewportHeight: number, gap = 12, cap = 620): number {
  const height = Number.isFinite(viewportHeight) ? Math.max(0, viewportHeight) : 0;
  return Math.max(0, Math.min(height - gap * 2, cap));
}

/** Where the sheet starts, measured from the top of the visual viewport. */
export function chatSheetTop(viewportHeight: number, gap = 12, cap = 620): number {
  return Math.max(0, viewportHeight - chatSheetHeight(viewportHeight, gap, cap) - gap);
}
