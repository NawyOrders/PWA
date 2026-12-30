import { describe, expect, it } from "vitest";
import { policies } from "@/lib/account-data";
import { deletedData, deletionReasons, keptData } from "@/lib/account-deletion";
import { accountDeletionErrorKey, AppError, type AuthErrorCode } from "@/lib/api";
import { translate } from "@/lib/i18n";

// These texts reach t() as variables, so the literal-key coverage test cannot see them
describe("privacy and deletion texts", () => {
  it("all have an English version", () => {
    const { updated, sections } = policies.privacy;
    const error = (code: string) =>
      accountDeletionErrorKey(new AppError({ kind: "validation", status: 422, code: code as AuthErrorCode }));
    const keys = [
      updated ?? "",
      "بيانات الحساب",
      "التأكيد",
      "تم الحذف",
      ...sections.flatMap((section) => [section.title, section.body, ...(section.items ?? [])]),
      ...deletedData,
      ...keptData,
      ...deletionReasons.map((reason) => reason.label),
      error("AccountDeletion.InvalidCode"),
      error("Customer.HasActiveOrders"),
    ];

    expect(keys.filter((key) => translate("en", key) === key)).toEqual([]);
  });
});
