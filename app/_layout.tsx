import { LockGate } from '../lib/lock';
import { useEffect } from 'react';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { StoreProvider } from '../lib/store';

export default function RootLayout() {

  return (
    <LockGate><StoreProvider>
      <Stack screenOptions={{ headerShown: false }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="statistiques" />
        <Stack.Screen name="+not-found" />
      </Stack>
      <StatusBar style="auto" />
    </StoreProvider></LockGate>
  );
}
