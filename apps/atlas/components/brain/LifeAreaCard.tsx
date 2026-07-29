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
          backgroundColor: color + '10', 
          borderColor: color + '30',
          borderWidth: 1,
        }
      ]}>
        {/* Giant Watermark Icon */}
        <View style={{ position: 'absolute', right: -20, bottom: -20, opacity: 0.1, transform: [{ rotate: '-15deg' }] }} pointerEvents="none">
           <Ionicons name={AREA_ICONS[area.name] as any} size={120} color={color} />
        </View>

        {/* Header */}
        <View style={styles.header}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <View style={[styles.iconWrap, { backgroundColor: color + '20' }]}>
              <Ionicons
                name={AREA_ICONS[area.name] as any}
                size={18}
                color={color}
              />
            </View>
            <Text style={[styles.name, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
              {area.name}
            </Text>
          </View>
          <View style={[styles.stateDot, { backgroundColor: stateColor, shadowColor: stateColor, shadowOpacity: 0.5, shadowRadius: 6 }]} />
        </View>

        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 24, marginBottom: 10 }}>
          <Text style={[styles.stateLabel, { color: stateColor }]}>
            {STATE_LABELS[area.dynamicState]}
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Ionicons name={trendIcon} size={14} color={trendColor} />
            <Text style={[styles.momentum, { color: colors.foreground }]}>
              {area.dynamicMomentum}%
            </Text>
          </View>
        </View>

        {/* Momentum bar */}
        <View style={[styles.barBg, { backgroundColor: color + '20' }]}>
          <View style={[styles.barFill, { width: `${area.dynamicMomentum}%` as any, backgroundColor: color }]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: { flex: 1 },
  card: {
    borderRadius: 20,
    padding: 20,
    overflow: 'hidden',
  },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stateDot: { width: 8, height: 8, borderRadius: 4 },
  name: { fontSize: 16 },
  stateLabel: { fontSize: 12, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 },
  barBg: { height: 6, borderRadius: 3, overflow: 'hidden' },
  barFill: { height: 6, borderRadius: 3 },
  momentum: { fontSize: 14, fontFamily: 'Inter_700Bold' },
});

