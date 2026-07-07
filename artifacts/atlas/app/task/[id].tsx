import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  Platform, Alert, AppState,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import Animated, {
  useSharedValue, useAnimatedStyle, withTiming, Easing,
} from 'react-native-reanimated';

const DEFAULT_FOCUS_MIN = 25;
const DEFAULT_BREAK_MIN = 5;

type TimerState = 'idle' | 'focus' | 'break' | 'done';

export default function TaskDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tasks, lifeAreas, updateTask, completeTask, addFocusSession } = useAtlas();

  const task = tasks.find(t => t.id === id);
  const lifeArea = lifeAreas.find(la => la.id === task?.lifeAreaId);

  const [notes, setNotes] = useState(task?.notes ?? '');
  const [notesChanged, setNotesChanged] = useState(false);
  const [timerState, setTimerState] = useState<TimerState>('idle');
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_FOCUS_MIN * 60);
  const [focusMin, setFocusMin] = useState(DEFAULT_FOCUS_MIN);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sessionStartRef = useRef<string | null>(null);
  const sessionIdRef = useRef<string | null>(null);

  const progress = useSharedValue(0);
  const totalSeconds = timerState === 'break' ? DEFAULT_BREAK_MIN * 60 : focusMin * 60;
  const progressAnim = useAnimatedStyle(() => ({
    transform: [{ rotate: `${progress.value * 360}deg` }],
  }));

  useEffect(() => {
    if (task?.notes) setNotes(task.notes);
  }, [task?.id]);

  useEffect(() => {
    if (timerState === 'focus' || timerState === 'break') {
      intervalRef.current = setInterval(() => {
        setSecondsLeft(prev => {
          const next = prev - 1;
          const total = timerState === 'break' ? DEFAULT_BREAK_MIN * 60 : focusMin * 60;
          progress.value = withTiming(1 - next / total, { duration: 950, easing: Easing.linear });
          if (next <= 0) {
            clearInterval(intervalRef.current!);
            handleTimerComplete();
            return 0;
          }
          return next;
        });
      }, 1000);
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current); };
  }, [timerState]);

  const handleTimerComplete = () => {
    if (timerState === 'focus') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      endSession();
      setTimerState('break');
      setSecondsLeft(DEFAULT_BREAK_MIN * 60);
      progress.value = 0;
    } else {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
      setTimerState('done');
    }
  };

  const startFocus = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    sessionStartRef.current = new Date().toISOString();
    const session = await addFocusSession({
      taskId: id ?? '',
      startedAt: sessionStartRef.current,
      plannedMin: focusMin,
    });
    sessionIdRef.current = session.id;
    setTimerState('focus');
    setSecondsLeft(focusMin * 60);
    progress.value = 0;
    // Mark task as doing
    if (task?.status === 'todo') {
      updateTask(id ?? '', { status: 'doing' });
    }
  };

  const pauseFocus = () => {
    clearInterval(intervalRef.current!);
    setTimerState('idle');
  };

  const endSession = async () => {
    if (!sessionIdRef.current || !sessionStartRef.current) return;
    const elapsed = Math.round((Date.now() - new Date(sessionStartRef.current).getTime()) / 60000);
    // end session in storage (simplified — just log)
    sessionIdRef.current = null;
    sessionStartRef.current = null;
  };

  const reset = () => {
    clearInterval(intervalRef.current!);
    endSession();
    setTimerState('idle');
    setSecondsLeft(focusMin * 60);
    progress.value = 0;
  };

  const handleComplete = async () => {
    reset();
    await completeTask(id ?? '');
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    router.back();
  };

  const handleSaveNotes = async () => {
    await updateTask(id ?? '', { notes });
    setNotesChanged(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  if (!task) {
    return (
      <View style={[styles.root, styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.mutedForeground }}>Task not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;
  const timeStr = `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const PRIORITY_COLOR: Record<string, string> = {
    high: colors.healthColor,
    medium: colors.businessColor,
    low: colors.craftColor,
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 10, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerMeta}>
          {lifeArea && (
            <Text style={[styles.lifeAreaTag, { color: colors.mutedForeground }]}>
              {lifeArea.name}
            </Text>
          )}
          <View style={[styles.priorityBadge, { backgroundColor: PRIORITY_COLOR[task.priority] + '18' }]}>
            <Text style={[styles.priorityText, { color: PRIORITY_COLOR[task.priority] }]}>
              {task.priority}
            </Text>
          </View>
        </View>
        {task.status !== 'done' ? (
          <Pressable onPress={handleComplete} hitSlop={8}>
            <Ionicons name="checkmark-circle-outline" size={26} color={colors.craftColor} />
          </Pressable>
        ) : (
          <View style={[styles.doneBadge, { backgroundColor: colors.craftColor + '18' }]}>
            <Ionicons name="checkmark-circle" size={16} color={colors.craftColor} />
            <Text style={[styles.doneText, { color: colors.craftColor }]}>Done</Text>
          </View>
        )}
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {/* Task title */}
        <Text style={[styles.taskTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          {task.title}
        </Text>

        {/* Focus Timer */}
        {task.status !== 'done' && (
          <View style={[styles.timerCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.timerLabel, { color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold' }]}>
              {timerState === 'focus' ? 'Focus session'
                : timerState === 'break' ? 'Break time'
                : timerState === 'done' ? 'Session done'
                : 'Focus timer'}
            </Text>

            {/* Clock display */}
            <View style={styles.clockWrap}>
              <View style={[styles.clockRing, { borderColor: colors.border }]}>
                <Animated.View style={[styles.clockProgress, { borderColor: colors.primary }, progressAnim]} />
                <Text style={[styles.clockTime, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
                  {timeStr}
                </Text>
                <Text style={[styles.clockSub, { color: colors.mutedForeground }]}>
                  {timerState === 'focus' ? 'focus' : timerState === 'break' ? 'break' : 'ready'}
                </Text>
              </View>
            </View>

            {/* Controls */}
            <View style={styles.timerControls}>
              {timerState === 'idle' || timerState === 'done' ? (
                <Pressable onPress={startFocus} style={[styles.startBtn, { backgroundColor: colors.primary }]}>
                  <Ionicons name="play" size={18} color={colors.primaryForeground} />
                  <Text style={[styles.startBtnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                    {timerState === 'done' ? 'New session' : 'Start focus'}
                  </Text>
                </Pressable>
              ) : (
                <View style={{ flexDirection: 'row', gap: 10 }}>
                  <Pressable onPress={pauseFocus} style={[styles.controlBtn, { backgroundColor: colors.secondary }]}>
                    <Ionicons name="pause" size={18} color={colors.secondaryForeground} />
                  </Pressable>
                  <Pressable onPress={reset} style={[styles.controlBtn, { backgroundColor: colors.secondary }]}>
                    <Ionicons name="refresh" size={18} color={colors.secondaryForeground} />
                  </Pressable>
                </View>
              )}
            </View>

            {/* Duration picker */}
            {timerState === 'idle' && (
              <View style={styles.durationRow}>
                {[15, 25, 45, 60].map(m => (
                  <Pressable
                    key={m}
                    onPress={() => { setFocusMin(m); setSecondsLeft(m * 60); }}
                    style={[styles.durationBtn, {
                      backgroundColor: focusMin === m ? colors.primary + '20' : 'transparent',
                      borderColor: focusMin === m ? colors.primary : colors.border,
                    }]}
                  >
                    <Text style={[styles.durationText, {
                      color: focusMin === m ? colors.primary : colors.mutedForeground,
                      fontFamily: focusMin === m ? 'Inter_600SemiBold' : 'Inter_400Regular',
                    }]}>
                      {m}m
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        )}

        {/* Notes */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Notes
            </Text>
            {notesChanged && (
              <Pressable onPress={handleSaveNotes}>
                <Text style={[styles.saveNotes, { color: colors.primary, fontFamily: 'Inter_600SemiBold' }]}>
                  Save
                </Text>
              </Pressable>
            )}
          </View>
          <TextInput
            value={notes}
            onChangeText={t => { setNotes(t); setNotesChanged(true); }}
            placeholder="Add notes, context, or links..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            style={[styles.notesInput, {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.foreground,
              fontFamily: 'Inter_400Regular',
            }]}
          />
        </View>

        {/* Meta */}
        <View style={[styles.metaCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {task.estimateMin && (
            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={15} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                Estimate: {task.estimateMin}m
              </Text>
            </View>
          )}
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={15} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              Created {new Date(task.createdAt).toLocaleDateString()}
            </Text>
          </View>
          {task.completedAt && (
            <View style={styles.metaRow}>
              <Ionicons name="checkmark-circle-outline" size={15} color={colors.craftColor} />
              <Text style={[styles.metaText, { color: colors.craftColor }]}>
                Completed {new Date(task.completedAt).toLocaleDateString()}
              </Text>
            </View>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerMeta: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8 },
  lifeAreaTag: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  priorityBadge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 5 },
  priorityText: { fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'capitalize' },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8 },
  doneText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  taskTitle: { fontSize: 22, lineHeight: 30, letterSpacing: -0.3 },
  timerCard: { borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, padding: 20, alignItems: 'center', gap: 16 },
  timerLabel: { fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase' },
  clockWrap: { alignItems: 'center', justifyContent: 'center' },
  clockRing: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clockProgress: {
    position: 'absolute',
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 6,
    borderTopColor: 'transparent',
    borderRightColor: 'transparent',
    borderBottomColor: 'transparent',
  },
  clockTime: { fontSize: 40, letterSpacing: -1 },
  clockSub: { fontSize: 12, fontFamily: 'Inter_400Regular', marginTop: 2 },
  timerControls: { alignItems: 'center' },
  startBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 28, paddingVertical: 12, borderRadius: 30 },
  startBtnText: { fontSize: 16 },
  controlBtn: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  durationRow: { flexDirection: 'row', gap: 8 },
  durationBtn: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: 8, borderWidth: 1 },
  durationText: { fontSize: 13 },
  section: { gap: 10 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 16 },
  saveNotes: { fontSize: 14 },
  notesInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 13,
    fontSize: 14,
    lineHeight: 22,
    textAlignVertical: 'top',
    minHeight: 100,
  },
  metaCard: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
});
