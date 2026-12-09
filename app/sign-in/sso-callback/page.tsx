"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useRef } from "react";

import { AuthHeading, AuthShell, AuthSubtitle, Mark, safeRedirect } from "@/components/auth";
import { T } from "@/lib/client/i18n";
import { type SsoNote, ssoOutcome } from "@/lib/client/microsoft";

/**
 * Back from Microsoft. Signs staff in to their existing account, or sends
 * them back to Sign In with a note. Unlike Clerk's own callback component,
 * this never turns a Microsoft sign-in with no matching account into a new
 * account (lib/client/microsoft.ts).
 */
export default function Page() {
  return (
    <Suspense>
      <SsoCallback />
    </Suspense>
  );
}

type ProtectCheck = { __internal_resolvePendingProtectCheck?: (flow?: "signIn" | "signUp") => Promise<void> };

function SsoCallback() {
  const clerk = useClerk();
  const { signIn } = useSignIn();
  const router = useRouter();
  const params = useSearchParams();
  const ran = useRef(false);

  useEffect(() => {
    if (!clerk.loaded || ran.current) return;
    ran.current = true;
    const dest = safeRedirect(params.get("redirect_url"));
    const back = (note: SsoNote) => router.replace(`/sign-in?sso=${note}${dest !== "/" ? `&redirect_url=${encodeURIComponent(dest)}` : ""}`);
    void (async () => {
      try {
        // Clerk Protect (when it's on) may want a check on the way back, as in Clerk's own callback.
        await (clerk as unknown as ProtectCheck).__internal_resolvePendingProtectCheck?.("signIn");
      } catch {
        return back("failed");
      }
      const outcome = ssoOutcome(signIn);
      if (outcome === "finish") {
        const { error } = await signIn.finalize({ navigate: () => router.replace(dest) });
        if (error) back("failed");
        return;
      }
      if (outcome === "existing" && signIn.existingSession?.sessionId) {
        await clerk.setActive({ session: signIn.existingSession.sessionId, navigate: () => router.replace(dest) });
        return;
      }
      back(outcome === "existing" ? "failed" : outcome);
    })();
  }, [clerk, clerk.loaded, signIn, params, router]);

  return (
    <AuthShell title="Sign In">
      <Mark />
      <AuthHeading>{T("Signing you in…")}</AuthHeading>
      <AuthSubtitle>{T("Checking your Microsoft account.")}</AuthSubtitle>
      <Box sx={{ display: "flex", justifyContent: "center", mt: 1 }}>
        <CircularProgress size={28} />
      </Box>
      {/* Clerk draws its bot check here when it needs one. */}
      <div id="clerk-captcha" />
    </AuthShell>
  );
}
