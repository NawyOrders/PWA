"use client";

import { useApp } from "@/components/providers";
import type { PolicySection } from "@/lib/account-data";

// One policy article, shared by the tabbed policies screen and the public privacy page
export function PolicySections({ sections }: { sections: PolicySection[] }) {
  const { t } = useApp();
  return sections.map((section, index) => (
    <section key={section.id} className={index > 0 ? "mt-6 border-t border-line pt-6 lg:mt-7 lg:pt-7" : ""}>
      <h2 className="text-lg font-extrabold text-gold lg:text-xl">{t(section.title)}</h2>
      <p className="mt-2.5 text-sm leading-7 text-muted lg:text-justify lg:leading-8">{t(section.body)}</p>
      {section.items ? (
        <ul className="mt-2 list-disc space-y-1.5 ps-5 text-sm leading-7 text-muted">
          {section.items.map((item) => (
            <li key={item}>{t(item)}</li>
          ))}
        </ul>
      ) : null}
    </section>
  ));
}
