/**
 * Supabase client for "Sign in with Solela".
 *
 * Nanoless authenticates against the SAME Supabase project that powers
 * solela.ai, using the public anon key — so a user signs in with the
 * exact email/password they already use on Solela. Identity (the
 * Supabase user id) is what Solela's backend keys every agent off, so
 * this is genuine SSO, not a parallel account system.
 *
 * The anon key is public by design (it only permits what Supabase RLS
 * allows); it ships in the bundle like any other EXPO_PUBLIC_* value.
 */
import "react-native-url-polyfill/auto";

import AsyncStorage from "@react-native-async-storage/async-storage";
import { type SupportedStorage, createClient } from "@supabase/supabase-js";
import { AppState, Platform } from "react-native";

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY;

/** True when the build carries Supabase config. The login gate reads
 * this to show a helpful "not configured" message instead of failing at
 * the first sign-in attempt. */
export const isSolelaConfigured = Boolean(SUPABASE_URL && SUPABASE_ANON_KEY);

/**
 * Session storage: AsyncStorage on native, localStorage on web.
 *
 * Not SecureStore — a Supabase session (access + refresh JWT) routinely
 * exceeds SecureStore's 2048-byte per-value ceiling and would be
 * silently truncated. AsyncStorage is the adapter Supabase's own RN
 * guide uses. On web, `undefined` lets supabase-js fall back to
 * localStorage.
 */
const storage: SupportedStorage | undefined =
  Platform.OS === "web" ? undefined : AsyncStorage;

export const supabase = createClient(SUPABASE_URL ?? "", SUPABASE_ANON_KEY ?? "", {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    // No OAuth redirect to parse on native; on web, email/password
    // sign-in doesn't use a URL fragment either.
    detectSessionInUrl: Platform.OS === "web",
  },
});

/**
 * Supabase can't observe app foreground/background on its own. Per the
 * official Expo guide, pause token auto-refresh while backgrounded and
 * resume it on foreground so a returning user lands on a fresh session.
 */
if (Platform.OS !== "web") {
  AppState.addEventListener("change", (state) => {
    if (state === "active") supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
