/**
 * Solela session store.
 *
 * Deliberately mirrors the shape of `KeyStore` (src/config.ts) — a tiny
 * external store with `subscribe`/`getStatus` for `useSyncExternalStore`
 * — so the shell gates on auth exactly the way it already gates on the
 * Cerebras key. The difference is the source of truth: session state
 * comes from supabase-js, which persists and refreshes it for us.
 */
import type { Session } from "@supabase/supabase-js";
import { Platform } from "react-native";

import { isSolelaConfigured, supabase } from "./supabase";

export type AuthStatus = "loading" | "signed-out" | "signed-in";

class SolelaAuthStore {
  private session: Session | null = null;
  private status: AuthStatus = "loading";
  private listeners = new Set<() => void>();

  constructor() {
    if (!isSolelaConfigured) {
      // No backend to talk to — resolve immediately to signed-out so the
      // gate renders (and explains it needs configuring) rather than
      // spinning on "loading" forever.
      this.status = "signed-out";
      return;
    }

    supabase.auth
      .getSession()
      .then(({ data }) => this.apply(data.session))
      .catch(() => this.apply(null));

    // The single source of truth from here on: sign-in, sign-out, token
    // refresh, and cross-tab changes all arrive through this.
    supabase.auth.onAuthStateChange((_event, session) => this.apply(session));
  }

  subscribe = (fn: () => void) => {
    this.listeners.add(fn);
    return () => {
      this.listeners.delete(fn);
    };
  };

  getStatus = (): AuthStatus => this.status;

  getSession = (): Session | null => this.session;

  /** The user's display name/email, for the gate's signed-in affordance. */
  getEmail = (): string | null => this.session?.user?.email ?? null;

  /**
   * The current access token (a Supabase JWT). PR 2 will send this as the
   * bearer to Solela's authenticated generation proxy; exposed here so
   * the LLM client can read it the way it reads `cerebrasKey.get()`.
   */
  getAccessToken = (): string | null => this.session?.access_token ?? null;

  async signInWithPassword(email: string, password: string): Promise<void> {
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    // onAuthStateChange applies the session; surface the error to the UI.
    if (error) throw error;
  }

  /**
   * Google OAuth — for accounts created with Google on solela.ai (which
   * have no password, so signInWithPassword can't reach them).
   *
   * Web: supabase-js redirects the page to Google and back; on return,
   * `detectSessionInUrl` (set for web in supabase.ts) consumes the session
   * from the URL and onAuthStateChange flips the gate. The page navigates
   * away, so there's nothing to await here.
   *
   * Native (Expo Go / a device build) needs an app URL scheme +
   * expo-web-browser to capture the redirect — that's a follow-up; on
   * native this throws a clear message so the button degrades gracefully
   * rather than hanging.
   *
   * NOTE: the redirect origin (e.g. http://localhost:8099, or the app's
   * production URL) must be in the Solela Supabase project's Auth →
   * URL Configuration → Redirect URLs allowlist, or Supabase rejects it.
   */
  async signInWithGoogle(): Promise<void> {
    if (Platform.OS !== "web") {
      throw new Error("Google sign-in is currently available on web only. Use email + password on device.");
    }
    const redirectTo =
      typeof window !== "undefined" ? window.location.origin : undefined;
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo },
    });
    if (error) throw error;
  }

  async signOut(): Promise<void> {
    await supabase.auth.signOut().catch(() => {});
    // Belt and suspenders — onAuthStateChange also fires SIGNED_OUT.
    this.apply(null);
  }

  private apply(session: Session | null) {
    this.session = session;
    this.setStatus(session ? "signed-in" : "signed-out");
  }

  private setStatus(s: AuthStatus) {
    this.status = s;
    this.listeners.forEach((fn) => fn());
  }
}

export const solelaAuth = new SolelaAuthStore();
