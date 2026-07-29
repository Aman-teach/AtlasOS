import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  Platform, Alert, AppState, Modal, useWindowDimensions
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import DateTimePicker from '@react-native-community/datetimepicker';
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
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { tasks, lifeAreas, projects, tags, updateTask, completeTask, addFocusSession, deleteTask } = useAtlas();

  const task = tasks.find(t => t.id === id);
  const lifeArea = lifeAreas.find(la => la.id === task?.lifeAreaId);
  const project = projects.find(p => p.id === task?.projectId);
  const taskTags = tags.filter(t => task?.tagIds?.includes(t.id));

  const [notes, setNotes] = useState(task?.notes ?? '');
  const [title, setTitle] = useState(task?.title ?? '');
  const [notesChanged, setNotesChanged] = useState(false);
  const [timerState, setTimerState] = useState<TimerState>('idle');
  const [focusMin, setFocusMin] = useState(task?.defaultFocusMin ?? DEFAULT_FOCUS_MIN);
  const [secondsLeft, setSecondsLeft] = useState((task?.defaultFocusMin ?? DEFAULT_FOCUS_MIN) * 60);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showManualLogModal, setShowManualLogModal] = useState(false);
  const [manualMin, setManualMin] = useState(task?.defaultFocusMin?.toString() || '25');
  const [manualStartDate, setManualStartDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showTimePicker, setShowTimePicker] = useState(false);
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
    // end session in storage (simplified â€” just log)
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

  const handleSaveTitle = () => {
    if (title.trim() && title.trim() !== task?.title) {
      updateTask(id ?? '', { title: title.trim() });
    } else {
      setTitle(task?.title ?? ''); // reset if empty
    }
  };

  const handleComplete = async () => {
    if (task?.subtasksJson) {
      try {
        const subtasks = JSON.parse(task.subtasksJson);
        if (subtasks.some((st: any) => !st.completed)) {
          Alert.alert('Subtasks Pending', 'Please complete all subtasks before marking this task as done.');
          return;
        }
      } catch (e) {
        console.error('Failed to parse subtasks for completion check', e);
      }
    }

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

  const handleDelete = () => {
    setShowDeleteModal(true);
  };

  const confirmDelete = async () => {
    setShowDeleteModal(false);
    await deleteTask(id ?? '');
    router.replace('/(tabs)');
  };

  const handleManualLog = async () => {
    const mins = parseInt(manualMin, 10);
    if (isNaN(mins) || mins <= 0) return;
    
    const startedAt = manualStartDate.getTime();
    const endedAt = startedAt + mins * 60000;

    await addFocusSession({
      taskId: id ?? '',
      startedAt: new Date(startedAt).toISOString(),
      endedAt: new Date(endedAt).toISOString(),
      plannedMin: mins,
      actualMin: mins,
    });
    
    // Also update accumulated time on the task
    const currentAccumulated = task?.accumulatedFocusMin || 0;
    const currentSessionCount = task?.sessionCount || 0;
    await updateTask(id ?? '', { 
      accumulatedFocusMin: currentAccumulated + mins,
      sessionCount: currentSessionCount + 1
    });

    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setShowManualLogModal(false);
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
      <View style={{ alignItems: 'center' }}>
        <View style={[styles.header, { width: '100%', maxWidth: isDesktop ? 800 : undefined, paddingTop: topPad + 10, borderBottomColor: colors.border }]}>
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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 16 }}>
          <Pressable onPress={() => router.push(`/new-task?editTaskId=${id}`)} hitSlop={8}>
            <Ionicons name="pencil" size={20} color={colors.foreground} />
          </Pressable>
          <Pressable onPress={handleDelete} hitSlop={8}>
            <Ionicons name="trash-outline" size={20} color={'#e74c3c'} />
          </Pressable>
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
      </View>
      </View>

      {/* Delete Confirmation Modal */}
      <Modal visible={showDeleteModal} transparent animationType="fade" onRequestClose={() => setShowDeleteModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalIconWrap, { backgroundColor: '#e74c3c20' }]}>
              <Ionicons name="trash" size={32} color="#e74c3c" />
            </View>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Delete Task?</Text>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
              This action cannot be undone. Are you sure you want to permanently delete this task?
            </Text>
            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.muted }]} onPress={() => setShowDeleteModal(false)}>
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, { backgroundColor: '#e74c3c' }]} onPress={confirmDelete}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Delete</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Manual Log Modal */}
      <Modal visible={showManualLogModal} transparent animationType="fade" onRequestClose={() => setShowManualLogModal(false)}>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalIconWrap, { backgroundColor: colors.primary + '20' }]}>
              <Ionicons name="time" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Log Manual Time</Text>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground, marginBottom: 16 }]}>
              How many minutes did you work on this task?
            </Text>
            
            <TextInput
              style={[styles.minutesInput, { color: colors.foreground, borderColor: colors.border }]}
              value={manualMin}
              onChangeText={setManualMin}
              keyboardType="number-pad"
              maxLength={4}
            />

            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 20, width: '100%' }}>
              <Pressable 
                onPress={() => setShowDatePicker(true)}
                style={{ flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
              >
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>
                  {manualStartDate.toLocaleDateString()}
                </Text>
              </Pressable>
              
              <Pressable 
                onPress={() => setShowTimePicker(true)}
                style={{ flex: 1, padding: 12, borderRadius: 8, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
              >
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>
                  {manualStartDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </Pressable>
            </View>

            {showDatePicker && (
              <DateTimePicker
                value={manualStartDate}
                mode="date"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowDatePicker(false);
                  if (selectedDate) setManualStartDate(selectedDate);
                }}
              />
            )}

            {showTimePicker && (
              <DateTimePicker
                value={manualStartDate}
                mode="time"
                display="default"
                onChange={(event, selectedDate) => {
                  setShowTimePicker(false);
                  if (selectedDate) setManualStartDate(selectedDate);
                }}
              />
            )}

            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.muted }]} onPress={() => setShowManualLogModal(false)}>
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.primary }]} onPress={handleManualLog}>
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Log Time</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      <ScrollView
        contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, alignItems: isDesktop ? 'center' : 'stretch' }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <View style={{ width: '100%', maxWidth: isDesktop ? 800 : undefined, gap: 24 }}>
          {/* Task title */}
          <TextInput
          value={title}
          onChangeText={setTitle}
          onBlur={handleSaveTitle}
          onSubmitEditing={handleSaveTitle}
          multiline
          style={[styles.taskTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold', padding: 0 }]}
        />

        {/* Focus Mode Call to Action */}
        {task.status !== 'done' && (
          <Pressable 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
              router.push(`/focus/${id}`);
            }}
            style={[styles.focusCta, { backgroundColor: colors.primary }]}
          >
            <View style={styles.focusCtaContent}>
              <View style={[styles.focusIconWrap, { backgroundColor: colors.primaryForeground + '20' }]}>
                <Ionicons name="scan-outline" size={24} color={colors.primaryForeground} />
              </View>
              <View>
                <Text style={[styles.focusCtaTitle, { color: colors.primaryForeground }]}>
                  Enter Focus Mode
                </Text>
                <Text style={[styles.focusCtaSub, { color: colors.primaryForeground, opacity: 0.8 }]}>
                  Open timer controls for this task
                </Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={20} color={colors.primaryForeground} opacity={0.6} />
          </Pressable>
        )}

        {/* Manual Log Button */}
        {task.status !== 'done' && (
          <Pressable 
            onPress={() => {
              Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
              setShowManualLogModal(true);
            }}
            style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 10 }}
          >
            <Ionicons name="time-outline" size={18} color={colors.primary} />
            <Text style={{ marginLeft: 6, color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>Log Time Manually</Text>
          </Pressable>
        )}

        {/* Subtasks */}
        {task.subtasksJson && JSON.parse(task.subtasksJson).length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Subtasks
            </Text>
            <View style={{ gap: 8 }}>
              {JSON.parse(task.subtasksJson).map((st: any, index: number) => {
                const subtasks = JSON.parse(task.subtasksJson || '[]');
                return (
                  <Pressable 
                    key={st.id} 
                    onPress={() => {
                       Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                       const newSubtasks = [...subtasks];
                       newSubtasks[index].completed = !newSubtasks[index].completed;
                       updateTask(id ?? '', { subtasksJson: JSON.stringify(newSubtasks) });
                    }}
                    style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border, gap: 12 }}
                  >
                     <Ionicons name={st.completed ? "checkmark-circle" : "ellipse-outline"} size={22} color={st.completed ? colors.craftColor : colors.mutedForeground} />
                     <Text style={{ flex: 1, color: st.completed ? colors.mutedForeground : colors.foreground, fontFamily: 'Inter_400Regular', textDecorationLine: st.completed ? 'line-through' : 'none' }}>{st.title}</Text>
                  </Pressable>
                );
              })}
            </View>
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
              Created {task.createdAt && task.createdAt !== 'undefined' ? new Date(task.createdAt).toLocaleDateString() : 'Unknown'}
            </Text>
          </View>
          {task.completedAt && task.completedAt !== 'undefined' && (
            <View style={styles.metaRow}>
              <Ionicons name="checkmark-circle-outline" size={15} color={colors.craftColor} />
              <Text style={[styles.metaText, { color: colors.craftColor }]}>
                Completed {new Date(task.completedAt).toLocaleDateString()}
              </Text>
            </View>
          )}

          {project && (
            <View style={styles.metaRow}>
              <Ionicons name="folder-outline" size={15} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                Project: {project.title}
              </Text>
            </View>
          )}

          {task.leverageScore > 0 && (
            <View style={styles.metaRow}>
              <Ionicons name="rocket-outline" size={15} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                Leverage Score: {task.leverageScore}
              </Text>
            </View>
          )}

          {task.scheduledFor && (
            <View style={styles.metaRow}>
              <Ionicons name="calendar-number-outline" size={15} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                Scheduled: {new Date(task.scheduledFor).toLocaleDateString()}
              </Text>
            </View>
          )}

          {task.dueDate && (
            <View style={styles.metaRow}>
              <Ionicons name="flag-outline" size={15} color={colors.mutedForeground} />
              <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
                Due: {new Date(task.dueDate).toLocaleDateString()}
              </Text>
            </View>
          )}

          {taskTags.length > 0 && (
            <View style={styles.metaRow}>
              <Ionicons name="pricetag-outline" size={15} color={colors.mutedForeground} />
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 4 }}>
                {taskTags.map(t => (
                  <Text key={t.id} style={[styles.metaText, { color: colors.mutedForeground }]}>#{t.name}</Text>
                ))}
              </View>
            </View>
          )}
        </View>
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
  focusCta: {
    borderRadius: 16,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    ...Platform.select({
      ios: {
        shadowColor: '#000',
        shadowOffset: { width: 0, height: 4 },
        shadowOpacity: 0.1,
        shadowRadius: 12,
      },
      android: {
        elevation: 4,
      }
    })
  },
  focusCtaContent: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  focusIconWrap: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  focusCtaTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    marginBottom: 4,
  },
  focusCtaSub: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
  },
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
  minutesInput: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    marginBottom: 20,
    width: '100%'
  },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.45)', alignItems: 'center', justifyContent: 'center', padding: 24 },
  modalContent: { width: '100%', maxWidth: 420, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 24, alignItems: 'center' },
  modalIconWrap: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  modalTitle: { fontSize: 20, fontFamily: 'Inter_700Bold', marginBottom: 8, textAlign: 'center' },
  modalDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 20, textAlign: 'center', marginBottom: 20 },
  modalActions: { flexDirection: 'row', gap: 12, width: '100%' },
  modalBtn: { flex: 1, height: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  modalBtnText: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
});


