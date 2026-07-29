import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  ActivityIndicator, Alert, Platform, KeyboardAvoidingView, ScrollView,
  useWindowDimensions
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '@/context/AuthContext';
import { useColors } from '@/hooks/useColors';
import * as Haptics from 'expo-haptics';
import Animated, { FadeInDown, FadeInUp, FadeIn } from 'react-native-reanimated';
import { Ionicons } from '@expo/vector-icons';

export default function RegisterScreen() {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { register } = useAuth();
  const colors = useColors();
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeatPassword, setRepeatPassword] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [appwriteError, setAppwriteError] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const isWide = width > 768;
  const bgColor = '#F4F1EA'; // aesthetic beige

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      Alert.alert('Missing fields', 'Please fill in all fields.');
      return;
    }
    if (password.length < 8) {
      Alert.alert('Password too short', 'Use at least 8 characters.');
      return;
    }
    if (password !== repeatPassword) {
      Alert.alert('Passwords do not match', 'Please ensure both passwords are the same.');
      return;
    }
    setIsLoading(true);
    setAppwriteError('');
    try {
      await register(email.trim(), password, name.trim());
      if (Platform.OS !== 'web') {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      router.replace('/(tabs)');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Registration failed.';
      setAppwriteError(msg);
    } finally {
      setIsLoading(false);
    }
  };

  const getContainerStyle = (field: string) => [
    styles.inputContainer,
    focusedField === field && {
      borderColor: colors.primary,
      backgroundColor: '#ffffff',
      borderWidth: 1.5,
    }
  ];

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={{ flex: 1, backgroundColor: bgColor }}>
      <View style={[styles.mainContainer, { flexDirection: isWide ? 'row' : 'column', backgroundColor: bgColor }]}>
        
        {/* Left Side: Form */}
        <View style={[styles.leftColumn, { paddingTop: isWide ? 40 : Math.max(insets.top, 40), backgroundColor: bgColor }]}>
          <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            
            <View style={styles.formWrapper}>
              
              <Animated.View entering={FadeIn.duration(500)} style={styles.brandContainer}>
                <Ionicons name="aperture" size={36} color={colors.primary} />
              </Animated.View>

              <Animated.View entering={FadeInDown.delay(100).springify().damping(20)} style={styles.header}>
                <Text style={styles.title}>System Boot Sequence</Text>
                <Text style={styles.subtitle}>Build your command center and take control of your time.</Text>
              </Animated.View>

              <Animated.View entering={FadeInUp.delay(200).springify().damping(20)} style={styles.form}>
                {appwriteError ? (
                  <View style={[styles.errorBox, { backgroundColor: 'rgba(255, 0, 0, 0.05)', borderColor: 'rgba(255, 0, 0, 0.1)' }]}>
                    <Text style={[styles.errorText, { color: '#dc2626' }]}>
                      {appwriteError}
                    </Text>
                  </View>
                ) : null}

                <View style={styles.fieldGroup}>
                  <View style={getContainerStyle('name')}>
                    <TextInput
                      value={name}
                      onChangeText={setName}
                      onFocus={() => setFocusedField('name')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Full name"
                      placeholderTextColor="rgba(0, 0, 0, 0.4)"
                      autoCapitalize="words"
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <View style={getContainerStyle('email')}>
                    <TextInput
                      value={email}
                      onChangeText={setEmail}
                      onFocus={() => setFocusedField('email')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Email address"
                      placeholderTextColor="rgba(0, 0, 0, 0.4)"
                      keyboardType="email-address"
                      autoCapitalize="none"
                      autoCorrect={false}
                      style={styles.input}
                    />
                  </View>
                </View>

                <View style={styles.fieldGroup}>
                  <View style={getContainerStyle('password')}>
                    <TextInput
                      value={password}
                      onChangeText={setPassword}
                      onFocus={() => setFocusedField('password')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Create a password"
                      placeholderTextColor="rgba(0, 0, 0, 0.4)"
                      secureTextEntry={!showPassword}
                      style={styles.input}
                    />
                    <Pressable onPress={() => setShowPassword(!showPassword)} hitSlop={15} style={styles.rightIcon}>
                      <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color="rgba(0, 0, 0, 0.4)" />
                    </Pressable>
                  </View>
                </View>
                
                <View style={styles.fieldGroup}>
                  <View style={getContainerStyle('repeatPassword')}>
                    <TextInput
                      value={repeatPassword}
                      onChangeText={setRepeatPassword}
                      onFocus={() => setFocusedField('repeatPassword')}
                      onBlur={() => setFocusedField(null)}
                      placeholder="Confirm password"
                      placeholderTextColor="rgba(0, 0, 0, 0.4)"
                      secureTextEntry={!showPassword} // Use same toggle state as above for simplicity
                      style={styles.input}
                    />
                  </View>
                </View>

                <Pressable
                  onPress={handleRegister}
                  disabled={isLoading}
                  style={({ pressed }) => [
                    styles.btn, 
                    { 
                      backgroundColor: colors.primary,
                      transform: [{ scale: pressed ? 0.98 : 1 }],
                      opacity: isLoading ? 0.8 : 1
                    }
                  ]}
                >
                  {isLoading
                    ? <ActivityIndicator color="#ffffff" />
                    : <Text style={[styles.btnText, { color: '#ffffff' }]}>Initialize Atlas</Text>
                  }
                </Pressable>

                <View style={styles.registerContainer}>
                  <Text style={styles.switchText}>Already have an account? </Text>
                  <Pressable onPress={() => router.back()} hitSlop={10}>
                    <Text style={[styles.switchTextAction, { color: colors.primary }]}>Log in here</Text>
                  </Pressable>
                </View>
              </Animated.View>
            </View>
            
            <View style={styles.footerLinks}>
              <Text style={styles.footerText}>Help   ·   Terms   ·   Privacy</Text>
            </View>

          </ScrollView>
        </View>

        {/* Right Side: Image */}
        {isWide && (
          <View style={[styles.rightColumn, { backgroundColor: bgColor }]}>
             <Image 
               source={require('../../assets/images/auth_bg.jpg')} 
               style={styles.bgImage} 
               contentFit="cover" 
             />
          </View>
        )}

      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  mainContainer: {
    flex: 1,
  },
  leftColumn: {
    flex: 1,
  },
  rightColumn: {
    flex: 1.2,
    padding: 64,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 40,
  },
  formWrapper: {
    flex: 1,
    width: '100%',
    maxWidth: 340,
    justifyContent: 'center',
    paddingVertical: 40,
  },
  brandContainer: {
    alignItems: 'flex-start',
    marginBottom: 24,
  },
  header: { 
    alignItems: 'flex-start',
    marginBottom: 40, 
  },
  title: { 
    fontSize: 36, 
    fontFamily: 'Inter_400Regular',
    color: '#111827',
    letterSpacing: -1,
    marginBottom: 8,
    textAlign: 'left',
  },
  subtitle: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: '#6b7280',
    textAlign: 'left',
    lineHeight: 22,
  },
  form: { 
    gap: 16 
  },
  errorBox: { 
    borderRadius: 8, 
    borderWidth: 1, 
    padding: 12,
    marginBottom: 4,
  },
  errorText: { 
    fontSize: 14, 
    fontFamily: 'Inter_500Medium',
    lineHeight: 20,
  },
  fieldGroup: {
    width: '100%',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 52,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.1)',
    backgroundColor: 'rgba(0, 0, 0, 0.03)',
    paddingHorizontal: 16,
  },
  input: { 
    flex: 1,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: '#111827',
    height: '100%',
    outlineStyle: 'none',
  } as any,
  rightIcon: {
    marginLeft: 12,
  },
  btn: { 
    height: 52, 
    borderRadius: 10, 
    alignItems: 'center', 
    justifyContent: 'center',
    marginTop: 8,
  },
  btnText: { 
    fontSize: 15, 
    fontFamily: 'Inter_600SemiBold',
  },
  registerContainer: {
    flexDirection: 'row',
    justifyContent: 'flex-start',
    alignItems: 'center',
    marginTop: 16,
  },
  switchText: { 
    fontSize: 14, 
    fontFamily: 'Inter_400Regular',
    color: '#6b7280',
  },
  switchTextAction: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  footerLinks: {
    marginTop: 40,
    alignItems: 'center',
  },
  footerText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: '#9ca3af',
    letterSpacing: 0.5,
  },
  bgImage: {
    flex: 1,
    width: '100%',
    height: '100%',
    borderRadius: 32,
  }
});
