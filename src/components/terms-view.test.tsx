import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { TermsView } from "@/components/terms-view";
import { termsAndConditions } from "@/lib/account-data";
import { translate } from "@/lib/i18n";
import { renderApp } from "@/test/render";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn(), replace: vi.fn(), refresh: vi.fn(), prefetch: vi.fn() }),
  usePathname: () => "/terms-and-conditions",
}));

describe("TermsView", () => {
  it("shows every section on one page, without tabs", () => {
    renderApp(<TermsView />);

    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 1, name: "الشروط والأحكام" })).toBeInTheDocument();
    expect(screen.getByText("آخر تحديث: 1 يناير 2027")).toBeInTheDocument();
    for (const section of termsAndConditions.sections) {
      expect(screen.getByRole("heading", { name: section.title })).toBeInTheDocument();
      for (const item of section.items) expect(screen.getByText(item)).toBeInTheDocument();
    }
  });

  it("prints from the print button", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    renderApp(<TermsView />);

    await userEvent.click(screen.getByRole("button", { name: "طباعة / PDF" }));

    expect(print).toHaveBeenCalledOnce();
    print.mockRestore();
  });

  // These texts reach t() as variables, so the literal-key coverage test cannot see them
  it("has an English version of every text", () => {
    const { title, updated, summary, highlights, sections } = termsAndConditions;
    const keys = [
      title,
      updated,
      summary,
      ...highlights.flatMap((highlight) => [highlight.title, highlight.body]),
      ...sections.flatMap((section) => [section.title, ...section.items]),
    ];

    expect(keys.filter((key) => translate("en", key) === key)).toEqual([]);
  });
});
