import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Check, Clock, Zap, Play, Trash2, Flame, Trophy, Rocket, Crown, Target } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { UI, Fonts } from '@/constants/theme';
import type { Task, Tag } from '@/types/atlas';
import * as Haptics from 'expo-haptics';
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withSequence, withTiming } from 'react-native-reanimated';
import { useEffect } from 'react';

import { useAuth } from '@/context/AuthContext';
import { AnimatedPressable } from '@/components/AnimatedPressable';

const PRIORITY_COLOR = { high: '#C0392B', medium: '#C87941', low: '#6B9E6E' };
const PRIORITY_LABEL = { high: 'High', medium: 'Med', low: 'Low' };

const SUCCESS_MESSAGES = [
  { text: "ABSOLUTELY CRUSHED IT, {name}!", Icon: Flame },
  { text: "UNSTOPPABLE BEAST, {name}!", Icon: Zap },
  { text: "ANOTHER WIN FOR {name}!", Icon: Trophy },
  { text: "TOO EASY FOR YOU, {name}!", Icon: Target },
  { text: "YOU'RE ON FIRE, {name}!", Icon: Flame },
  { text: "LEVELING UP, {name}!", Icon: Rocket },
  { text: "NOBODY DOES IT BETTER, {name}!", Icon: Crown }
];

interface Props {
  task: Task;
  tags?: Tag[];
  onComplete: () => void;
  onPress: () => void;
  onFocus: () => void;
  onDelete?: () => void;
}

export const TaskCard = React.memo(function TaskCard({ task, tags = [], onComplete, onPress, onFocus, onDelete }: Props) {
  const colors = useColors();
  const { user } = useAuth();
  const userName = user?.name ? user.name.split(' ')[0] : 'there';
  const isDone = task.status === 'done';

  const checkScale = useSharedValue(1);
  const checkmarkScale = useSharedValue(0);

  useEffect(() => {
    if (isDone) {
      checkScale.value = withSequence(
        withTiming(0.8, { duration: 100 }),
        withSpring(1.1, { damping: 10 }),
        withSpring(1, { damping: 15 })
      );
      checkmarkScale.value = withSequence(
        withTiming(0, { duration: 50 }),
        withSpring(1, { damping: 12, stiffness: 200 })
      );
    } else {
      checkmarkScale.value = 0;
      checkScale.value = 1;
    }
  }, [isDone]);

  const animatedCheckStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkScale.value }]
  }));
  const animatedIconStyle = useAnimatedStyle(() => ({
    transform: [{ scale: checkmarkScale.value }]
  }));

  const [isCompleting, setIsCompleting] = React.useState(false);
  const [successMessage, setSuccessMessage] = React.useState<{text: string, Icon: any} | null>(null);
  const wrapProgress = useSharedValue(0);

  const handleComplete = () => {
    if (isCompleting) return;
    
    // Pick a random message
    const msgTemplate = SUCCESS_MESSAGES[Math.floor(Math.random() * SUCCESS_MESSAGES.length)];
    setSuccessMessage({
      text: msgTemplate.text.replace('{name}', userName),
      Icon: msgTemplate.Icon
    });
    
    setIsCompleting(true);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    
    // Animate the green overlay (longer fade for smoothness)
    wrapProgress.value = withTiming(1, { duration: 500 });
    
    // Delay the actual deletion so the animation can play out and they can read it
    setTimeout(() => {
      onComplete();
    }, 1500);
  };

  const handleDelete = () => {
    if (onDelete) {
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
      onDelete();
    }
  };

  const wrapStyle = useAnimatedStyle(() => {
    return {
      opacity: wrapProgress.value,
      transform: [{ scale: 0.98 + 0.02 * wrapProgress.value }]
    };
  });

  const textStyle = useAnimatedStyle(() => {
    return {
      opacity: wrapProgress.value,
      transform: [{ translateY: 10 * (1 - wrapProgress.value) }]
    };
  });

  return (
    <AnimatedPressable
      onPress={onPress}
      scaleTo={0.98}
      style={[styles.card, {
        backgroundColor: '#FFFFFF', // Clean white background for cards
        borderColor: colors.border,
        opacity: isDone ? 0.5 : 1,
      }]}
    >
      <AnimatedPressable onPress={handleComplete} style={styles.checkBtn} hitSlop={8} scaleTo={0.8} haptic>
          <Animated.View style={[
            styles.check,
            animatedCheckStyle,
            {
              borderColor: isDone ? colors.primary : colors.border,
              backgroundColor: isDone ? colors.primary : 'transparent',
            }
          ]}>
            {isDone && (
              <Animated.View style={animatedIconStyle}>
                <Check size={12} color={colors.primaryForeground} strokeWidth={3} />
              </Animated.View>
            )}
          </Animated.View>
        </AnimatedPressable>

        <View style={styles.content}>
          <Text
            style={[styles.title, {
              color: colors.foreground,
              textDecorationLine: isDone ? 'line-through' : 'none',
              fontFamily: Fonts.Body.medium,
              fontSize: Fonts.Size.body - 1,
            }]}
            numberOfLines={2}
          >
            {task.title}
          </Text>
          <View style={styles.meta}>
            {tags.map(tag => (
              <Pressable key={tag.id} style={({ pressed }) => [
                styles.badge, 
                { 
                  backgroundColor: pressed ? tag.color + '40' : tag.color + '25', 
                  borderColor: tag.color + '60', 
                  borderWidth: 1,
                  transform: [{ scale: pressed ? 0.95 : 1 }]
                }
              ]}>
                <Text style={[styles.badgeText, { color: tag.color }]}>
                  {tag.name}
                </Text>
              </Pressable>
            ))}
            <Pressable style={({ pressed }) => [
              styles.badge, 
              { 
                backgroundColor: pressed ? PRIORITY_COLOR[task.priority] + '40' : PRIORITY_COLOR[task.priority] + '25', 
                borderColor: PRIORITY_COLOR[task.priority] + '60', 
                borderWidth: 1,
                transform: [{ scale: pressed ? 0.95 : 1 }]
              }
            ]}>
              <Text style={[styles.badgeText, { color: PRIORITY_COLOR[task.priority] }]}>
                {PRIORITY_LABEL[task.priority]}
              </Text>
            </Pressable>
            {task.estimateMin ? (
              <View style={styles.estimate}>
                <Clock size={11} color={colors.mutedForeground} strokeWidth={2} />
                <Text style={[styles.estimateText, { color: colors.mutedForeground }]}>
                  {task.estimateMin}m
                </Text>
              </View>
            ) : null}
            {task.accumulatedFocusMin ? (
              <View style={styles.estimate}>
                <Zap size={11} color={colors.primary} strokeWidth={2} />
                <Text style={[styles.estimateText, { color: colors.primary }]}>
                  {task.accumulatedFocusMin}m focused
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={{ flexDirection: 'row', gap: 8, alignItems: 'center' }}>
          <Pressable onPress={onFocus} style={[styles.focusBtn, { backgroundColor: colors.primary + '15', borderRadius: 20, width: 32, height: 32, alignItems: 'center', justifyContent: 'center' }]} hitSlop={8}>
            <Play size={16} color={colors.primary} strokeWidth={3} style={{ marginLeft: 2 }} />
          </Pressable>
          {onDelete ? (
            <Pressable onPress={handleDelete} style={styles.focusBtn} hitSlop={8}>
              <Trash2 size={18} color="#e74c3c" strokeWidth={2} />
            </Pressable>
          ) : null}
        </View>

        <Animated.View style={[
          StyleSheet.absoluteFillObject,
          { 
            backgroundColor: colors.primary, 
            borderRadius: UI.radius,
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 10
          },
          wrapStyle
        ]} pointerEvents="none">
          <Animated.View style={textStyle}>
            {successMessage && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <successMessage.Icon size={18} color={colors.primaryForeground} strokeWidth={2.5} />
                <Text style={{ color: colors.primaryForeground, fontFamily: Fonts.Body.bold, fontSize: 16, letterSpacing: 0.5 }}>
                  {successMessage.text}
                </Text>
              </View>
            )}
          </Animated.View>
        </Animated.View>
      </AnimatedPressable>
  );
});


const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: UI.radius,
    borderWidth: UI.border.width,
    paddingHorizontal: 14,
    paddingVertical: 10,
    marginBottom: 8,
    gap: 8,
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
  title: { lineHeight: 20 },
  meta: { flexDirection: 'row', flexWrap: 'wrap', gap: UI.spacing.xs, alignItems: 'center' },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  badgeText: { fontSize: Fonts.Size.meta - 2, fontFamily: Fonts.Body.semiBold, letterSpacing: 0.2 },
  estimate: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  estimateText: { fontSize: Fonts.Size.meta - 1, fontFamily: Fonts.Body.regular },
  focusBtn: { padding: UI.spacing.xs },
});
