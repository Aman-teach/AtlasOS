import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { DynamicLifeArea } from '@/hooks/useDynamicMomentum';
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
  area: DynamicLifeArea;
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
    area.dynamicState === 'momentum' ? '#6B9E6E'
    : area.dynamicState === 'attention' ? '#C87941'
    : '#B85C5C';

  const trendIcon = area.trend === 'up' ? 'trending-up-outline' : area.trend === 'down' ? 'trending-down-outline' : 'remove-outline';
  const trendColor = area.trend === 'up' ? '#6B9E6E' : area.trend === 'down' ? '#B85C5C' : colors.mutedForeground;

  return (
    <Animated.View style={[styles.wrapper, anim]}>
      <Pressable onPress={handle} style={[
        styles.card, 
        { 
          backgroundColor: colors.card, 
          borderColor: area.dynamicState === 'neglect' ? '#B85C5C40' : colors.border 
        }
      ]}>
        {/* Icon + Name + state dot */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <View style={[styles.iconWrap, { backgroundColor: color + '18' }]}>
              <Ionicons
                name={AREA_ICONS[area.name] as Parameters<typeof Ionicons>[0]['name']}
                size={16}
                color={color}
              />
            </View>
            <Text style={[styles.name, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              {area.name}
            </Text>
          </View>
          <View style={[styles.stateDot, { backgroundColor: stateColor }]} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 8, marginBottom: 4 }}>
          <Text style={[styles.stateLabel, { color: stateColor }]}>
            {STATE_LABELS[area.dynamicState]}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
            <Ionicons name={trendIcon} size={12} color={trendColor} />
            <Text style={[styles.momentum, { color: colors.mutedForeground, marginTop: 0 }]}>
              {area.dynamicMomentum}%
            </Text>
          </View>
        </View>

        {/* Momentum bar */}
        <View style={[styles.barBg, { backgroundColor: colors.border }]}>
          <View style={[styles.barFill, { width: `${area.dynamicMomentum}%` as any, backgroundColor: color }]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  card: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 12,
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateDot: { width: 6, height: 6, borderRadius: 3 },
  name: { fontSize: 14 },
  stateLabel: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  barBg: { height: 4, borderRadius: 2, overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2 },
  momentum: { fontSize: 11, fontFamily: 'Inter_500Medium' },
});
