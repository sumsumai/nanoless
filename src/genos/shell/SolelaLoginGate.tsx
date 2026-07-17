/**
 * Sign-in gate. Nanoless is unlocked by a Solela account — the user
 * signs in with the same email/password they use on solela.ai, and the
 * session is what PR 2 will use to authorize AI generation. Styled to
 * match KeyGate (the BYOK gate this sits in front of).
 *
 * Email/password only for now; Google sign-in on solela.ai needs an
 * OAuth redirect scheme + Supabase allowlist entry and lands in a
 * follow-up. Accounts created with Google therefore can't sign in here
 * yet — see the PR notes.
 */
import React, { useState } from "react";
import { ActivityIndicator, Linking, Pressable, Text, TextInput, View } from "react-native";

import { solelaAuth } from "../../solela/auth";
import { isSolelaConfigured } from "../../solela/supabase";
import { useCds } from "../theme";

const ACCENT = "#F26A45"; // Solela coral

export function SolelaLoginGate() {
  const t = useCds();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const valid = email.trim().includes("@") && password.length >= 6;

  const signIn = async () => {
    if (!valid || busy) return;
    setBusy(true);
    setError(null);
    try {
      await solelaAuth.signInWithPassword(email, password);
      // On success onAuthStateChange flips the gate away; nothing to do.
    } catch (e) {
      setError(e instanceof Error ? e.message : "Sign-in failed. Please try again.");
      setBusy(false);
    }
  };

  const signInGoogle = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      // On web this navigates the page to Google and returns; the gate
      // flips on redirect back, so there's nothing more to do here.
      await solelaAuth.signInWithGoogle();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Google sign-in failed.");
      setBusy(false);
    }
  };

  return (
    <View
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 100,
        backgroundColor: t.bg,
        alignItems: "center",
        justifyContent: "center",
        padding: 28,
        gap: 14,
      }}
    >
      <Text style={{ fontSize: 30, fontWeight: "800", color: t.ink, letterSpacing: -0.5 }}>
        Sign in to Solela
      </Text>
      <Text style={{ fontSize: 14, color: t.ink2, textAlign: "center", maxWidth: 320 }}>
        Nanoless runs on your Solela account. Use the same email and password you use at
        solela.ai.
      </Text>

      {!isSolelaConfigured && (
        <Text style={{ fontSize: 13, color: t.red, textAlign: "center", maxWidth: 320 }}>
          This build is missing Solela configuration (EXPO_PUBLIC_SUPABASE_URL /
          EXPO_PUBLIC_SUPABASE_ANON_KEY).
        </Text>
      )}

      {error && (
        <Text style={{ fontSize: 13, color: t.red, textAlign: "center", maxWidth: 320 }}>
          {error}
        </Text>
      )}

      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="you@example.com"
        placeholderTextColor={t.ink3}
        autoCapitalize="none"
        autoCorrect={false}
        keyboardType="email-address"
        textContentType="emailAddress"
        editable={isSolelaConfigured && !busy}
        style={inputStyle(t)}
      />

      <TextInput
        value={password}
        onChangeText={setPassword}
        placeholder="Password"
        placeholderTextColor={t.ink3}
        autoCapitalize="none"
        autoCorrect={false}
        secureTextEntry
        textContentType="password"
        editable={isSolelaConfigured && !busy}
        onSubmitEditing={signIn}
        style={inputStyle(t)}
      />

      <Pressable
        onPress={signIn}
        disabled={!valid || busy || !isSolelaConfigured}
        style={({ pressed }) => ({
          flexDirection: "row",
          alignItems: "center",
          gap: 8,
          paddingVertical: 12,
          paddingHorizontal: 36,
          borderRadius: 22,
          backgroundColor: ACCENT,
          opacity: !valid || busy || !isSolelaConfigured ? 0.4 : pressed ? 0.8 : 1,
        })}
      >
        {busy && <ActivityIndicator size="small" color="#fff" />}
        <Text style={{ color: "#fff", fontSize: 15, fontWeight: "600" }}>
          {busy ? "Signing in…" : "Sign in"}
        </Text>
      </Pressable>

      <Text style={{ fontSize: 12, color: t.ink3 }}>or</Text>

      <Pressable
        onPress={signInGoogle}
        disabled={busy || !isSolelaConfigured}
        style={({ pressed }) => ({
          width: "100%",
          maxWidth: 360,
          alignItems: "center",
          paddingVertical: 12,
          borderRadius: 22,
          borderWidth: 1,
          borderColor: t.sep,
          backgroundColor: t.group,
          opacity: busy || !isSolelaConfigured ? 0.4 : pressed ? 0.8 : 1,
        })}
      >
        <Text style={{ color: t.ink, fontSize: 15, fontWeight: "600" }}>
          Continue with Google
        </Text>
      </Pressable>

      <Pressable onPress={() => Linking.openURL("https://app.solela.ai").catch(() => {})}>
        <Text style={{ fontSize: 13, color: t.tint }}>
          No account yet? Create one at solela.ai
        </Text>
      </Pressable>
    </View>
  );
}

function inputStyle(t: ReturnType<typeof useCds>) {
  return {
    width: "100%" as const,
    maxWidth: 360,
    borderWidth: 1,
    borderColor: t.sep,
    backgroundColor: t.group,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 14,
    fontSize: 14,
    color: t.ink,
  };
}
