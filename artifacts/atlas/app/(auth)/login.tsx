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
        contentContainerStyle={{ flexGrow: 1 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          
          <View style={[
            styles.card, 
            { 
              backgroundColor: isWide ? colors.card : 'transparent',
              borderColor: isWide ? colors.border : 'transparent',
              paddingTop: topPad + (isWide ? 20 : 0),
              width: isWide ? 420 : '100%',
              borderRadius: isWide ? 24 : 0,
            },
            isWide && UI.shadow.card
          ]}>
            
            <Animated.View entering={FadeInDown.delay(100).springify()} style={styles.brand}>
              <Image 
                source={require('../../assets/images/atlas-logo.jpg')} 
                style={styles.logoImage} 
                contentFit="contain"
              />
              
              <Text style={[styles.welcomeText, { color: colors.foreground }]}>I am waiting for you to come back</Text>
              <Text style={[styles.tagline, { color: colors.mutedForeground }]}>
                Sign in to your intelligence system
              </Text>
            </Animated.View>

            <Animated.View entering={FadeInUp.delay(300).springify()} style={styles.form}>
              {appwriteError ? (
                <View style={[styles.errorBox, { backgroundColor: colors.destructive + '10', borderColor: colors.destructive + '30' }]}>
                  <Text style={[styles.errorText, { color: colors.destructive }]}>
                    {appwriteError}
                  </Text>
                </View>
              ) : null}

              <View style={styles.inputWrapper}>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Ionicons name="mail-outline" size={18} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    value={email}
                    onChangeText={setEmail}
                    placeholder="Email address"
                    placeholderTextColor={colors.mutedForeground}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                </View>
              </View>

              <View style={styles.inputWrapper}>
                <View style={[styles.inputContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
                  <Ionicons name="lock-closed-outline" size={18} color={colors.mutedForeground} style={styles.inputIcon} />
                  <TextInput
                    value={password}
                    onChangeText={setPassword}
                    placeholder="Password"
                    placeholderTextColor={colors.mutedForeground}
                    secureTextEntry={!showPassword}
                    style={[styles.input, { color: colors.foreground }]}
                  />
                  <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={15}>
                    <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={18} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              </View>

              <Pressable
                onPress={handleAppwriteLogin}
                disabled={isLoading}
                style={({ pressed }) => [
                  styles.btn, 
                  { 
                    backgroundColor: '#638A57', 
                    transform: [{ scale: pressed ? 0.98 : 1 }],
                    opacity: isLoading ? 0.7 : 1
                  }
                ]}
              >
                {isLoading
                  ? <ActivityIndicator color="#fff" />
                  : <Text style={[styles.btnText, { color: '#fff' }]}>Sign In</Text>
                }
              </Pressable>

              <View style={styles.registerContainer}>
                <Text style={[styles.switchText, { color: colors.mutedForeground }]}>
                  New to Atlas?{' '}
                </Text>
                <Pressable onPress={() => router.push('/(auth)/register')} hitSlop={10}>
                  <Text style={[styles.switchTextAction, { color: '#638A57' }]}>Create an account</Text>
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
    justifyContent: 'center',
    minHeight: '100%',
  },
  card: {
    paddingHorizontal: 32,
    paddingBottom: 48,
    borderWidth: Platform.OS === 'web' ? 1 : 0,
    alignItems: 'stretch',
  },
  brand: { 
    alignItems: 'center', 
    marginBottom: 40, 
    marginTop: 20 
  },
  logoImage: {
    width: 80,
    height: 80,
    borderRadius: 20,
    marginBottom: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.1,
    shadowRadius: 16,
    elevation: 8,
  },
  welcomeText: { 
    fontSize: 26, 
    fontFamily: Fonts.Heading.regular,
    letterSpacing: -0.5,
    marginBottom: 8,
  },
  tagline: { 
    fontSize: 14, 
    fontFamily: Fonts.Body.regular,
    textAlign: 'center' 
  },
  form: { 
    gap: 16 
  },
  errorBox: { 
    borderRadius: 12, 
    borderWidth: 1, 
    padding: 14,
    marginBottom: 8,
  },
  errorText: { 
    fontSize: 13, 
    fontFamily: Fonts.Body.medium,
    lineHeight: 18,
    textAlign: 'center',
  },
  inputWrapper: {
    gap: 8,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
  },
  inputIcon: {
    marginRight: 12,
    opacity: 0.7,
  },
  input: { 
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.Body.regular,
    height: '100%',
  },
  btn: { 
    height: 52, 
    borderRadius: 12, 
    alignItems: 'center', 
    justifyContent: 'center',
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 2,
  },
  btnText: { 
    fontSize: 15, 
    fontFamily: Fonts.Body.semiBold,
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 20,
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
