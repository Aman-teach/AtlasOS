import React, { useState, useEffect } from 'react';
import { Tabs, Redirect } from 'expo-router';
import { ActivityIndicator, View, Pressable, Platform, useWindowDimensions } from 'react-native';
import { CustomSidebar } from '@/components/CustomSidebar.web';
import { RightSidebar } from '@/components/RightSidebar.web';
import { useAuth } from '@/context/AuthContext';
import { Menu, MoreHorizontal } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';

function TabsLayout() {
  const { width: windowWidth } = useWindowDimensions();
  const [isCollapsed, setIsCollapsed] = useState(windowWidth < 800);
  const [isRightCollapsed, setIsRightCollapsed] = useState(windowWidth < 1200);
  const [rightWidth, setRightWidth] = useState(380);
  const [isResizing, setIsResizing] = useState(false);
  const colors = useColors();

  // Auto-collapse on resize
  useEffect(() => {
    if (windowWidth < 1200) setIsRightCollapsed(true);
    if (windowWidth < 800) setIsCollapsed(true);
  }, [windowWidth]);

  // Use 0 margin on smaller screens so the sidebars float over the content like drawers
  const leftMargin = (isCollapsed || windowWidth < 800) ? 0 : 272;
  const rightMargin = (isRightCollapsed || windowWidth < 1200) ? 0 : rightWidth + 32;

  return (
    <View style={{ flex: 1, backgroundColor: colors.background, overflow: 'hidden' }}>
      <Tabs
        tabBar={(props) => (
          <CustomSidebar 
            {...props} 
            isCollapsed={isCollapsed} 
            onToggle={() => setIsCollapsed(!isCollapsed)} 
          />
        )}
        screenOptions={{
          headerShown: false,
          animation: 'shift',
          sceneStyle: { 
            marginLeft: leftMargin,
            marginRight: rightMargin,
            transition: isResizing ? 'none' : 'margin 0.3s cubic-bezier(0.25, 1, 0.5, 1)' 
          } as any
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home' }} />
        <Tabs.Screen name="dashboard" options={{ title: 'Dashboard' }} />
        <Tabs.Screen name="tasks" options={{ title: 'Tasks' }} />
        <Tabs.Screen name="capture" options={{ title: 'Capture' }} />
        <Tabs.Screen name="atlas" options={{ title: 'Atlas' }} />
        <Tabs.Screen name="reflect" options={{ title: 'Reflect' }} />
        <Tabs.Screen name="brain" options={{ title: 'Brain' }} />
      </Tabs>
      
      {/* Floating menu button when left collapsed */}
      {isCollapsed && (
        <Pressable
          onPress={() => setIsCollapsed(false)}
          style={{
            position: 'absolute',
            top: 24,
            left: 20,
            zIndex: 100,
            padding: 8,
            borderRadius: 8,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <Menu size={20} color={colors.foreground} />
        </Pressable>
      )}

      {/* Right Sidebar component */}
      <RightSidebar 
        isCollapsed={isRightCollapsed} 
        onToggle={() => setIsRightCollapsed(!isRightCollapsed)} 
        width={rightWidth}
        onWidthChange={setRightWidth}
        onResizeStart={() => setIsResizing(true)}
        onResizeEnd={() => setIsResizing(false)}
      />

      {/* Floating button when right collapsed */}
      {isRightCollapsed && (
        <Pressable
          onPress={() => setIsRightCollapsed(false)}
          style={{
            position: 'absolute',
            top: 24,
            right: 20,
            zIndex: 100,
            padding: 8,
            borderRadius: 8,
            backgroundColor: colors.card,
            borderWidth: 1,
            borderColor: colors.border,
          }}
        >
          <MoreHorizontal size={20} color={colors.foreground} />
        </Pressable>
      )}
    </View>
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

  return <TabsLayout />;
}
