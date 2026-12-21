import { describe, expect, it } from "vitest";
import {
  chatSheetHeight,
  chatSheetTop,
  clampPosition,
  defaultChatHeadPosition,
  readStoredPosition,
  snapToEdge,
  type ChatHeadViewport,
} from "@/lib/chat-head-position";

const viewport: ChatHeadViewport = {
  width: 400,
  height: 800,
  safeTop: 20,
  safeBottom: 24,
  bottomInset: 88,
};

const SIZE = 56;

describe("snapToEdge", () => {
  it("snaps a head on the left to the end edge in RTL", () => {
    expect(snapToEdge(0, 400)).toBe("end");
  });

  it("snaps a head on the right to the start edge in RTL", () => {
    expect(snapToEdge(400, 400)).toBe("start");
  });

  it("snaps a middle head to the nearest edge", () => {
    expect(snapToEdge(199, 400)).toBe("end");
    expect(snapToEdge(201, 400)).toBe("start");
  });

  it("flips the mapping in LTR", () => {
    expect(snapToEdge(0, 400, false)).toBe("start");
    expect(snapToEdge(400, 400, false)).toBe("end");
  });
});

describe("clampPosition", () => {
  it("keeps a position inside the safe area", () => {
    expect(clampPosition({ edge: "start", y: 300 }, viewport, SIZE)).toEqual({
      edge: "start",
      y: 300,
    });
  });

  it("clamps at the bottom, above the nav, cart and safe area", () => {
    // 800 - 56 - 24 - 88 = 632
    expect(clampPosition({ edge: "end", y: 5000 }, viewport, SIZE).y).toBe(632);
  });

  it("clamps at the top to the safe-area inset", () => {
    expect(clampPosition({ edge: "end", y: -100 }, viewport, SIZE).y).toBe(20);
  });

  it("falls back to the top when the viewport has no usable room", () => {
    const tight: ChatHeadViewport = {
      width: 400,
      height: 100,
      safeTop: 20,
      safeBottom: 24,
      bottomInset: 88,
    };
    expect(clampPosition({ edge: "end", y: 50 }, tight, SIZE).y).toBe(20);
  });
});

describe("readStoredPosition", () => {
  it("reads a valid stored position", () => {
    expect(readStoredPosition(JSON.stringify({ edge: "start", y: 120 }), 800)).toEqual({
      edge: "start",
      y: 120,
    });
  });

  it("uses the default when nothing is stored", () => {
    expect(readStoredPosition(null, 800)).toEqual({ edge: "end", y: 560 });
    expect(readStoredPosition("", 800)).toEqual(defaultChatHeadPosition(800));
  });

  it("uses the default for malformed or wrongly shaped values", () => {
    expect(readStoredPosition("{not json", 800)).toEqual({ edge: "end", y: 560 });
    expect(readStoredPosition(JSON.stringify({ edge: "left", y: 100 }), 800)).toEqual({
      edge: "end",
      y: 560,
    });
    expect(readStoredPosition(JSON.stringify({ edge: "start", y: "100" }), 800)).toEqual({
      edge: "end",
      y: 560,
    });
  });

  it("clamps a stale vertical position instead of trusting it", () => {
    expect(readStoredPosition(JSON.stringify({ edge: "end", y: -40 }), 800).y).toBe(0);
    expect(readStoredPosition(JSON.stringify({ edge: "end", y: 9000 }), 800).y).toBe(800);
  });
});

describe("chatSheetHeight / chatSheetTop", () => {
  it("fills the visual viewport with a small gap and never exceeds the cap", () => {
    expect(chatSheetHeight(616)).toBe(592);
    expect(chatSheetTop(616)).toBe(12);
    expect(chatSheetHeight(2000)).toBe(620);
    expect(chatSheetTop(2000)).toBe(1368);
  });

  it("survives a viewport smaller than the gap", () => {
    expect(chatSheetHeight(10)).toBe(0);
    expect(chatSheetTop(10)).toBe(0);
    expect(chatSheetHeight(Number.NaN)).toBe(0);
  });
});
