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
  const { tasks, lifeAreas, completeTask, updateTask, tags, deleteTask, projects, deleteProject } = useAtlas();

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = tomorrowObj.toISOString().split('T')[0];

  const title = useMemo(() => {
    if (filter === 'today') return 'Today';
    if (filter === 'tomorrow') return 'Tomorrow';
    if (filter === 'planned') return 'Planned';
    if (filter === 'overdue') return 'Overdue';
    if (filter === 'completed') return 'Completed';
    if (date && date !== 'undefined') return new Date(date).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' });
    if (tagId) return tags.find(t => t.id === tagId)?.name || 'Tag';
    return 'Tasks';
  }, [filter, date, tagId, tags]);

  const completedProjects = useMemo(() => {
    if (filter !== 'completed') return [];
    return projects.filter(p => p.status === 'completed');
  }, [projects, filter]);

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
      if (filter === 'overdue') result = result.filter(t => !t.scheduledFor || t.scheduledFor < todayStr);
    }

    if (date) {
      result = tasks.filter(t => t.status !== 'done' && t.scheduledFor?.startsWith(date));
    }

    if (tagId) {
      result = result.filter(t => t.tagIds?.includes(tagId));
    }

    return result.sort((a, b) => b.leverageScore - a.leverageScore);
  }, [tasks, filter, date, tagId]);

  const timelineItems = useMemo(() => {
    let items: any[] = [];
    
    // Add tasks
    filteredTasks.forEach(t => {
      items.push({ type: 'task', data: t, timestamp: t.completedAt || t.createdAt || '' });
    });

    // Add projects if filter is completed
    if (filter === 'completed') {
      completedProjects.forEach(p => {
        items.push({ type: 'project', data: p, timestamp: p.completedAt || p.createdAt || '' });
      });
    }

    // Sort by timestamp (newest first for completed)
    if (filter === 'completed') {
      items.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
    }

    return items;
  }, [filteredTasks, completedProjects, filter]);

  // Calculate Header Stats
  const estimatedMinutes = filteredTasks.reduce((sum, t) => sum + (t.estimateMin || 0), 0);
  const incompleteCount = filteredTasks.filter(t => t.status !== 'done').length;
  const timeSpentMinutes = filteredTasks.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  const completedCount = filteredTasks.filter(t => t.status === 'done').length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={{ flex: 1, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          {title}
        </Text>
        <View style={{ width: 28 }} />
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
        {filter !== 'completed' && (
          <Pressable 
            style={[styles.quickAdd, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => router.push('/new-task')}
          >
            <Ionicons name="add" size={24} color={colors.mutedForeground} />
            <Text style={[styles.quickAddText, { color: colors.mutedForeground }]}>Add a task...</Text>
          </Pressable>
        )}

        {timelineItems.length === 0 ? (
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
          timelineItems.map((item, index) => {
            if (item.type === 'task') {
              const task = item.data;
              const taskTags = tags.filter(t => task.tagIds?.includes(t.id));
              return (
                <View key={`task-${task.id}`} style={styles.taskContainer}>
                  {filter === 'completed' ? (
                    <Text style={{ fontSize: 11, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, marginBottom: 6, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>Task</Text>
                  ) : null}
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
            } else {
              const project = item.data;
              return (
                <View key={`project-${project.id}`} style={styles.taskContainer}>
                  <Text style={{ fontSize: 11, fontFamily: 'Inter_600SemiBold', color: colors.primary, marginBottom: 6, marginLeft: 4, textTransform: 'uppercase', letterSpacing: 0.5 }}>Project</Text>
                  <View style={[{ padding: 16, borderRadius: 12, borderWidth: 1, backgroundColor: colors.card, borderColor: colors.border, opacity: 0.7 }]}>
                    <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                      <Ionicons name="checkmark-circle" size={24} color={colors.primary} />
                      <View style={{ flex: 1 }}>
                        <Text style={{ fontSize: 16, fontFamily: 'Inter_500Medium', color: colors.mutedForeground, textDecorationLine: 'line-through' }}>{project.title}</Text>
                        {project.completedAt ? (
                          <Text style={{ fontSize: 12, fontFamily: 'Inter_400Regular', color: colors.mutedForeground, marginTop: 4 }}>
                            Completed {new Date(project.completedAt).toLocaleDateString()}
                          </Text>
                        ) : null}
                      </View>
                      <Pressable hitSlop={15} onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                        deleteProject(project.id);
                      }}>
                        <Ionicons name="trash-outline" size={20} color="#e74c3c" />
                      </Pressable>
                    </View>
                  </View>
                </View>
              );
            }
          })
        )}
      </ScrollView>
      </View>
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

