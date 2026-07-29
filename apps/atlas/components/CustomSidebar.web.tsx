import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Home, CheckCircle2, Mic, Bot, Brain, Sunrise, Calendar, LucideIcon, Settings } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import Animated, { useSharedValue, useAnimatedStyle, withTiming } from 'react-native-reanimated';

type TabConfig = {
  name: string;
  Icon: LucideIcon;
  label: string;
};

const TAB_CONFIG: TabConfig[] = [
  { name: 'index', Icon: Home, label: 'Home' },
  { name: 'tasks', Icon: CheckCircle2, label: 'Tasks' },
  { name: 'capture', Icon: Mic, label: 'Capture' },
  { name: 'atlas', Icon: Bot, label: 'Atlas' },
  { name: 'planner', Icon: Calendar, label: 'Planner' },
  { name: 'reflect', Icon: Sunrise, label: 'Reflect' },
  { name: 'brain', Icon: Brain, label: 'Brain' },
];

function AnimatedSidebarItem({
  tab, isActive, onPress,
}: { tab: TabConfig; isActive: boolean; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handle = () => {
    scale.value = withTiming(0.95, { duration: 100 }, () => { scale.value = withTiming(1, { duration: 150 }); });
    onPress();
  };

  const iconColor = isActive ? colors.primary : colors.mutedForeground;
  const bgColor = isActive ? colors.primary + '15' : 'transparent';

  return (
    <Pressable onPress={handle} style={[styles.itemWrapper]}>
      <Animated.View style={[styles.itemInner, { backgroundColor: bgColor }, animStyle]}>
        <tab.Icon size={24} color={iconColor} strokeWidth={isActive ? 2.5 : 2} />
        <Text style={[styles.label, { color: iconColor, fontWeight: isActive ? '600' : '500' }]}>{tab.label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function CustomSidebar({ 
  state, 
  navigation,
  onOpenSettings,
}: BottomTabBarProps & { onOpenSettings?: () => void }) {
  const colors = useColors();

  return (
    <View 
      style={[
        styles.container, 
        { 
          backgroundColor: colors.card,
          borderColor: colors.border,
        }
      ]}
    >
      <View style={styles.header} />
      
      <View style={styles.navContainer}>
        {TAB_CONFIG.map((tab) => {
          const route = state.routes.find(r => r.name === tab.name);
          if (!route) return null;
          const idx = state.routes.indexOf(route);
          const isActive = state.index === idx;
          return (
            <AnimatedSidebarItem
              key={tab.name}
              tab={tab}
              isActive={isActive}
              onPress={() => {
                const event = navigation.emit({
                  type: 'tabPress',
                  target: route.key,
                  canPreventDefault: true,
                });
                if (!isActive && !event.defaultPrevented) {
                  navigation.navigate(tab.name);
                }
              }}
            />
          );
        })}
      </View>
      
      <View style={{ flex: 1 }} />
      
      {/* Bottom Settings Icon */}
      <Pressable 
        style={({ hovered }) => [
          styles.settingsBtn, 
          { backgroundColor: hovered ? colors.border : colors.border + '40', borderRadius: 12, padding: 8 }
        ]} 
        onPress={onOpenSettings}
      >
        <Settings size={22} color={colors.foreground} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: 84,
    borderRightWidth: 1,
    paddingTop: 24,
    paddingBottom: 24,
    zIndex: 50,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 4, height: 0 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 2,
  },
  header: {
    height: 16,
  },
  navContainer: {
    gap: 8,
    width: '100%',
    alignItems: 'center',
  },
  itemWrapper: {
    width: '100%',
    alignItems: 'center',
  },
  itemInner: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    paddingHorizontal: 4,
    borderRadius: 12,
    width: 68,
    gap: 6,
  },
  label: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
  },
  settingsBtn: {
    marginTop: 'auto',
    alignItems: 'center',
  }
});
