import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Check, Clock, Zap, Timer, Trash2 } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { UI, Fonts } from '@/constants/theme';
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
          backgroundColor: '#FFFFFF', // Clean white background for cards
          borderColor: colors.border,
          opacity: isDone ? 0.5 : 1,
          ...UI.shadow.card,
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
            {isDone && <Check size={12} color={colors.primaryForeground} strokeWidth={3} />}
          </View>
        </Pressable>

        <View style={styles.content}>
          <Text
            style={[styles.title, {
              color: colors.foreground,
              textDecorationLine: isDone ? 'line-through' : 'none',
              fontFamily: Fonts.Body.medium,
              fontSize: Fonts.Size.body,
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
                <Clock size={11} color={colors.mutedForeground} strokeWidth={2} />
                <Text style={[styles.estimateText, { color: colors.mutedForeground }]}>
                  {task.estimateMin}m
                </Text>
              </View>
            )}
            {!!task.accumulatedFocusMin && (
              <View style={styles.estimate}>
                <Zap size={11} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.estimateText, { color: colors.primary }]}>
                  {task.accumulatedFocusMin}m focused
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable onPress={onFocus} style={styles.focusBtn} hitSlop={8}>
            <Timer size={20} color={colors.primary} strokeWidth={2} />
          </Pressable>
          {onDelete && (
            <Pressable onPress={onDelete} style={styles.focusBtn} hitSlop={8}>
              <Trash2 size={18} color="#e74c3c" strokeWidth={2} />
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
    borderRadius: UI.radius,
    borderWidth: UI.border.width,
    paddingHorizontal: UI.padding.card,
    paddingVertical: UI.spacing.md,
    marginBottom: UI.spacing.sm,
    gap: UI.spacing.sm,
  },
  checkBtn: { padding: 4 },
  check: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { flex: 1, gap: UI.spacing.xs },
  title: { lineHeight: 22 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: UI.spacing.xs, alignItems: 'center' },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 6,
  },
  badgeText: { fontSize: Fonts.Size.meta - 2, fontFamily: Fonts.Body.semiBold, letterSpacing: 0.2 },
  estimate: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  estimateText: { fontSize: Fonts.Size.meta - 1, fontFamily: Fonts.Body.regular },
  focusBtn: { padding: UI.spacing.xs },
});
