import { fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OrderProofUploadView } from "@/components/order-proof-upload-view";
import { OrdersView } from "@/components/orders-view";
import { storageKeys } from "@/lib/storage";
import { renderApp } from "@/test/render";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const uploadMocks = vi.hoisted(() => ({ uploadPaymentProof: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: router.push,
    replace: vi.fn(),
    back: vi.fn(),
    forward: vi.fn(),
    refresh: vi.fn(),
    prefetch: vi.fn(),
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string | { pathname?: string };
    children: React.ReactNode;
  }) => (
    <a href={typeof href === "string" ? href : String(href)} {...props}>
      {children}
    </a>
  ),
}));

vi.mock("next/image", () => ({
  default: ({ src, alt }: { src: string; alt: string }) => (
    <img src={src} alt={alt} />
  ),
}));

vi.mock("@/lib/tenant-orders", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/tenant-orders")>()),
  uploadPaymentProof: uploadMocks.uploadPaymentProof,
}));

beforeEach(() => {
  router.push.mockReset();
  uploadMocks.uploadPaymentProof.mockReset();
  localStorage.setItem(
    storageKeys.orders,
    JSON.stringify([
      {
        id: "ORD-20261204-0004",
        orderId: "00000000-0000-0000-0000-000000000004",
        status: "preparing",
        title: "توصيل",
        date: "اليوم",
        description: "#ORD-20261204-0004",
        total: 150,
        image: "/images/burger.webp",
        paymentMethod: "instapay",
        paymentStatus: 1,
      },
    ]),
  );
});

describe("Payment proof re-upload flow", () => {
  it("shows an upload-proof link on OrdersView when paymentStatus is 1", async () => {
    renderApp(<OrdersView />);

    expect(
      await screen.findByText("في انتظار رفع إثبات الدفع لتأكيد الطلب"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "ارفع إيصال الدفع" }),
    ).toHaveAttribute("href", "/orders/ORD-20261204-0004/upload-proof");
  });

  it("validates and shows the selected receipt on OrderProofUploadView", async () => {
    const user = userEvent.setup();
    renderApp(<OrderProofUploadView orderRef="ORD-20261204-0004" />);

    await screen.findByRole("heading", { name: "إثبات الدفع" });

    await user.click(screen.getByRole("button", { name: "إرسال إثبات الدفع" }));
    expect(
      screen.getByText("ارفع صورة إثبات الدفع الأول قبل تأكيد الطلب."),
    ).toBeInTheDocument();

    const input = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(input, {
      target: { files: [new File(["bytes"], "receipt.jpg", { type: "image/jpeg" })] },
    });

    await waitFor(() =>
      expect(screen.getByText("receipt.jpg")).toBeInTheDocument(),
    );
  });
});
