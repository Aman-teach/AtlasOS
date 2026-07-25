import React, { useState, useEffect } from 'react';
import { Tabs, Redirect, router, usePathname } from 'expo-router';
import { ActivityIndicator, View, Keyboard, Pressable, StyleSheet, Image } from 'react-native';
import { CustomTabBar } from '@/components/CustomTabBar';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import { useColors } from '@/hooks/useColors';
import { ActiveTimerWidget } from '@/components/ActiveTimerWidget';
import Animated, { FadeInDown, FadeOutDown, useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing } from 'react-native-reanimated';

function TabsLayout() {
  const colors = useColors();
  const pathname = usePathname();
  const { globalTimer } = useAtlas();
  const [isKeyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const isAtlasVisible = pathname === '/atlas';
  const showFAB = !isKeyboardVisible && !isAtlasVisible;
  const isTimerActive = globalTimer?.state !== 'idle';

  return (
    <View style={{ flex: 1 }}>
      <Tabs
        tabBar={(props) => <CustomTabBar {...props} />}
        screenOptions={{ headerShown: false, animation: 'shift' }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="dashboard" options={{ title: 'Dashboard', href: null }} />
        <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
        <Tabs.Screen name="capture" options={{ title: 'Capture' }} />
        <Tabs.Screen name="planner" options={{ title: 'Planner', href: null }} />
        <Tabs.Screen name="reflect" options={{ title: 'Reflect' }} />
        <Tabs.Screen name="brain" options={{ title: 'Brain' }} />
        <Tabs.Screen name="atlas" options={{ title: 'Atlas', href: null }} />
      </Tabs>

      <ActiveTimerWidget />

      {showFAB && (
        <Animated.View 
          entering={FadeInDown.springify()} 
          exiting={FadeOutDown}
          style={[styles.fabContainer, { bottom: isTimerActive ? 145 : 110 }]}
        >
          <Pressable onPress={() => router.push('/(tabs)/atlas')}>
            <View style={[styles.fab, { overflow: 'hidden' }]}>
              <Image 
                source={require('../../assets/images/atlas-logo.jpg')} 
                style={{ width: '100%', height: '100%' }} 
                resizeMode="cover" 
              />
            </View>
          </Pressable>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  fabContainer: {
    position: 'absolute',
    right: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 10,
    elevation: 8,
  },
  fab: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
  }
});

export default function TabLayoutWithAuth() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#FAF7F2' }}>
        <ActivityIndicator color="#C87941" />
      </View>
    );
  }

  if (!user) {
    return <Redirect href="/(auth)/login" />;
  }

  return <TabsLayout />;
}
