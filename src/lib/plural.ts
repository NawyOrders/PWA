type Translate = (text: string, vars?: Record<string, string | number>) => string;

// Arabic counts four ways: singular, dual, a few, and many. English has two.
export function itemsLabel(count: number, t: Translate): string {
  if (count === 1) return t("صنف واحد");
  if (count === 2) return t("صنفين");
  if (count >= 3 && count <= 10) return t("{count} أصناف", { count });
  return t("{count} صنف", { count });
}
