"use client";

// The guide's granular push preferences: three server-side toggles that gate
// OS/browser pushes per category while the in-app center keeps recording
// everything. Loaded from and patched to /api/v1/notifications/preferences.

import { useCallback, useEffect, useState } from "react";
import { Bell } from "lucide-react";
import { useApp } from "@/components/providers";
import { useNotifications } from "@/components/notifications-provider";
import {
  notificationsApi,
  type CustomerNotificationPreferences,
  type CustomerNotificationPreferencesPatch,
} from "@/lib/tenant-notifications";

const toggleRows: {
  key: keyof CustomerNotificationPreferencesPatch;
  label: string;
}[] = [
  { key: "orderUpdatesPushEnabled", label: "إشعارات الطلبات والدفع" },
  { key: "loyaltyPushEnabled", label: "إشعارات الولاء والمكافآت" },
  { key: "marketingOffersPushEnabled", label: "إشعارات العروض" },
];

function Toggle({
  on,
  disabled,
  onToggle,
  label,
}: {
  on: boolean;
  disabled: boolean;
  onToggle: () => void;
  label: string;
}) {
  const { t } = useApp();
  return (
    <button
      type="button"
      role="switch"
      aria-checked={on}
      disabled={disabled}
      onClick={onToggle}
      className="flex w-full items-center justify-between py-3 text-start disabled:opacity-60"
    >
      <span className="text-sm font-bold">{t(label)}</span>
      <span
        className={`relative h-6 w-11 rounded-full transition ${
          on ? "bg-brand" : "bg-line"
        }`}
      >
        <span
          className={`absolute top-0.5 size-5 rounded-full bg-white shadow transition-all ${
            on ? "start-[22px]" : "start-0.5"
          }`}
        />
      </span>
    </button>
  );
}

export function NotificationPreferences() {
  const { authFetch, t, toast } = useApp();
  const { live, pushState, enablePush } = useNotifications();
  const [prefs, setPrefs] = useState<CustomerNotificationPreferences | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!live) return;
    let cancelled = false;
    notificationsApi
      .preferences(authFetch)
      .then((result) => {
        if (!cancelled) setPrefs(result);
      })
      .catch(() => {
        // The toggles stay hidden; the center itself reports its own errors
      });
    return () => {
      cancelled = true;
    };
  }, [live, authFetch]);

  const toggle = useCallback(
    (key: keyof CustomerNotificationPreferencesPatch) => {
      if (!prefs || saving) return;
      const nextValue = !prefs[key];
      const patch = { [key]: nextValue };
      setPrefs({ ...prefs, ...patch });
      setSaving(true);
      notificationsApi
        .patchPreferences(authFetch, patch)
        .then((updated) => setPrefs(updated))
        .catch(() => {
          setPrefs(prefs);
          toast(t("حصل خطأ، حاول تاني"), "error");
        })
        .finally(() => setSaving(false));
    },
    [authFetch, prefs, saving, t, toast],
  );

  if (!live) return null;

  return (
    <div className="card mt-4 px-5 py-2">
      <div className="divide-y divide-line">
        {prefs
          ? toggleRows.map((row) => (
              <Toggle
                key={row.key}
                on={Boolean(prefs[row.key])}
                disabled={saving}
                onToggle={() => toggle(row.key)}
                label={row.label}
              />
            ))
          : null}

        {pushState === "prompt" ? (
          <button
            type="button"
            onClick={() => void enablePush()}
            className="flex w-full items-center justify-between py-3 text-start"
          >
            <span className="text-sm font-bold">{t("إشعارات المتصفح")}</span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-soft px-3 py-1.5 text-[11px] font-extrabold text-brand">
              <Bell className="size-3.5" />
              {t("تفعيل")}
            </span>
          </button>
        ) : null}
        {pushState === "enabled" ? (
          <div className="flex w-full items-center justify-between py-3">
            <span className="text-sm font-bold">{t("إشعارات المتصفح")}</span>
            <span className="text-[11px] font-extrabold text-success">
              {t("مفعّلة")}
            </span>
          </div>
        ) : null}
        {pushState === "denied" ? (
          <div className="flex w-full items-center justify-between py-3">
            <span className="text-sm font-bold">{t("إشعارات المتصفح")}</span>
            <span className="text-[11px] font-extrabold text-muted">
              {t("مرفوضة من إعدادات الجهاز")}
            </span>
          </div>
        ) : null}
      </div>
    </div>
  );
}
