/**
 * Staff's "Sign in with Microsoft" (lib/client/microsoft.ts): `npm run test:web`.
 *
 *   ssoOutcome      what the callback does with a sign-in back from Microsoft —
 *                   above all, a Microsoft email with no account is never
 *                   turned into a new account
 *   enabled         the button shows only when Clerk has Microsoft switched on
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

import { microsoftEnabled, readSsoNote, ssoOutcome } from "../lib/client/microsoft";

describe("ssoOutcome: back from Microsoft", () => {
  it("signs in an existing account whose email matched", () => {
    assert.equal(ssoOutcome({ status: "complete", isTransferable: false }), "finish");
  });
  it("never creates an account for a Microsoft email nobody has", () => {
    assert.equal(ssoOutcome({ status: null, isTransferable: true }), "no_account");
    assert.equal(ssoOutcome({ status: "needs_identifier", isTransferable: true }), "no_account");
    // Clerk's older field for the same thing
    assert.equal(ssoOutcome({ status: null, firstFactorVerification: { status: "transferable" } }), "no_account");
    // An unverified Clerk email: Clerk won't link it and offers a sign-up instead
    assert.equal(ssoOutcome({ status: "needs_first_factor", isTransferable: true }), "no_account");
  });
  it("hands two-step verification, a new device and email linking back to Sign In", () => {
    for (const status of ["needs_second_factor", "needs_client_trust"]) {
      assert.equal(ssoOutcome({ status, isTransferable: false }), "continue", status);
    }
    // Microsoft didn't vouch for the email: Clerk proves it with a code before linking
    const email = [{ strategy: "email_code" }, { strategy: "password" }];
    assert.equal(ssoOutcome({ status: "needs_first_factor", supportedFirstFactors: email }), "continue");
  });
  it("treats a sign-in cancelled at Microsoft as not finished", () => {
    const cancelled = { status: "needs_first_factor", firstFactorVerification: { status: "unverified", error: { code: "oauth_access_denied" } } };
    assert.equal(ssoOutcome(cancelled), "failed");
    assert.equal(ssoOutcome({ ...cancelled, supportedFirstFactors: [{ strategy: "email_code" }] }), "failed");
    // Still at Microsoft (the callback opened by hand): nothing Sign In can carry on with
    assert.equal(ssoOutcome({ status: "needs_first_factor", supportedFirstFactors: [{ strategy: "oauth_microsoft" }] }), "failed");
  });
  it("uses the session this browser already has", () => {
    assert.equal(ssoOutcome({ status: null, existingSession: { sessionId: "sess_1" } }), "existing");
  });
  it("calls anything else a sign-in that didn't finish", () => {
    assert.equal(ssoOutcome({ status: null }), "failed");
    assert.equal(ssoOutcome({ status: "needs_identifier" }), "failed");
    assert.equal(ssoOutcome({ status: "needs_new_password" }), "failed");
    assert.equal(ssoOutcome({ status: "needs_protect_check" }), "failed");
  });
});

describe("readSsoNote", () => {
  it("knows the three notes and nothing else", () => {
    assert.equal(readSsoNote("continue"), "continue");
    assert.equal(readSsoNote("no_account"), "no_account");
    assert.equal(readSsoNote("failed"), "failed");
    assert.equal(readSsoNote("finish"), null);
    assert.equal(readSsoNote("<script>"), null);
    assert.equal(readSsoNote(null), null);
  });
});

describe("microsoftEnabled: Clerk's environment", () => {
  const env = (...on: string[]) => ({ userSettings: { authenticatableSocialStrategies: on } });
  it("is on when Microsoft is switched on for signing in", () => assert.equal(microsoftEnabled(env("oauth_google", "oauth_microsoft")), true));
  it("is off until then, so the page looks as it did", () => {
    assert.equal(microsoftEnabled(env()), false);
    assert.equal(microsoftEnabled(env("oauth_google")), false);
    assert.equal(microsoftEnabled(null), false);
    assert.equal(microsoftEnabled(undefined), false);
    assert.equal(microsoftEnabled({}), false);
  });
});
