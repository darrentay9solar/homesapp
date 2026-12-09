/**
 * Staff sign in with their Microsoft 365 account (9 Solar's staff email).
 *
 * Microsoft only proves who someone is: it never makes a new account. Clerk
 * links the Microsoft identity to the existing Clerk user with the same
 * verified email, and the app then finds that person by clerk_user_id as
 * usual (api/_lib/account.py). When no account has that email, Clerk offers
 * to turn the sign-in into a sign-up ("transferable"); the callback refuses,
 * so the person sees the same "no account" outcome as signing in with an
 * email nobody has.
 *
 * The button appears only when Microsoft is switched on in this app's Clerk
 * instance (Clerk → SSO connections), so until then the page is unchanged.
 */

export const MICROSOFT = "oauth_microsoft" as const;

/** Where Clerk brings people back from Microsoft (app/sign-in/sso-callback). */
export const SSO_CALLBACK = "/sign-in/sso-callback";

/** What the sign-in page is told when it's opened from the callback (?sso=…). */
export type SsoNote = "continue" | "no_account" | "failed";

/** The parts of Clerk's sign-in the callback decides on. */
export type SsoSignIn = {
  status: string | null;
  isTransferable?: boolean;
  existingSession?: { sessionId?: string } | null;
  firstFactorVerification?: { status?: string | null; error?: unknown } | null;
  supportedFirstFactors?: ReadonlyArray<{ strategy: string }> | null;
};

export type SsoOutcome = "finish" | "existing" | SsoNote;

/**
 * What to do with a sign-in that has come back from Microsoft:
 *  - finish: it's done, start the session.
 *  - existing: this browser is already signed in to that account.
 *  - continue: Clerk wants one more step the sign-in page already knows: an
 *    email code before linking a Microsoft account whose email Microsoft
 *    didn't vouch for, two-step verification, or a new device's code.
 *  - no_account: no account has that Microsoft email. Never turned into a sign-up.
 *  - failed: cancelled at Microsoft, or anything else.
 */
export function ssoOutcome(s: SsoSignIn): SsoOutcome {
  if (s.status === "complete") return "finish";
  if (s.isTransferable || s.firstFactorVerification?.status === "transferable") return "no_account";
  if (s.existingSession?.sessionId) return "existing";
  // Cancelled or refused at Microsoft: Clerk keeps the sign-in, with the error on it.
  if (s.firstFactorVerification?.error) return "failed";
  if (s.status === "needs_first_factor") return s.supportedFirstFactors?.some((f) => f.strategy === "email_code") ? "continue" : "failed";
  if (s.status === "needs_second_factor" || s.status === "needs_client_trust") return "continue";
  return "failed";
}

/** The ?sso= note, if it's one the sign-in page knows. */
export function readSsoNote(raw: string | null): SsoNote | null {
  return raw === "continue" || raw === "no_account" || raw === "failed" ? raw : null;
}

/** The part of Clerk's loaded environment that says which social sign-ins are on. */
export type ClerkEnvironment = { userSettings?: { authenticatableSocialStrategies?: readonly string[] } } | null | undefined;

/** Is Microsoft switched on for signing in, in this Clerk instance (Clerk → SSO connections)? */
export function microsoftEnabled(environment: ClerkEnvironment): boolean {
  return Boolean(environment?.userSettings?.authenticatableSocialStrategies?.includes(MICROSOFT));
}
