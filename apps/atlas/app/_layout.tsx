import React, { useEffect } from 'react';
import { Platform, View, LogBox } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { KeyboardProvider } from 'react-native-keyboard-controller';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts as useInterFonts,
} from '@expo-google-fonts/inter';
import { Teko_400Regular, Teko_600SemiBold, useFonts as useTeko } from '@expo-google-fonts/teko';
import { InstrumentSerif_400Regular, useFonts as useInstrumentSerif } from '@expo-google-fonts/instrument-serif';
import { useFonts as useCustomFonts } from 'expo-font';
import { Stack, useRouter } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { AuthProvider } from '@/context/AuthContext';
import { AtlasProvider, useAtlas } from '@/context/AtlasContext';
import * as Notifications from 'expo-notifications';
import { initializeNotificationCategories } from '@/utils/notifications';
SplashScreen.preventAutoHideAsync();

LogBox.ignoreLogs([
  'expo-notifications: Android Push notifications (remote notifications) functionality provided by expo-notifications was removed from Expo Go'
]);

const queryClient = new QueryClient();

function NotificationHandler() {
  const response = Notifications.useLastNotificationResponse();
  const router = useRouter();
  const { completeTask } = useAtlas();

  useEffect(() => {
    if (response) {
      const actionId = response.actionIdentifier;
      const data = response.notification.request.content.data;
      
      if (actionId === 'start_focus' && data?.taskId) {
        router.push(`/focus/${data.taskId}`);
      } else if (actionId === 'mark_done' && data?.taskId) {
        completeTask(data.taskId as string);
      } else if (actionId === 'reflect_now') {
        router.push('/(tabs)/reflect');
      } else if (actionId === Notifications.DEFAULT_ACTION_IDENTIFIER) {
        // Just tapped the notification
        if (data?.taskId) router.push(`/task/${data.taskId}`);
      }
    }
  }, [response]);

  return null;
}

export default function RootLayout() {
  const [interLoaded, interError] = useInterFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const [switzerLoaded, switzerError] = useCustomFonts({
    'Switzer-Regular': require('../assets/fonts/Switzer-Regular.otf'),
    'Switzer-Medium': require('../assets/fonts/Switzer-Medium.otf'),
    'Switzer-SemiBold': require('../assets/fonts/Switzer-Semibold.otf'),
    'Switzer-Bold': require('../assets/fonts/Switzer-Bold.otf'),
  });

  const [tekoLoaded, tekoError] = useTeko({ Teko_400Regular, Teko_600SemiBold });
  const [instrumentLoaded, instrumentError] = useInstrumentSerif({ InstrumentSerif_400Regular });

  const fontsLoaded = interLoaded && switzerLoaded && tekoLoaded && instrumentLoaded;
  const fontError = interError || switzerError || tekoError || instrumentError;

  useEffect(() => {
    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync();
    }
    initializeNotificationCategories();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return null;

  const appContent = (
    <SafeAreaProvider>
      <ErrorBoundary>
        <QueryClientProvider client={queryClient}>
          <GestureHandlerRootView style={{ flex: 1 }}>
            <KeyboardProvider>
              <AuthProvider>
                <AtlasProvider>
                  <Stack screenOptions={{ headerShown: false, animation: 'fade' }}>
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="(auth)" />
                    <Stack.Screen name="task/[id]" options={{ animation: 'slide_from_right' }} />
                    <Stack.Screen name="project/[id]" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="memory/[id]" options={{ animation: 'slide_from_right' }} />
                    <Stack.Screen name="focus/[id]" options={{ animation: 'slide_from_bottom' }} />
                    <Stack.Screen name="new-task" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="reflect/entry" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="reflect/edit" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="session" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="search" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="directive" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                    <Stack.Screen name="life-area/[id]" options={{ 
                      animation: 'fade_from_bottom', 
                      presentation: Platform.OS === 'web' ? 'transparentModal' : 'modal' 
                    }} />
                  </Stack>
                  {Platform.OS !== 'web' && <NotificationHandler />}
                </AtlasProvider>
              </AuthProvider>
            </KeyboardProvider>
          </GestureHandlerRootView>
        </QueryClientProvider>
      </ErrorBoundary>
    </SafeAreaProvider>
  );

  return appContent;
}
