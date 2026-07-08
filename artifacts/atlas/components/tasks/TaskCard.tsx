import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { Task, Tag } from '@/types/atlas';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withSpring } from 'react-native-reanimated';

const PRIORITY_COLOR = { high: '#C0392B', medium: '#C87941', low: '#6B9E6E' };
const PRIORITY_LABEL = { high: 'High', medium: 'Med', low: 'Low' };

interface Props {
  task: Task;
  tags?: Tag[];
  onComplete: () => void;
  onPress: () => void;
  onFocus: () => void;
  onDelete?: () => void;
}

export function TaskCard({ task, tags = [], onComplete, onPress, onFocus, onDelete }: Props) {
  const colors = useColors();
  const scale = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const isDone = task.status === 'done';

  const handleComplete = () => {
    scale.value = withSpring(0.94, {}, () => { scale.value = withSpring(1); });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    onComplete();
  };

  return (
    <Animated.View style={anim}>
      <Pressable
        onPress={onPress}
        style={[styles.card, {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: isDone ? 0.5 : 1,
        }]}
      >
        <Pressable onPress={handleComplete} style={styles.checkBtn} hitSlop={8}>
          <View style={[
            styles.check,
            {
              borderColor: isDone ? colors.primary : colors.border,
              backgroundColor: isDone ? colors.primary : 'transparent',
            }
          ]}>
            {isDone && <Ionicons name="checkmark" size={12} color={colors.primaryForeground} />}
          </View>
        </Pressable>

        <View style={styles.content}>
          <Text
            style={[styles.title, {
              color: colors.foreground,
              textDecorationLine: isDone ? 'line-through' : 'none',
              fontFamily: 'Inter_500Medium',
            }]}
            numberOfLines={2}
          >
            {task.title}
          </Text>
          <View style={styles.meta}>
            {tags.map(tag => (
              <View key={tag.id} style={[styles.badge, { backgroundColor: tag.color + '20' }]}>
                <Text style={[styles.badgeText, { color: tag.color }]}>
                  {tag.name}
                </Text>
              </View>
            ))}
            <View style={[styles.badge, { backgroundColor: PRIORITY_COLOR[task.priority] + '15' }]}>
              <Text style={[styles.badgeText, { color: PRIORITY_COLOR[task.priority] }]}>
                {PRIORITY_LABEL[task.priority]}
              </Text>
            </View>
            {task.estimateMin && (
              <View style={styles.estimate}>
                <Ionicons name="time-outline" size={11} color={colors.mutedForeground} />
                <Text style={[styles.estimateText, { color: colors.mutedForeground }]}>
                  {task.estimateMin}m
                </Text>
              </View>
            )}
            {!!task.accumulatedFocusMin && (
              <View style={styles.estimate}>
                <Ionicons name="flash-outline" size={11} color={colors.primary} />
                <Text style={[styles.estimateText, { color: colors.primary }]}>
                  {task.accumulatedFocusMin}m focused
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable onPress={onFocus} style={styles.focusBtn} hitSlop={8}>
            <Ionicons name="timer-outline" size={20} color={colors.primary} />
          </Pressable>
          {onDelete && (
            <Pressable onPress={onDelete} style={styles.focusBtn} hitSlop={8}>
              <Ionicons name="trash-outline" size={18} color="#e74c3c" />
            </Pressable>
          )}
        </View>
      </Pressable>
    </Animated.View>
  );
}


const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 8,
    gap: 10,
  },
  checkBtn: { padding: 2 },
  check: {
    width: 20,
    height: 20,
    borderRadius: 10,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, gap: 5 },
  title: { fontSize: 14, lineHeight: 20 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: 5, alignItems: 'center' },
  badge: {
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 4,
  },
  badgeText: { fontSize: 10, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.2 },
  estimate: { flexDirection: 'row', alignItems: 'center', gap: 3 },
  estimateText: { fontSize: 10, fontFamily: 'Inter_400Regular' },
  focusBtn: { padding: 4 },
});
