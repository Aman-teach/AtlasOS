import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { Home, CheckCircle2, Mic, MessageSquare, Library, ChevronLeft, Sunrise, LucideIcon } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from 'react-native-reanimated';

type TabConfig = {
  name: string;
  Icon: LucideIcon;
  label: string;
};

const TAB_CONFIG: TabConfig[] = [
  { name: 'index', Icon: Home, label: 'Home' },
  { name: 'tasks', Icon: CheckCircle2, label: 'Tasks' },
  { name: 'capture', Icon: Mic, label: 'Capture' },
  { name: 'atlas', Icon: MessageSquare, label: 'Atlas' },
  { name: 'reflect', Icon: Sunrise, label: 'Reflect' },
  { name: 'brain', Icon: Library, label: 'Brain' },
];

function AnimatedSidebarItem({
  tab, isActive, onPress,
}: { tab: TabConfig; isActive: boolean; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handle = () => {
    scale.value = withSpring(0.95, { damping: 15 }, () => { scale.value = withSpring(1); });
    onPress();
  };

  const iconColor = isActive ? colors.primary : colors.mutedForeground;
  const bgColor = isActive ? colors.primary + '15' : 'transparent';

  return (
    <Pressable onPress={handle} style={[styles.itemWrapper, { backgroundColor: bgColor }]}>
      {isActive && (
        <Animated.View 
          style={{
            position: 'absolute',
            left: 0,
            top: 10,
            bottom: 10,
            width: 3,
            borderTopRightRadius: 4,
            borderBottomRightRadius: 4,
            backgroundColor: colors.primary,
            shadowColor: colors.primary,
            shadowOpacity: 0.8,
            shadowRadius: 10,
            shadowOffset: { width: 0, height: 0 },
            ...(Platform.OS === 'web' ? { boxShadow: `0 0 12px ${colors.primary}` } : {}) as any
          }}
        />
      )}
      <Animated.View style={[styles.itemInner, animStyle]}>
        <tab.Icon size={20} color={iconColor} strokeWidth={isActive ? 2.5 : 2} />
        <Text style={[styles.label, { color: iconColor, fontWeight: isActive ? '600' : '500' }]}>{tab.label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function CustomSidebar({ 
  state, 
  navigation,
  isCollapsed,
  onToggle
}: BottomTabBarProps & { isCollapsed?: boolean; onToggle?: () => void }) {
  const colors = useColors();

  return (
    <View 
      style={[
        styles.container, 
        { 
          backgroundColor: Platform.OS === 'web' ? colors.background + 'B3' : colors.background, // B3 is 70% opacity
          borderColor: colors.border + '60',
          transform: [{ translateX: isCollapsed ? -300 : 0 }],
          ...(Platform.OS === 'web' ? { 
            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
            boxShadow: '0 8px 32px rgba(0,0,0,0.08)',
          } : {}) as any,
        }
      ]}
    >
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View>
            <Text style={styles.logoText}>
              <Text style={{ fontFamily: 'Inter_400Regular', color: colors.foreground }}>Atlas</Text>
              <Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.primary }}>OS</Text>
            </Text>
            <Text style={[styles.subheadline, { color: colors.mutedForeground }]}>Personal Intelligence</Text>
          </View>
          <Pressable onPress={onToggle} style={styles.collapseBtn}>
            <ChevronLeft size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
      </View>
      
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
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 16,
    left: 16,
    bottom: 16,
    width: 240,
    borderWidth: 1,
    borderRadius: 24,
    paddingTop: 32,
    paddingHorizontal: 16,
    zIndex: 50,
    overflow: 'hidden',
  },
  header: {
    marginBottom: 32,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginBottom: 20,
  },
  logoText: {
    fontSize: 24,
    letterSpacing: -0.5,
    marginBottom: 4,
  },
  subheadline: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.2,
  },
  divider: {
    height: 1,
    width: '100%',
    opacity: 0.5,
  },
  collapseBtn: {
    padding: 4,
    marginTop: 2,
  },
  navContainer: {
    gap: 8,
  },
  itemWrapper: {
    borderRadius: 12,
    paddingVertical: 14,
    paddingHorizontal: 16,
    marginBottom: 4,
  },
  itemInner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  label: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
});
