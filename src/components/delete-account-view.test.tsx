import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DeleteAccountView } from "@/components/delete-account-view";
import { PrivacyPolicyView } from "@/components/privacy-policy-view";
import { renderApp } from "@/test/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/delete-account",
}));

vi.mock("next/link", () => ({
  default: ({ href, children, ...props }: { href: string; children: React.ReactNode }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

const API = "https://burger.api.nawyorders.com";
const REQUEST_URL = `${API}/api/v1/account/deletion-requests`;

function answer(status: number, data: unknown, errors: Record<string, string> | null = null) {
  return new Response(JSON.stringify({ statusCode: status, isSuccess: status === 200, data, errors }), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const challenge = (devOtpCode: string | null = null) =>
  answer(200, { challengeId: "challenge-1", expiresInSeconds: 300, message: "", devOtpCode });

describe("DeleteAccountView", () => {
  let deletionAnswers: Response[] = [];
  const calls: { url: string; body: Record<string, unknown> }[] = [];

  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_TENANT_API_BASE_URL", API);
    deletionAnswers = [];
    calls.length = 0;
    vi.stubGlobal(
      "fetch",
      vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
        const url = String(input);
        if (!url.startsWith(REQUEST_URL)) return answer(404, null, { "Test.Unused": "unused" });
        calls.push({ url, body: JSON.parse(String(init?.body)) });
        return deletionAnswers.shift() ?? answer(500, null);
      }),
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  async function askForCode(user: ReturnType<typeof userEvent.setup>) {
    await user.type(screen.getByLabelText("رقم الموبايل المسجل بيه الحساب"), "01012345678");
    await user.click(screen.getByRole("button", { name: "ابعت كود التأكيد" }));
  }

  async function confirm(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByLabelText("كود التأكيد"), "123456");
    await user.type(screen.getByLabelText("اكتب كلمة DELETE للتأكيد"), "delete");
    await user.click(screen.getByRole("button", { name: "احذف حسابي نهائياً" }));
  }

  it("deletes the account with the code, the word and the optional reason", async () => {
    deletionAnswers = [challenge(), answer(200, null)];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);

    await user.click(screen.getByRole("radio", { name: "خصوصية بياناتي" }));
    await askForCode(user);
    // Never says that the number has an account
    expect(await screen.findByText(/لو الرقم ده له حساب/)).toBeInTheDocument();
    await confirm(user);

    expect(await screen.findByText("تم حذف حسابك")).toBeInTheDocument();
    expect(calls).toEqual([
      { url: REQUEST_URL, body: { phoneNumber: "+201012345678" } },
      {
        url: `${REQUEST_URL}/confirm`,
        body: { challengeId: "challenge-1", code: "123456", confirmation: "DELETE", reason: "Privacy" },
      },
    ]);
  });

  it("needs both the full code and the word before it can delete", async () => {
    deletionAnswers = [challenge()];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);

    const submit = await screen.findByRole("button", { name: "احذف حسابي نهائياً" });
    await user.type(screen.getByLabelText("كود التأكيد"), "123456");
    expect(submit).toBeDisabled();
    await user.type(screen.getByLabelText("اكتب كلمة DELETE للتأكيد"), "DELET");
    expect(submit).toBeDisabled();
    expect(calls).toHaveLength(1);
  });

  it("never moves the cursor away once the customer is in another field", async () => {
    deletionAnswers = [challenge()];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);

    const word = await screen.findByLabelText("اكتب كلمة DELETE للتأكيد");
    act(() => word.focus());
    // Long enough for any delayed focus to arrive
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect(word).toHaveFocus();
  });

  it("puts the cursor in the code field when the code is on its way", async () => {
    deletionAnswers = [challenge()];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);

    await waitFor(() => expect(screen.getByLabelText("كود التأكيد")).toHaveFocus());
  });

  it("clears a refused code and lets the customer try again", async () => {
    deletionAnswers = [challenge(), answer(422, null, { "AccountDeletion.InvalidCode": "no" })];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);
    await confirm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("الكود غير صحيح أو انتهت صلاحيته");
    expect(screen.getByLabelText("كود التأكيد")).toHaveValue("");
  });

  it("keeps the code while an order is in progress", async () => {
    deletionAnswers = [challenge(), answer(409, null, { "Customer.HasActiveOrders": "no" })];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);
    await confirm(user);

    expect(await screen.findByRole("alert")).toHaveTextContent("عندك طلب لسه شغال");
    expect(screen.getByLabelText("كود التأكيد")).toHaveValue("123456");
  });

  it("waits after too many requests", async () => {
    deletionAnswers = [answer(429, null, { "RateLimit.Exceeded": "no" })];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);

    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /كود جديد بعد/ })).toBeDisabled();
  });

  it("fills in the code the server returns while SMS is not connected", async () => {
    deletionAnswers = [challenge("654321")];
    const user = userEvent.setup();
    renderApp(<DeleteAccountView />);
    await askForCode(user);

    await user.click(await screen.findByRole("button", { name: "استخدم الكود" }));

    await waitFor(() => expect(screen.getByLabelText("كود التأكيد")).toHaveValue("654321"));
  });
});

describe("PrivacyPolicyView", () => {
  it("covers what Google Play asks for and links to the deletion page", () => {
    renderApp(<PrivacyPolicyView />);

    for (const name of [
      "البيانات التي نجمعها",
      "كيف نستخدم البيانات",
      "مشاركة البيانات",
      "حماية البيانات",
      "مدة الاحتفاظ بالبيانات",
      "حذف حسابك وبياناتك",
      "التواصل معنا",
    ]) {
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("link", { name: "support@nawyorders.com" })).toHaveAttribute(
      "href",
      "mailto:support@nawyorders.com",
    );
    expect(screen.getByRole("link", { name: "حذف الحساب" })).toHaveAttribute("href", "/delete-account");
  });
});
