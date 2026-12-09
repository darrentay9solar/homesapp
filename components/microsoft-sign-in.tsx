"use client";

import { useClerk, useSignIn } from "@clerk/nextjs";
import Box from "@mui/material/Box";
import { useEffect, useState } from "react";

import { DESIGN } from "@/lib/client/design";
import { T } from "@/lib/client/i18n";
import { type ClerkEnvironment, MICROSOFT, microsoftEnabled, SSO_CALLBACK } from "@/lib/client/microsoft";

import { AuthDivider, AuthOutlineButton, clerkMessage } from "./auth";

/** Microsoft's four-square mark, in its own colours (design.ts → mark.microsoft). */
export function MicrosoftLogo({ size = 18 }: { size?: number }) {
  const [tl, tr, bl, br] = DESIGN.mark.microsoft;
  return (
    <Box component="svg" viewBox="0 0 21 21" aria-hidden="true" sx={{ width: size, height: size, flex: "0 0 auto", display: "block" }}>
      <rect x="0" y="0" width="10" height="10" fill={tl} />
      <rect x="11" y="0" width="10" height="10" fill={tr} />
      <rect x="0" y="11" width="10" height="10" fill={bl} />
      <rect x="11" y="11" width="10" height="10" fill={br} />
    </Box>
  );
}

type LoadedClerk = { __internal_environment?: ClerkEnvironment; environment?: ClerkEnvironment };

/**
 * Is "Sign in with Microsoft" switched on in Clerk? False until Clerk has
 * loaded. Read from the settings Clerk's script already fetched for this page
 * (a development instance refuses to answer anyone else).
 */
export function useMicrosoftEnabled(): boolean {
  const clerk = useClerk();
  const [on, setOn] = useState(false);
  useEffect(() => {
    if (!clerk.loaded) return;
    const loaded = (window as { Clerk?: LoadedClerk }).Clerk;
    // Clerk keeps its settings outside React: read them once it has loaded (it re-renders us then).
    // eslint-disable-next-line react-hooks/set-state-in-effect -- syncing from Clerk, once
    setOn(microsoftEnabled(loaded?.__internal_environment ?? loaded?.environment));
  }, [clerk.loaded]);
  return on;
}

/**
 * "──── Staff ────  [⊞ Sign in with Microsoft]" under the email form.
 * Staff go to Microsoft and come back to the callback, which signs them in to
 * their existing account or brings them back here (app/sign-in/sso-callback).
 */
export function MicrosoftSignIn({ dest, onError }: { dest: string; onError: (message: string) => void }) {
  const { signIn, fetchStatus } = useSignIn();
  const [going, setGoing] = useState(false);
  const busy = going || fetchStatus === "fetching";

  async function start() {
    setGoing(true);
    const back = `${SSO_CALLBACK}${dest !== "/" ? `?redirect_url=${encodeURIComponent(dest)}` : ""}`;
    // Both go to the callback: it checks there's an account before anyone is signed in.
    const { error } = await signIn.sso({ strategy: MICROSOFT, redirectCallbackUrl: back, redirectUrl: back });
    if (error) {
      setGoing(false);
      onError(clerkMessage(error));
    }
  }

  return (
    <Box data-testid="microsoft-sign-in">
      <AuthDivider>{T("Staff")}</AuthDivider>
      <AuthOutlineButton disabled={busy} onClick={() => void start()} startIcon={<MicrosoftLogo />} data-testid="signin-microsoft">
        {going ? T("Opening Microsoft…") : T("Sign in with Microsoft")}
      </AuthOutlineButton>
    </Box>
  );
}
