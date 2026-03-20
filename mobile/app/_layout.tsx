// app/_layout.tsx — Root layout
import React, { useEffect } from 'react';
import { View, ActivityIndicator, StyleSheet, Platform } from 'react-native';
import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import Constants from 'expo-constants';
import { useAuthStore } from '../src/store/authStore';

// Conditional Stripe import (not available on web)
let StripeProvider: any = ({ children }: any) => children;
if (Platform.OS !== 'web') {
  try {
    const stripe = require('@stripe/stripe-react-native');
    StripeProvider = stripe.StripeProvider;
  } catch {
    // Stripe native not installed — use passthrough
  }
}

function AuthGuard({ children }: { children: React.ReactNode }) {
  const { isAuthenticated, isLoading } = useAuthStore();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (isLoading) return;

    const inAuthFlow = segments[0] === 'login' || segments[0] === 'register' || segments[0] === undefined;

    if (!isAuthenticated && !inAuthFlow) {
      // Not logged in and trying to access protected route
      router.replace('/');
    } else if (isAuthenticated && inAuthFlow && segments[0] !== 'profile-setup') {
      // Logged in but on auth screen — redirect to main app
      router.replace('/(tabs)/events');
    }
  }, [isAuthenticated, isLoading, segments]);

  if (isLoading) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator size="large" color="#E94560" />
      </View>
    );
  }

  return <>{children}</>;
}

export default function RootLayout() {
  const { loadSession } = useAuthStore();
  const publishableKey = Constants.expoConfig?.extra?.stripePublishableKey || '';

  useEffect(() => {
    loadSession();
  }, []);

  return (
    <StripeProvider publishableKey={publishableKey}>
      <AuthGuard>
        <StatusBar style="dark" />
        <Stack screenOptions={{ headerShown: false }}>
          <Stack.Screen name="index" />
          <Stack.Screen name="login" />
          <Stack.Screen name="register" />
          <Stack.Screen name="profile-setup" />
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="event/[id]" options={{ presentation: 'card' }} />
          <Stack.Screen name="booking/[id]" options={{ presentation: 'card' }} />
        </Stack>
      </AuthGuard>
    </StripeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
});
