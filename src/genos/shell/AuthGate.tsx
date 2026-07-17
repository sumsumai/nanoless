/**
 * Gates the whole app on a Solela session. Children (GenOS) only mount
 * once signed in, so nothing behind the gate — including the Cerebras
 * KeyGate — renders for a signed-out user.
 *
 * Wrapping (rather than overlaying like KeyGate) is intentional: the app
 * shell and its stores shouldn't spin up until there's an authenticated
 * user, and PR 2's Solela-powered generation will assume a session
 * exists whenever GenOS is alive.
 */
import React, { useSyncExternalStore } from "react";
import { ActivityIndicator, View } from "react-native";

import { solelaAuth } from "../../solela/auth";
import { useCds } from "../theme";
import { SolelaLoginGate } from "./SolelaLoginGate";

export function AuthGate({ children }: { children: React.ReactNode }) {
  const status = useSyncExternalStore(solelaAuth.subscribe, solelaAuth.getStatus);
  const t = useCds();

  if (status === "loading") {
    return (
      <View style={{ flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: t.bg }}>
        <ActivityIndicator size="large" color={t.ink2} />
      </View>
    );
  }

  if (status === "signed-out") {
    return <SolelaLoginGate />;
  }

  return <>{children}</>;
}
