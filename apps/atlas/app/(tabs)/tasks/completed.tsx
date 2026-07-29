import React, { useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';

// Helper to get YYYY-MM-DD in local time
function getLocalYMD(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

type TimelineEntry = {
  id: string;
  type: 'task' | 'session';
  dateStr: string;
  timestamp: string;
  taskTitle: string;
  duration?: number;
  startTime?: string;
  endTime?: string;
  completedAt?: string;
};

export default function CompletedHistoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, focusSessions, deleteTask, deleteFocusSession } = useAtlas();

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const groupedTimeline = useMemo(() => {
    const entries: TimelineEntry[] = [];
    
    // Add completed tasks
    for (const task of tasks) {
      if (task.status === 'done' && task.completedAt) {
        entries.push({
          id: `t_${task.id}`,
          type: 'task',
          dateStr: getLocalYMD(new Date(task.completedAt)),
          timestamp: task.completedAt,
          taskTitle: task.title,
          completedAt: task.completedAt,
        });
      }
    }

    // Add completed focus sessions
    for (const session of focusSessions) {
      if (session.endedAt && session.actualMin !== undefined && session.actualMin > 0) {
        const t = tasks.find(x => x.id === session.taskId);
        entries.push({
          id: `s_${session.id}`,
          type: 'session',
          dateStr: getLocalYMD(new Date(session.endedAt)),
          timestamp: session.endedAt,
          taskTitle: t?.title || 'No Task Specified',
          duration: session.actualMin,
          startTime: session.startedAt,
          endTime: session.endedAt,
        });
      }
    }

    // Sort entries globally (newest first)
    entries.sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

    // Group by dateStr
    const groups: Record<string, TimelineEntry[]> = {};
    for (const e of entries) {
      if (!groups[e.dateStr]) groups[e.dateStr] = [];
      groups[e.dateStr].push(e);
    }

    // Convert to sorted array of groups
    const sortedDates = Object.keys(groups).sort((a, b) => b.localeCompare(a));
    return sortedDates.map(date => ({
      date,
      entries: groups[date]
    }));
  }, [tasks, focusSessions]);

  const formatTime = (isoString?: string) => {
    if (!isoString) return '';
    const d = new Date(isoString);
    return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const formatDateHeader = (dateStr: string) => {
    const d = new Date(dateStr);
    // Add timezone offset to prevent date shifting
    const localD = new Date(d.getTime() + d.getTimezoneOffset() * 60000);
    return localD.toLocaleDateString('en-US', { weekday: 'long', day: 'numeric', month: 'long' });
  };

  const formatDurationStr = (min: number) => {
    if (min < 60) return `${min}m`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m > 0 ? `${h}h ${m}m` : `${h}h`;
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={{ flex: 1, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.header, { paddingTop: topPad + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Completed
        </Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        {groupedTimeline.length === 0 ? (
          <View style={styles.empty}>
            <Ionicons name="time-outline" size={48} color={colors.border} />
            <Text style={[styles.emptyTitle, { color: colors.foreground }]}>No History</Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Completed tasks and Pomodoro sessions will appear here.
            </Text>
          </View>
        ) : (
          groupedTimeline.map(group => {
            // Calculate stats
            const totalDuration = group.entries
              .filter(e => e.type === 'session')
              .reduce((sum, e) => sum + (e.duration || 0), 0);
            
            const tasksCompleted = group.entries.filter(e => e.type === 'task').length;

            return (
              <View key={group.date} style={styles.groupContainer}>
                {/* Date Header */}
                <View style={styles.groupHeader}>
                  <Text style={[styles.groupDate, { color: colors.foreground }]}>
                    {formatDateHeader(group.date)}
                  </Text>
                  <View style={styles.groupStats}>
                    <Text style={[styles.groupStatText, { color: colors.mutedForeground }]}>
                      Focus: <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>{formatDurationStr(totalDuration)}</Text>
                    </Text>
                    <Text style={[styles.groupStatText, { color: colors.mutedForeground }]}>
                      Completed: <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>{tasksCompleted} tasks</Text>
                    </Text>
                  </View>
                </View>

                {/* Entries */}
                <View style={[styles.cardGroup, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {group.entries.map((entry, index) => {
                    const isLast = index === group.entries.length - 1;
                    
                    if (entry.type === 'task') {
                      return (
                        <View key={entry.id} style={[styles.entryRow, !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                          <View style={[styles.iconContainer, { backgroundColor: colors.healthColor + '20' }]}>
                            <Ionicons name="checkmark" size={16} color={colors.healthColor} />
                          </View>
                          <View style={styles.entryContent}>
                            <Text style={[styles.entryTitle, { color: colors.mutedForeground, textDecorationLine: 'line-through' }]}>
                              {entry.taskTitle}
                            </Text>
                          </View>
                          <Text style={[styles.entryTime, { color: colors.mutedForeground, marginRight: 8 }]}>
                            {formatTime(entry.completedAt)}
                          </Text>
                          <Pressable hitSlop={8} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); deleteTask(entry.id.replace('t_', '')); }}>
                            <Ionicons name="trash-outline" size={18} color="#e74c3c" />
                          </Pressable>
                        </View>
                      );
                    } else {
                      return (
                        <View key={entry.id} style={[styles.entryRow, !isLast && { borderBottomWidth: 1, borderBottomColor: colors.border }]}>
                          <View style={[styles.iconContainer, { backgroundColor: colors.primary + '20' }]}>
                            <Ionicons name="timer" size={16} color={colors.primary} />
                          </View>
                          <View style={styles.entryContent}>
                            <Text style={[styles.entryTitle, { color: colors.foreground }]}>
                              {entry.taskTitle}
                            </Text>
                            <Text style={[styles.entrySub, { color: colors.mutedForeground }]}>
                              {entry.duration}minutes
                            </Text>
                          </View>
                          <View style={styles.sessionTimeBlock}>
                            <Text style={[styles.sessionTimeText, { color: colors.mutedForeground }]}>{formatTime(entry.startTime)}</Text>
                            <View style={[styles.timeDivider, { backgroundColor: colors.border }]} />
                            <Text style={[styles.sessionTimeText, { color: colors.mutedForeground }]}>{formatTime(entry.endTime)}</Text>
                          </View>
                          <Pressable hitSlop={8} style={{ marginLeft: 8 }} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); deleteFocusSession(entry.id.replace('s_', '')); }}>
                            <Ionicons name="trash-outline" size={18} color="#e74c3c" />
                          </Pressable>
                        </View>
                      );
                    }
                  })}
                </View>
              </View>
            );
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
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 60,
    gap: 8,
  },
  emptyTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  groupContainer: {
    marginBottom: 32,
  },
  groupHeader: {
    marginBottom: 12,
  },
  groupDate: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 4,
  },
  groupStats: {
    flexDirection: 'row',
    gap: 16,
  },
  groupStatText: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  cardGroup: {
    borderRadius: 12,
    borderWidth: 1,
    overflow: 'hidden',
  },
  entryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    gap: 12,
  },
  iconContainer: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  entryContent: {
    flex: 1,
    justifyContent: 'center',
  },
  entryTitle: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  entrySub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  entryTime: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  sessionTimeBlock: {
    alignItems: 'center',
  },
  sessionTimeText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  timeDivider: {
    width: 1,
    height: 6,
    marginVertical: 2,
  }
});
