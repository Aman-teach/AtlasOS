import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { LifeArea } from '@/types/atlas';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

const AREA_ICONS: Record<string, string> = {
  Business: 'briefcase-outline',
  Craft: 'color-palette-outline',
  Health: 'heart-outline',
  Mind: 'bulb-outline',
  Learning: 'book-outline',
};

const STATE_LABELS: Record<string, string> = {
  momentum: 'Momentum',
  attention: 'Needs attention',
  neglect: 'Neglected',
};

interface Props {
  area: LifeArea;
  color: string;
  onPress: () => void;
}

export function LifeAreaCard({ area, color, onPress }: Props) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));

  const handle = () => {
    scale.value = withSpring(0.96, {}, () => { scale.value = withSpring(1); });
    onPress();
  };

  const stateColor =
    area.state === 'momentum' ? '#6B9E6E'
    : area.state === 'attention' ? '#C87941'
    : '#B85C5C';

  return (
    <Animated.View style={[styles.wrapper, anim]}>
      <Pressable onPress={handle} style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
        {/* Icon + state dot */}
        <View style={styles.header}>
          <View style={[styles.iconWrap, { backgroundColor: color + '18' }]}>
            <Ionicons
              name={AREA_ICONS[area.name] as Parameters<typeof Ionicons>[0]['name']}
              size={20}
              color={color}
            />
          </View>
          <View style={[styles.stateDot, { backgroundColor: stateColor }]} />
        </View>

        <Text style={[styles.name, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
          {area.name}
        </Text>
        <Text style={[styles.stateLabel, { color: stateColor }]}>
          {STATE_LABELS[area.state]}
        </Text>

        {/* Momentum bar */}
        <View style={[styles.barBg, { backgroundColor: colors.border }]}>
          <View style={[styles.barFill, { width: `${area.momentum}%` as any, backgroundColor: color }]} />
        </View>
        <Text style={[styles.momentum, { color: colors.mutedForeground }]}>
          {area.momentum}%
        </Text>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  card: {
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    gap: 6,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateDot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: 15 },
  stateLabel: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  barBg: { height: 4, borderRadius: 2, overflow: 'hidden', marginTop: 4 },
  barFill: { height: 4, borderRadius: 2 },
  momentum: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 2 },
});
