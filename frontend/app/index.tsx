import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import * as Linking from 'expo-linking';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '../src/stores/authStore';
import { colors, spacing, borderRadius, typography } from '../src/constants/theme';

const BACKEND_URL = process.env.EXPO_PUBLIC_BACKEND_URL || '';

export default function IndexScreen() {
  const router = useRouter();
  const { isAuthenticated, user, login, isLoading } = useAuthStore();
  const [authLoading, setAuthLoading] = useState(false);

  useEffect(() => {
    // Handle deep link for auth callback
    const handleUrl = async (url: string) => {
      const sessionId = extractSessionId(url);
      if (sessionId) {
        try {
          setAuthLoading(true);
          await login(sessionId);
        } catch (error) {
          console.error('Auth error:', error);
        } finally {
          setAuthLoading(false);
        }
      }
    };

    // Check initial URL (cold start)
    Linking.getInitialURL().then((url) => {
      if (url) handleUrl(url);
    });

    // Listen for URL changes
    const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url));

    // Web: Check hash on mount
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      const hash = window.location.hash;
      if (hash.includes('session_id=')) {
        const sessionId = hash.split('session_id=')[1]?.split('&')[0];
        if (sessionId) {
          handleUrl(`dummy#session_id=${sessionId}`);
          // Clean URL
          window.history.replaceState(null, '', window.location.pathname);
        }
      }
    }

    return () => subscription.remove();
  }, []);

  useEffect(() => {
    if (isAuthenticated && user) {
      if (user.onboarding_completed) {
        router.replace('/(tabs)');
      } else {
        router.replace('/onboarding');
      }
    }
  }, [isAuthenticated, user]);

  const extractSessionId = (url: string): string | null => {
    if (url.includes('#session_id=')) {
      return url.split('#session_id=')[1]?.split('&')[0] || null;
    }
    if (url.includes('?session_id=')) {
      return url.split('?session_id=')[1]?.split('&')[0] || null;
    }
    return null;
  };

  const handleGoogleLogin = async () => {
    const redirectUrl =
      Platform.OS === 'web'
        ? `${BACKEND_URL}/`
        : Linking.createURL('/');
    
    const authUrl = `https://auth.emergentagent.com/?redirect=${encodeURIComponent(redirectUrl)}`;
    
    if (Platform.OS === 'web') {
      window.location.href = authUrl;
    } else {
      try {
        const result = await WebBrowser.openAuthSessionAsync(authUrl, redirectUrl);
        if (result.type === 'success' && result.url) {
          const sessionId = extractSessionId(result.url);
          if (sessionId) {
            setAuthLoading(true);
            await login(sessionId);
            setAuthLoading(false);
          }
        }
      } catch (error) {
        console.error('Auth error:', error);
      }
    }
  };

  if (isLoading || authLoading) {
    return (
      <View style={styles.container}>
        <ActivityIndicator size="large" color={colors.primary} />
        <Text style={styles.loadingText}>Loading...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      {/* Logo */}
      <View style={styles.logoContainer}>
        <View style={styles.logoCircle}>
          <Ionicons name="body" size={48} color={colors.primary} />
        </View>
        <Text style={styles.title}>Athletic Insights</Text>
        <Text style={styles.subtitle}>AI-Powered Body Composition Analysis</Text>
      </View>

      {/* Features */}
      <View style={styles.featuresContainer}>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.featureText}>DXA-calibrated body fat estimation</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.featureText}>AI-powered coaching by Dr. Chen</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.featureText}>Track workouts & nutrition</Text>
        </View>
        <View style={styles.featureItem}>
          <Ionicons name="checkmark-circle" size={20} color={colors.success} />
          <Text style={styles.featureText}>Progress tracking & insights</Text>
        </View>
      </View>

      {/* Login Button */}
      <TouchableOpacity style={styles.googleButton} onPress={handleGoogleLogin}>
        <Ionicons name="logo-google" size={24} color="#FFFFFF" />
        <Text style={styles.googleButtonText}>Continue with Google</Text>
      </TouchableOpacity>

      <Text style={styles.disclaimer}>
        By continuing, you agree to our Terms of Service and Privacy Policy
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    paddingHorizontal: spacing.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loadingText: {
    color: colors.textSecondary,
    marginTop: spacing.md,
  },
  logoContainer: {
    alignItems: 'center',
    marginBottom: spacing.xl * 2,
  },
  logoCircle: {
    width: 100,
    height: 100,
    borderRadius: 50,
    backgroundColor: colors.primary + '20',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: spacing.lg,
  },
  title: {
    ...typography.h1,
    color: colors.textPrimary,
    fontSize: 28,
    marginBottom: spacing.sm,
  },
  subtitle: {
    ...typography.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  featuresContainer: {
    width: '100%',
    marginBottom: spacing.xl * 2,
  },
  featureItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    marginBottom: spacing.md,
  },
  featureText: {
    ...typography.body,
    color: colors.textPrimary,
  },
  googleButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: colors.primary,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.xl,
    borderRadius: borderRadius.md,
    width: '100%',
    gap: spacing.md,
  },
  googleButtonText: {
    ...typography.body,
    color: colors.textPrimary,
    fontWeight: '600',
  },
  disclaimer: {
    ...typography.caption,
    color: colors.textMuted,
    textAlign: 'center',
    marginTop: spacing.lg,
    paddingHorizontal: spacing.lg,
  },
});
