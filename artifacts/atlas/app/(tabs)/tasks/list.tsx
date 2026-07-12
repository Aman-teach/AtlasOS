import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { TaskCard } from '@/components/tasks/TaskCard';
import { TaskListHeader } from '@/components/tasks/TaskListHeader';
import * as Haptics from 'expo-haptics';

export default function TasksListScreen() {
  const { filter, date, tagId } = useLocalSearchParams<{ filter?: string, date?: string, tagId?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, lifeAreas, completeTask, updateTask, tags, deleteTask } = useAtlas();

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = tomorrowObj.toISOString().split('T')[0];

  const title = useMemo(() => {
    if (filter === 'today') return 'Today';
    if (filter === 'tomorrow') return 'Tomorrow';
    if (filter === 'planned') return 'Planned';
    if (filter === 'completed') return 'Completed';
    if (date) return new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    if (tagId) return tags.find(t => t.id === tagId)?.name || 'Tag';
    return 'Tasks';
  }, [filter, date, tagId, tags]);

  const filteredTasks = useMemo(() => {
    let result = tasks;

    // Apply main filters
    if (filter === 'completed') {
      result = result.filter(t => t.status === 'done');
    } else {
      result = result.filter(t => t.status !== 'done');
      if (filter === 'today') result = result.filter(t => t.scheduledFor?.startsWith(todayStr));
      if (filter === 'tomorrow') result = result.filter(t => t.scheduledFor?.startsWith(tomorrowStr));
      if (filter === 'planned') result = result.filter(t => t.scheduledFor && t.scheduledFor > tomorrowStr);
    }

    if (date) {
      result = tasks.filter(t => t.status !== 'done' && t.scheduledFor?.startsWith(date));
    }

    if (tagId) {
      result = result.filter(t => t.tagIds?.includes(tagId));
    }

    return result.sort((a, b) => b.leverageScore - a.leverageScore);
  }, [tasks, filter, date, tagId]);

  // Calculate Header Stats
  const estimatedMinutes = filteredTasks.reduce((sum, t) => sum + (t.estimateMin || 0), 0);
  const incompleteCount = filteredTasks.filter(t => t.status !== 'done').length;
  const timeSpentMinutes = filteredTasks.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  const completedCount = filteredTasks.filter(t => t.status === 'done').length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          {title}
        </Text>
        <View style={{ width: 28 }} /> {/* Spacer to center title */}
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        <TaskListHeader 
          estimatedMinutes={estimatedMinutes}
          incompleteCount={incompleteCount}
          timeSpentMinutes={timeSpentMinutes}
          completedCount={completedCount}
        />

        {/* Input box to add task (simulated for now, can open modal later) */}
        <Pressable 
          style={[styles.quickAdd, { backgroundColor: colors.card, borderColor: colors.border }]}
          onPress={() => router.push('/(tabs)/tasks/new')}
        >
          <Ionicons name="add" size={24} color={colors.mutedForeground} />
          <Text style={[styles.quickAddText, { color: colors.mutedForeground }]}>Add a task...</Text>
        </Pressable>

        {filteredTasks.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="document-text-outline" size={48} color={colors.border} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              No Task
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Tap the input box above to add a new task
            </Text>
          </View>
        ) : (
          filteredTasks.map(task => {
            const taskTags = tags.filter(t => task.tagIds?.includes(t.id));
            return (
              <View key={task.id} style={styles.taskContainer}>
                <TaskCard
                  task={task}
                  tags={taskTags}
                  onComplete={() => {
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                    if (task.status !== 'done') completeTask(task.id);
                    else updateTask(task.id, { status: 'todo', completedAt: undefined });
                  }}
                  onPress={() => router.push(`/task/${task.id}`)}
                  onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                  onDelete={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                    deleteTask(task.id);
                  }}
                />
              </View>
            );
          })
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 20 },
  quickAdd: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    gap: 12,
    marginBottom: 24,
  },
  quickAddText: {
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  taskContainer: {
    marginBottom: 12,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 40,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    marginTop: 16,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  }
});

