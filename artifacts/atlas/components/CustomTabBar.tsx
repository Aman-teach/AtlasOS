import React from 'react';
import { View, Text, Pressable, StyleSheet, Platform, useColorScheme } from 'react-native';
import type { BottomTabBarProps } from '@react-navigation/bottom-tabs';
import { HomeIcon as HomeOutline, CheckCircleIcon as CheckCircleOutline, MicrophoneIcon as MicOutline, MoonIcon as MoonOutline, BookOpenIcon as LibraryOutline } from 'react-native-heroicons/outline';
import { HomeIcon as HomeSolid, CheckCircleIcon as CheckCircleSolid, MicrophoneIcon as MicSolid, MoonIcon as MoonSolid, BookOpenIcon as LibrarySolid } from 'react-native-heroicons/solid';
import { BlurView } from 'expo-blur';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';
import * as Haptics from 'expo-haptics';
import { Brain } from 'lucide-react-native';

const BrainOutline = (props: any) => <Brain {...props} strokeWidth={2} />;
const BrainSolid = (props: any) => <Brain {...props} fill={props.color} strokeWidth={2} />;

type TabConfig = {
  name: string;
  IconOutline: any;
  IconSolid: any;
  label: string;
  isCenter?: boolean;
};

const TAB_CONFIG: TabConfig[] = [
  { name: 'index', IconOutline: HomeOutline, IconSolid: HomeSolid, label: 'Home' },
  { name: 'tasks', IconOutline: CheckCircleOutline, IconSolid: CheckCircleSolid, label: 'Tasks' },
  { name: 'capture', IconOutline: MicOutline, IconSolid: MicSolid, label: '', isCenter: true },
  { name: 'reflect', IconOutline: MoonOutline, IconSolid: MoonSolid, label: 'Reflect' },
  { name: 'brain', IconOutline: BrainOutline, IconSolid: BrainSolid, label: 'Brain' },
];

function AnimatedTabItem({
  tab, isActive, onPress,
}: { tab: TabConfig; isActive: boolean; onPress: () => void }) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const animStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handle = () => {
    scale.value = withSpring(0.85, { damping: 15 }, () => { scale.value = withSpring(1); });
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    onPress();
  };

  if (tab.isCenter) {
    return (
      <Pressable onPress={handle} style={styles.centerWrapper}>
        <Animated.View style={[styles.centerBtn, { backgroundColor: colors.primary }, animStyle]}>
          <tab.IconSolid size={26} color={colors.primaryForeground} />
        </Animated.View>
      </Pressable>
    );
  }

  const iconColor = isActive ? colors.primary : colors.mutedForeground;
  return (
    <Pressable onPress={handle} style={styles.tabItem}>
      <Animated.View style={[styles.tabInner, animStyle]}>
        {isActive ? (
          <tab.IconSolid size={22} color={iconColor} />
        ) : (
          <tab.IconOutline size={22} color={iconColor} strokeWidth={2} />
        )}
        <Text style={[styles.label, { color: iconColor }]}>{tab.label}</Text>
      </Animated.View>
    </Pressable>
  );
}

export function CustomTabBar({ state, navigation }: BottomTabBarProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const isDark = useColorScheme() === 'dark';
  const isIOS = Platform.OS === 'ios';
  const isWeb = Platform.OS === 'web';
  const bottomPad = isWeb ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { paddingBottom: bottomPad, borderTopColor: colors.border }]}>
      {isIOS ? (
        <BlurView intensity={85} tint={isDark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
      ) : (
        <View style={[StyleSheet.absoluteFill, { backgroundColor: isWeb ? colors.background : colors.card }]} />
      )}
      <View style={styles.row}>
        {TAB_CONFIG.map((tab) => {
          const route = state.routes.find(r => r.name === tab.name);
          if (!route) return null;
          const idx = state.routes.indexOf(route);
          const isActive = state.index === idx;
          return (
            <AnimatedTabItem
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
    bottom: 0,
    left: 0,
    right: 0,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    paddingTop: 6,
    height: 60,
  },
  tabItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 4,
  },
  tabInner: {
    alignItems: 'center',
    gap: 2,
  },
  label: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    letterSpacing: 0.1,
  },
  centerWrapper: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    marginTop: -20,
    paddingBottom: 4,
  },
  centerBtn: {
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.18,
    shadowRadius: 10,
    elevation: 10,
  },
});
