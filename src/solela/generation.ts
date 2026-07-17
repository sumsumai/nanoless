/**
 * Where screen generation is sourced from.
 *
 * When EXPO_PUBLIC_SOLELA_API_URL is set (e.g. https://app.solela.ai/api/
 * nanoless/v1), generation routes through Solela's authenticated proxy:
 * the request carries the signed-in user's Supabase token, and Solela
 * supplies the upstream key — so the user needs no Cerebras key of their
 * own. When it's unset, the app falls back to the original BYOK Cerebras
 * path, keeping non-Solela / dev builds working unchanged.
 *
 * Both endpoints are OpenAI-compatible chat-completions, so stream.ts
 * only varies the base URL, the bearer, and the on-401 recovery.
 */
import { CEREBRAS_BASE_URL, cerebrasKey } from "../config";
import { solelaAuth } from "./auth";

const SOLELA_API_URL = process.env.EXPO_PUBLIC_SOLELA_API_URL?.replace(/\/$/, "");

/** True when generation routes through Solela — the app then needs no
 * Cerebras key, so the shell must not show the BYOK KeyGate. */
export const SOLELA_GENERATION_ENABLED = Boolean(SOLELA_API_URL);

export interface GenerationSource {
  /** OpenAI-compatible base; `${baseUrl}/chat/completions` is called. */
  baseUrl: string;
  /** Bearer for the request, or null when no credential is available. */
  token: string | null;
  /** Called on a 401/403 so the shell can prompt for re-auth / a new key. */
  onRejected: () => void;
  /** Human-facing hint when `token` is null. */
  missingCredentialMessage: string;
}

export function resolveGenerationSource(): GenerationSource {
  if (SOLELA_API_URL) {
    return {
      baseUrl: SOLELA_API_URL,
      token: solelaAuth.getAccessToken(),
      // 401 from Solela means the session is gone/expired — drop it so
      // the AuthGate re-shows the Solela login.
      onRejected: () => {
        void solelaAuth.signOut();
      },
      missingCredentialMessage: "Sign in to Solela to generate screens.",
    };
  }

  const key = cerebrasKey.get();
  return {
    baseUrl: CEREBRAS_BASE_URL,
    token: key,
    onRejected: () => {
      if (key) cerebrasKey.markRejected(key);
    },
    missingCredentialMessage: "No Cerebras API key set",
  };
}
