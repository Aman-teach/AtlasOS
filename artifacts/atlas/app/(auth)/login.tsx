import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Alert, Platform, KeyboardAvoidingView, ScrollView,
  useWindowDimensions
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';
import { Fonts, UI } from '@/constants/theme';

export default function LoginScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { login } = useAuth();
  
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [appwriteError, setAppwriteError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const topPad = Platform.OS === 'web' ? 67 : Math.max(insets.top, 40);
  const isWide = width > 768;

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
      if (raw.includes('CORS') || raw.includes('Network') || raw.includes('fetch') || raw.includes('Invalid Origin')) {
        setAppwriteError('Appwrite blocked the request. Please check your network connection.');
      } else {
        setAppwriteError(raw || 'Login failed. Check your email and password.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center' }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          
          <View style={[
            styles.card, 
            { 
              backgroundColor: colors.background, // Clean background, no card shadow unless requested
              paddingTop: topPad + 40,
              width: isWide ? 460 : '100%',
            }
          ]}>
            
            <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.header}>
              <Text style={[styles.title, { color: colors.foreground }]}>Login</Text>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(200).springify()} style={styles.form}>
              {appwriteError ? (
                <View style={[styles.errorBox, { backgroundColor: colors.destructive + '10', borderColor: colors.destructive + '30' }]}>
                  <Text style={[styles.errorText, { color: colors.destructive }]}>
                    {appwriteError}
                  </Text>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.foreground }]}>Email</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Email"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: colors.foreground }]}>Password</Text>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                  <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={15} style={styles.rightIcon}>
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={colors.mutedForeground} />
                  </Pressable>
                </View>
                <Pressable onPress={() => {}} style={styles.forgotBtn}>
                  <Text style={[styles.forgotText, { color: colors.destructive }]}>Forgot Password?</Text>
                </Pressable>
              </View>

              <Pressable
                onPress={handleAppwriteLogin}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.btn, 
                  { 
                    backgroundColor: colors.primary, 
                    opacity: pressed || isLoading ? 0.8 : 1
                  }
                ]}
              >
                {isLoading
                  ? <ActivityIndicator color={colors.primaryForeground} />
                  : <Text style={[styles.btnText, { color: colors.primaryForeground }]}>Sign in</Text>
                }
              </Pressable>

              <View style={styles.footerContainer}>
                <Text style={[styles.termsText, { color: colors.mutedForeground }]}>
                  By signing in, you are indicating that you have read and agree to the <Text style={{ textDecorationLine: 'underline' }}>Terms of Service</Text> and <Text style={{ textDecorationLine: 'underline' }}>Privacy Policy</Text>
                </Text>
              </View>

              <View style={styles.registerContainer}>
                <Text style={[styles.switchText, { color: colors.mutedForeground }]}>
                  Don't have an account?{' '}
                </Text>
                <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={10}>
                  <Text style={[styles.switchTextAction, { color: colors.destructive }]}>Sign up</Text>
                </Pressable>
              </View>

            </Animated.View>
          </View>

        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    alignItems: 'center', 
  },
  card: {
    paddingHorizontal: 32,
    paddingBottom: 48,
    alignItems: 'stretch',
  },
  header: { 
    alignItems: 'center', 
    marginBottom: 40, 
  },
  title: { 
    fontSize: 28, 
    fontFamily: Fonts.Heading.bold,
    letterSpacing: -0.5,
  },
  form: { 
    gap: 20 
  },
  errorBox: { 
    borderRadius: 8, 
    borderWidth: 1, 
    padding: 12,
    marginBottom: 4,
  },
  errorText: { 
    fontSize: 13, 
    fontFamily: Fonts.Body.medium,
    lineHeight: 18,
    textAlign: 'center',
  },
  fieldGroup: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: Fonts.Body.semiBold,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 48,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
  },
  input: { 
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.Body.regular,
    height: '100%',
  },
  rightIcon: {
    marginLeft: 8,
  },
  forgotBtn: {
    alignSelf: 'flex-end',
    marginTop: 4,
  },
  forgotText: {
    fontSize: 13,
    fontFamily: Fonts.Body.medium,
  },
  btn: { 
    height: 48, 
    borderRadius: 8, 
    alignItems: 'center', 
    justifyContent: 'center',
    marginTop: 12,
  },
  btnText: { 
    fontSize: 16, 
    fontFamily: Fonts.Body.medium,
  },
  footerContainer: {
    marginTop: 16,
    paddingHorizontal: 16,
  },
  termsText: {
    fontSize: 12,
    fontFamily: Fonts.Body.regular,
    textAlign: 'center',
    lineHeight: 18,
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 16,
  },
  switchText: { 
    fontSize: 14, 
    fontFamily: Fonts.Body.regular 
  },
  switchTextAction: {
    fontSize: 14,
    fontFamily: Fonts.Body.semiBold,
  }
});
