import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Alert, Platform, KeyboardAvoidingView, ScrollView,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';

type Mode = 'appwrite' | 'local';

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { login, loginLocally } = useAuth();
  const [mode, setMode] = useState<Mode>('appwrite');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [appwriteError, setAppwriteError] = useState('');

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const handleAppwriteLogin = async () => {
    if (!email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please enter your email and password.');
      return;
    }
    setIsLoading(true);
    setAppwriteError('');
    try {
      await login(email.trim(), password);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } catch (err: unknown) {
      console.error('Login error:', err);
      const raw = err instanceof Error ? err.message : String(err);
      const isCors = raw.includes('CORS') || raw.includes('Network') || raw.includes('fetch') || raw.includes('Invalid Origin');
      if (isCors || raw.includes('Invalid Origin')) {
        setAppwriteError(
          'Appwrite blocked the request. Add "host.exp.exponent" as an Android platform in your Appwrite Console, or use local mode below.'
        );
      } else {
        setAppwriteError(raw || 'Login failed. Check your email and password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleLocalLogin = async () => {
    setIsLoading(true);
    try {
      await loginLocally(name.trim() || 'You', email.trim() || 'local@atlas.app');
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.replace('/(tabs)');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1 }}>
        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingTop: topPad + 32, paddingBottom: 40 }]}
          keyboardShouldPersistTaps="handled"
        >
          {/* Logo */}
          <View style={styles.brand}>
            <View style={[styles.logoCircle, { backgroundColor: colors.primary }]}>
              <Text style={[styles.logoText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <Text style={[styles.appName, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>Atlas</Text>
            <Text style={[styles.tagline, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
              Your personal intelligence system
            </Text>
          </View>

          {/* Mode toggle */}
          <View style={[styles.modeTabs, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Pressable
              onPress={() => { setMode('appwrite'); setAppwriteError(''); }}
              style={[styles.modeTab, mode === 'appwrite' && { backgroundColor: colors.primary, borderRadius: 8 }]}
            >
              <Text style={[styles.modeTabText, {
                color: mode === 'appwrite' ? colors.primaryForeground : colors.mutedForeground,
                fontFamily: mode === 'appwrite' ? 'Inter_600SemiBold' : 'Inter_400Regular',
              }]}>
                Appwrite account
              </Text>
            </Pressable>
            <Pressable
              onPress={() => { setMode('local'); setAppwriteError(''); }}
              style={[styles.modeTab, mode === 'local' && { backgroundColor: colors.primary, borderRadius: 8 }]}
            >
              <Text style={[styles.modeTabText, {
                color: mode === 'local' ? colors.primaryForeground : colors.mutedForeground,
                fontFamily: mode === 'local' ? 'Inter_600SemiBold' : 'Inter_400Regular',
              }]}>
                Local (no account)
              </Text>
            </Pressable>
          </View>

          {mode === 'appwrite' ? (
            <View style={styles.form}>
              {appwriteError ? (
                <View style={[styles.errorBox, { backgroundColor: colors.destructive + '15', borderColor: colors.destructive + '40' }]}>
                  <Text style={[styles.errorText, { color: colors.destructive, fontFamily: 'Inter_400Regular' }]}>
                    {appwriteError}
                  </Text>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Email</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="you@example.com"
                  placeholderTextColor={colors.mutedForeground}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, fontFamily: 'Inter_400Regular' }]}
                />
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Password</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="••••••••"
                  placeholderTextColor={colors.mutedForeground}
                  secureTextEntry
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, fontFamily: 'Inter_400Regular' }]}
                />
              </View>

              <Pressable
                onPress={handleAppwriteLogin}
                disabled={isLoading}
                style={({ pressed }) => [styles.btn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
              >
                {isLoading
                  ? <ActivityIndicator color={colors.primaryForeground} />
                  : <Text style={[styles.btnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>Sign in</Text>
                }
              </Pressable>

              <Pressable onPress={() => router.push('/(auth)/register')} style={styles.switchLink}>
                <Text style={[styles.switchText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
                  No account?{' '}
                  <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>Create one</Text>
                </Text>
              </Pressable>

              <View style={[styles.divider, { borderTopColor: colors.border }]} />

              <Pressable
                onPress={() => setMode('local')}
                style={[styles.localBtn, { borderColor: colors.border }]}
              >
                <Text style={[styles.localBtnText, { color: colors.mutedForeground, fontFamily: 'Inter_500Medium' }]}>
                  Continue without account (local only)
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.form}>
              <View style={[styles.localInfo, { backgroundColor: colors.surface, borderRadius: colors.radius }]}>
                <Text style={[styles.localInfoTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
                  Local mode
                </Text>
                <Text style={[styles.localInfoText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
                  Everything is saved on this device only. No account needed. You can switch to Appwrite later.
                </Text>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Your name</Text>
                <TextInput
                  value={name}
                  onChangeText={setName}
                  placeholder="Jordan"
                  placeholderTextColor={colors.mutedForeground}
                  autoCapitalize="words"
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, fontFamily: 'Inter_400Regular' }]}
                />
              </View>

              <Pressable
                onPress={handleLocalLogin}
                disabled={isLoading}
                style={({ pressed }) => [styles.btn, { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 }]}
              >
                {isLoading
                  ? <ActivityIndicator color={colors.primaryForeground} />
                  : <Text style={[styles.btnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                      Start using Atlas
                    </Text>
                }
              </Pressable>

              <Pressable onPress={() => setMode('appwrite')} style={styles.switchLink}>
                <Text style={[styles.switchText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
                  Have an Appwrite account?{' '}
                  <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>Sign in</Text>
                </Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  scroll: { flexGrow: 1, paddingHorizontal: 24, alignItems: 'stretch' },
  brand: { alignItems: 'center', marginBottom: 32, gap: 8 },
  logoCircle: { width: 72, height: 72, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  logoText: { fontSize: 36, fontFamily: 'Inter_700Bold' },
  appName: { fontSize: 28, letterSpacing: -0.5 },
  tagline: { fontSize: 15, textAlign: 'center' },
  modeTabs: {
    flexDirection: 'row',
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
    marginBottom: 24,
    gap: 4,
  },
  modeTab: { flex: 1, paddingVertical: 9, alignItems: 'center' },
  modeTabText: { fontSize: 13 },
  form: { gap: 16 },
  errorBox: { borderRadius: 10, borderWidth: 1, padding: 12 },
  errorText: { fontSize: 13, lineHeight: 18 },
  fieldGroup: { gap: 6 },
  label: { fontSize: 13, fontFamily: 'Inter_500Medium', letterSpacing: 0.2 },
  input: { height: 50, borderRadius: 12, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  btn: { height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  btnText: { fontSize: 16 },
  switchLink: { alignItems: 'center', paddingVertical: 2 },
  switchText: { fontSize: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, marginVertical: 4 },
  localBtn: { height: 46, borderRadius: 12, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  localBtnText: { fontSize: 14 },
  localInfo: { padding: 14, gap: 6 },
  localInfoTitle: { fontSize: 15 },
  localInfoText: { fontSize: 14, lineHeight: 20 },
});
