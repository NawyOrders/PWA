import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginView } from "@/components/login-view";
import { LoadingIndicator } from "@/components/loading-indicator";
import { sanitizeNextPath } from "@/lib/routes";
import type { OtpPurpose } from "@/lib/api";

export const metadata: Metadata = {
  title: "تسجيل الدخول",
};

// ?mode=register is the second entry point the flow needs
function requestedMode(value: string | string[] | undefined): OtpPurpose {
  return (Array.isArray(value) ? value[0] : value) === "register" ? "Registration" : "Login";
}

// The whole of the query string's influence on the screen, in one pure call
export function loginViewParams(params: { next?: string; mode?: string | string[] }): {
  next: string;
  mode: OtpPurpose;
} {
  return { next: sanitizeNextPath(params.next), mode: requestedMode(params.mode) };
}

async function LoginContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string | string[] }>;
}) {
  const params = await searchParams;
  return <LoginView {...loginViewParams(params)} />;
}

export default function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; mode?: string | string[] }>;
}) {
  return (
    <Suspense
      fallback={
        <div className="shell flex min-h-[60vh] items-center justify-center py-8">
          <LoadingIndicator className="size-16" />
        </div>
      }
    >
      <LoginContent searchParams={searchParams} />
    </Suspense>
  );
}
