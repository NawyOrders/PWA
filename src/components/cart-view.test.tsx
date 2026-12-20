import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CartView } from "@/components/cart-view";
import { AppTestProvider } from "@/test/render";
import { storageKeys } from "@/lib/storage";
import { productsById } from "@/lib/data";

// The mobile header renders a router-aware back control
vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

function seedCart(lines: Array<{ productId: string; qty: number; price: number }>) {
  localStorage.setItem(
    storageKeys.cart,
    JSON.stringify(
      lines.map((line) => ({
        key: `${line.productId}|`,
        productId: line.productId,
        qty: line.qty,
        price: line.price,
        size: "",
      })),
    ),
  );
}

beforeEach(() => {
  localStorage.clear();
});

describe("CartView", () => {
  it("shows the seeded line, its unit price and its line total", async () => {
    seedCart([{ productId: "beef-burger", qty: 2, price: 120 }]);
    render(<CartView />, { wrapper: AppTestProvider });

    await waitFor(() => expect(screen.getByText("طلبك (2 أصناف)")).toBeInTheDocument());
    expect(screen.getAllByText(productsById["beef-burger"].name).length).toBeGreaterThan(0);
    // 120 unit price, 240 for the line
    expect(screen.getAllByText(/240/).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/120/).length).toBeGreaterThan(0);
  });

  it("drives the quantity through the stepper", async () => {
    const user = userEvent.setup();
    seedCart([{ productId: "beef-burger", qty: 1, price: 120 }]);
    render(<CartView />, { wrapper: AppTestProvider });

    await waitFor(() => expect(screen.getByText("طلبك (1 أصناف)")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "زيادة الكمية" }));
    await waitFor(() => expect(screen.getByText("طلبك (2 أصناف)")).toBeInTheDocument());
  });

  it("removing the last item lands on the empty state", async () => {
    const user = userEvent.setup();
    seedCart([{ productId: "beef-burger", qty: 1, price: 120 }]);
    render(<CartView />, { wrapper: AppTestProvider });

    await waitFor(() => expect(screen.getByText("طلبك (1 أصناف)")).toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "حذف الصنف" }));
    await waitFor(() => expect(screen.getByText("سلتك فاضية")).toBeInTheDocument());
    expect(JSON.parse(localStorage.getItem(storageKeys.cart) ?? "[]")).toEqual([]);
  });

  it("starts empty for a visitor with nothing in the cart", async () => {
    render(<CartView />, { wrapper: AppTestProvider });
    await waitFor(() => expect(screen.getByText("سلتك فاضية")).toBeInTheDocument());
  });
});
