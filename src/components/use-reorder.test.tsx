import { renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useReorder } from "@/components/use-reorder";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const tracking = vi.fn();
const details = vi.fn();
vi.mock("@/lib/tenant-orders", () => ({
  orderApi: {
    tracking: (...args: unknown[]) => tracking(...args),
    details: (...args: unknown[]) => details(...args),
  },
}));

const item = (over: Record<string, unknown> = {}) => ({
  orderItemId: "item-1",
  menuItemId: "menu-1",
  itemSizeId: null,
  itemName: "طاسة بيض بالجبنة",
  sizeName: null,
  quantity: 1,
  unitPrice: 70,
  lineTotal: 70,
  imageUrl: null,
  subtitleAr: null,
  subtitleEn: null,
  ...over,
});

const addItem = vi.fn();
const toast = vi.fn();

beforeEach(() => {
  addItem.mockReset();
  toast.mockReset();
  tracking.mockReset();
  details.mockReset();
  Object.assign(ctx, {
    addItem,
    toast,
    authFetch: vi.fn(),
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text),
    // The live menu: menu-1 is still there at 75, menu-2 left the menu
    productById: (id: string) =>
      id === "menu-1"
        ? { id: "menu-1", name: "طاسة بيض بالجبنة", price: 75, category: "breakfast", image: "/x.webp" }
        : undefined,
  });
});

describe("useReorder — reorder is an add-to-cart action", () => {
  it("adds the order's items with their quantities through the normal add path", async () => {
    tracking.mockResolvedValue({ items: [item({ quantity: 2 })] });
    const { result } = renderHook(() => useReorder());

    await result.current({ id: "#ORD-20261204-0005", orderId: "order-1" });

    expect(tracking).toHaveBeenCalledWith("order-1", expect.anything());
    expect(addItem).toHaveBeenCalledTimes(1);
    const [productId, options] = addItem.mock.calls[0];
    expect(productId).toBe("menu-1");
    expect(options.qty).toBe(2);
    // today's menu price, not the price on the old receipt
    expect(options.price).toBe(75);
    expect(toast).not.toHaveBeenCalled();
  });

  it("falls back to the details endpoint when tracking carries no items", async () => {
    tracking.mockResolvedValue({ items: [] });
    details.mockResolvedValue({ items: [item({ quantity: 3 })] });
    const { result } = renderHook(() => useReorder());

    await result.current({ id: "order-1" });

    expect(details).toHaveBeenCalledWith("order-1", expect.anything());
    expect(addItem).toHaveBeenCalledTimes(1);
    expect(addItem.mock.calls[0][1].qty).toBe(3);
  });

  it("skips a dish that left the menu, adds the rest and names what was skipped", async () => {
    tracking.mockResolvedValue({
      items: [item(), item({ orderItemId: "item-2", menuItemId: "menu-2", itemName: "برجر قديم" })],
    });
    const { result } = renderHook(() => useReorder());

    await result.current({ id: "order-1" });

    expect(addItem).toHaveBeenCalledTimes(1);
    expect(toast).toHaveBeenCalledWith(expect.stringContaining("برجر قديم"), "info");
  });

  it("says so when nothing on the order can be added", async () => {
    tracking.mockResolvedValue({ items: [item({ menuItemId: "menu-2" })] });
    const { result } = renderHook(() => useReorder());

    await result.current({ id: "order-1" });

    expect(addItem).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith("الأصناف دي مش متاحة في المنيو دلوقتي", "info");
  });

  it("keeps the old message when the order carries no items at all", async () => {
    tracking.mockResolvedValue({ items: [] });
    details.mockRejectedValue(new Error("offline"));
    const { result } = renderHook(() => useReorder());

    await result.current({ id: "order-1" });

    expect(addItem).not.toHaveBeenCalled();
    expect(toast).toHaveBeenCalledWith("مفيش أصناف محفوظة للطلب ده", "info");
  });
});
