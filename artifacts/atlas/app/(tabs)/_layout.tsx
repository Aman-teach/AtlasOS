import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { ActivityIndicator, View } from 'react-native';
import { CustomTabBar } from '@/components/CustomTabBar';
import { useAuth } from '@/context/AuthContext';
import { AtlasProvider } from '@/context/AtlasContext';

function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tabs.Screen name="index" options={{ title: 'Home' }} />
      <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
      <Tabs.Screen name="capture" options={{ title: 'Capture' }} />
      <Tabs.Screen name="atlas" options={{ title: 'Atlas' }} />
      <Tabs.Screen name="brain" options={{ title: 'Brain' }} />
      <Tabs.Screen name="reflect" options={{ title: 'Reflect' }} />
    </Tabs>
  );
}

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

  return (
    <AtlasProvider>
      <TabsLayout />
    </AtlasProvider>
  );
}
