import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/footer";

const ctx: Record<string, unknown> = {};
vi.mock("@/components/providers", async (original) => ({
  ...(await original<typeof import("@/components/providers")>()),
  useApp: () => ctx,
}));

const menu: Record<string, unknown> = {};
vi.mock("@/hooks/use-tenant-menu", () => ({
  useMenuCategories: () => ({ data: menu.categories, error: null, loading: false }),
}));

const category = (id: string, nameAr: string, nameEn: string) => ({ id, nameAr, nameEn });

beforeEach(() => {
  Object.assign(ctx, {
    lang: "ar",
    t: (text: string, vars?: Record<string, string | number>) =>
      Object.entries(vars ?? {}).reduce((out, [key, value]) => out.replaceAll(`{${key}}`, String(value)), text),
    branding: null,
    branches: [],
  });
  Object.assign(menu, {
    categories: [
      category("1", "برجر", "Burger"),
      category("2", "بيتزا", "Pizza"),
      category("3", "مشروبات", "Drinks"),
    ],
  });
});

const quickLinks = () => screen.getByRole("heading", { name: "الأقسام السريعة" }).nextElementSibling as HTMLElement;
const aboutLinks = () => screen.getByRole("heading", { name: "عن ناوي أوردرز" }).nextElementSibling as HTMLElement;

describe("footer", () => {
  it("drops the support and contact links but keeps the rest of the about column", () => {
    render(<Footer />);
    expect(screen.queryByText("المساعدة والدعم")).toBeNull();
    expect(screen.queryByText("تواصل معنا")).toBeNull();
    const about = aboutLinks();
    expect(about).toHaveTextContent("عن ناوي أوردرز");
    expect(about).toHaveTextContent("سياسة الخصوصية");
    expect(about).toHaveTextContent("حذف الحساب");
    expect(about).toHaveTextContent("الشروط والأحكام");
  });

  it("builds the quick links from the tenant's categories, all pointing at the menu", () => {
    render(<Footer />);
    const list = quickLinks();
    expect(list).toHaveTextContent("برجر");
    expect(list).toHaveTextContent("بيتزا");
    expect(list).toHaveTextContent("مشروبات");
    // The old hardcoded list is gone
    expect(screen.queryByText("الأكثر طلباً")).toBeNull();
    for (const link of Array.from(list.querySelectorAll("a"))) {
      expect(link.getAttribute("href")).toBe("/categories");
    }
  });

  it("caps a long menu so the column stays balanced", () => {
    Object.assign(menu, {
      categories: Array.from({ length: 9 }, (_, index) => category(String(index), `قسم ${index}`, `Section ${index}`)),
    });
    render(<Footer />);
    expect(quickLinks().querySelectorAll("a")).toHaveLength(5);
  });

  it("still gives a way into the menu when the tenant has no categories", () => {
    Object.assign(menu, { categories: [] });
    render(<Footer />);
    const links = quickLinks().querySelectorAll("a");
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveTextContent("الأقسام");
    expect(links[0].getAttribute("href")).toBe("/categories");
  });

  it("names the store in the description and says nothing about one cuisine", () => {
    Object.assign(ctx, { branding: { nameAr: "بابلو", nameEn: "Pablo" } });
    render(<Footer />);
    const line = screen.getByText(/أكل طازة/);
    expect(line).toHaveTextContent("بابلو: أكل طازة");
    expect(line.textContent).not.toMatch(/برجر|كومبو|بيتزا/);
  });

  it("shows the tenant's English category names in English", () => {
    Object.assign(ctx, { lang: "en" });
    render(<Footer />);
    const list = quickLinks();
    expect(list).toHaveTextContent("Burger");
    expect(list).not.toHaveTextContent("برجر");
  });
});
