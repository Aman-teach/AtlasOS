import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, Pressable, Platform, ScrollView, Alert } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Calendar, DateData } from 'react-native-calendars';
import { useAtlas } from '@/context/AtlasContext';
import { TaskCard } from '@/components/tasks/TaskCard';
import * as Haptics from 'expo-haptics';

// Helper to get YYYY-MM-DD in local time
function getLocalYMD(date: Date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function TasksCalendarScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, tags, completeTask, deleteTask } = useAtlas();
  
  const [selectedDate, setSelectedDate] = useState<string>(getLocalYMD(new Date()));

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  // Mark dates that have tasks scheduled
  const markedDates = useMemo(() => {
    const marks: Record<string, any> = {};
    const activeTasks = tasks.filter(t => t.status !== 'done');
    
    for (const task of activeTasks) {
      if (task.scheduledFor) {
        const dateStr = task.scheduledFor.split('T')[0];
        marks[dateStr] = {
          marked: true,
          dotColor: colors.primary,
        };
      }
    }
    
    // Always mark today slightly if not selected
    const todayStr = getLocalYMD(new Date());
    if (!marks[todayStr]) {
      marks[todayStr] = { marked: false };
    }

    if (marks[selectedDate]) {
        marks[selectedDate].selected = true;
        marks[selectedDate].selectedColor = colors.primary + '20';
        marks[selectedDate].selectedTextColor = colors.primary;
    } else {
        marks[selectedDate] = {
            selected: true,
            selectedColor: colors.primary + '20',
            selectedTextColor: colors.primary,
        };
    }

    return marks;
  }, [tasks, colors, selectedDate]);

  const onDayPress = (day: DateData) => {
    setSelectedDate(day.dateString);
  };

  const selectedTasks = useMemo(() => {
    return tasks.filter(t => {
      const isScheduledForDay = t.scheduledFor?.startsWith(selectedDate);
      const isCompletedOnDay = t.status === 'done' && t.completedAt?.startsWith(selectedDate);
      return isScheduledForDay || isCompletedOnDay;
    }).sort((a, b) => b.leverageScore - a.leverageScore);
  }, [tasks, selectedDate]);

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={{ flex: 1, maxWidth: 900, width: '100%', alignSelf: 'center' }}>
        <View style={[styles.header, { paddingTop: topPad + 12 }]}>
          <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Calendar
        </Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView style={styles.content} showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 100 }}>
        <Calendar
          current={selectedDate}
          onDayPress={onDayPress}
          markedDates={markedDates}
          theme={{
            backgroundColor: colors.background,
            calendarBackground: colors.background,
            textSectionTitleColor: colors.mutedForeground,
            selectedDayBackgroundColor: colors.primary,
            selectedDayTextColor: colors.primaryForeground,
            todayTextColor: colors.primary,
            dayTextColor: colors.foreground,
            textDisabledColor: colors.mutedForeground + '50',
            dotColor: colors.primary,
            selectedDotColor: colors.primary,
            arrowColor: colors.primary,
            monthTextColor: colors.foreground,
            indicatorColor: colors.primary,
            textDayFontFamily: 'Inter_400Regular',
            textMonthFontFamily: 'Inter_600SemiBold',
            textDayHeaderFontFamily: 'Inter_500Medium',
            textDayFontSize: 16,
            textMonthFontSize: 18,
            textDayHeaderFontSize: 14,
          }}
        />
        
        <View style={styles.tasksHeader}>
           <Text style={[styles.tasksTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
             {selectedDate === getLocalYMD(new Date()) ? "Today's Tasks" : new Date(selectedDate).toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
           </Text>
           <Text style={[styles.tasksCount, { color: colors.mutedForeground }]}>
             {selectedTasks.length} {selectedTasks.length === 1 ? 'task' : 'tasks'}
           </Text>
        </View>

        {selectedTasks.length === 0 ? (
          <View style={[styles.infoBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="information-circle-outline" size={24} color={colors.primary} />
            <Text style={[styles.infoText, { color: colors.foreground }]}>
              No tasks scheduled for this day. Tap the plus button to add something.
            </Text>
          </View>
        ) : (
          <View style={styles.tasksList}>
            {selectedTasks.map(task => {
              const taskTags = tags.filter(t => task.tagIds?.includes(t.id));
              return (
                <TaskCard
                  key={task.id}
                  task={task}
                  tags={taskTags}
                  onComplete={() => {
                    if (task.status !== 'done') {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      completeTask(task.id);
                    }
                  }}
                  onDelete={() => {
                    Alert.alert('Delete Task', 'Are you sure?', [
                      { text: 'Cancel', style: 'cancel' },
                      { text: 'Delete', style: 'destructive', onPress: () => deleteTask(task.id) }
                    ]);
                  }}
                  onPress={() => router.push(`/task/${task.id}`)}
                  onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                />
              );
            })}
          </View>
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
    paddingBottom: 24,
  },
  backBtn: { padding: 4 },
  headerTitle: { fontSize: 20 },
  content: {
    paddingHorizontal: 16,
  },
  tasksHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 32,
    marginBottom: 16,
    paddingHorizontal: 4,
  },
  tasksTitle: {
    fontSize: 18,
  },
  tasksCount: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  tasksList: {
    gap: 0,
  },
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 16,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
  }
});
