import React, { useMemo } from 'react';
import { View, Text, StyleSheet, Pressable, Platform } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { Calendar, DateData } from 'react-native-calendars';
import { useAtlas } from '@/context/AtlasContext';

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
  const { tasks } = useAtlas();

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
    
    // Always mark today
    const todayStr = getLocalYMD(new Date());
    if (!marks[todayStr]) {
      marks[todayStr] = { marked: false };
    }
    marks[todayStr].selected = true;
    marks[todayStr].selectedColor = colors.primary + '20';
    marks[todayStr].selectedTextColor = colors.primary;

    return marks;
  }, [tasks, colors]);

  const onDayPress = (day: DateData) => {
    router.push(`/(tabs)/tasks/list?date=${day.dateString}`);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-back" size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Calendar
        </Text>
        <View style={{ width: 28 }} />
      </View>

      <View style={styles.content}>
        <Calendar
          current={getLocalYMD(new Date())}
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
        
        <View style={[styles.infoBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="information-circle-outline" size={24} color={colors.primary} />
          <Text style={[styles.infoText, { color: colors.foreground }]}>
            Tap any date to view or plan tasks for that specific day. Dots indicate active tasks scheduled.
          </Text>
        </View>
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
  infoBox: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 32,
    gap: 12,
  },
  infoText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
  }
});
