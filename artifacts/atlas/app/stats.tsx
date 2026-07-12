import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { Calendar } from 'react-native-calendars';
import { BarChart } from 'react-native-chart-kit';
import { Ionicons } from '@expo/vector-icons';

const { width } = Dimensions.get('window');

const getLocalYMD = (d: Date) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

const getPastDays = (numDays: number) => {
  return Array.from({length: numDays}, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (numDays - 1 - i));
    return getLocalYMD(d);
  });
};

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, focusSessions, lifeAreas } = useAtlas();
  const topPad = insets.top;

  const [chartMode, setChartMode] = useState<'Daily'|'Weekly'|'Monthly'|'Yearly'>('Daily');

  // --- Phase 1: Core Stats ---
  const todayStr = getLocalYMD(new Date());
  
  const now = new Date();
  const dayOfWeek = now.getDay() || 7; 
  const monday = new Date(now);
  monday.setDate(now.getDate() - dayOfWeek + 1);
  const mondayStr = getLocalYMD(monday);

  let todayFocusMin = 0;
  let weekFocusMin = 0;
  let totalFocusMin = 0;

  let todayPomodoros = 0;
  let weekPomodoros = 0;
  let totalPomodoros = 0;

  focusSessions.forEach(s => {
    const date = getLocalYMD(new Date(s.startedAt));
    const min = s.actualMin || 0;
    totalFocusMin += min;
    totalPomodoros += 1;
    
    if (date >= mondayStr) {
      weekFocusMin += min;
      weekPomodoros += 1;
    }
    
    if (date === todayStr) {
      todayFocusMin += min;
      todayPomodoros += 1;
    }
  });

  const StatBlock = ({ label, val, subLabel }: { label: string, val: string | number, subLabel?: string }) => (
    <View style={styles.statBlock}>
      <Text style={[styles.statVal, { color: colors.primary }]}>{val}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
      {subLabel && <Text style={[styles.statSubLabel, { color: colors.muted }]}>{subLabel}</Text>}
    </View>
  );

  // --- Phase 2: Pomodoro Records (Heatmap) ---
  const last7Days = useMemo(() => getPastDays(7), []);
  const recordsGrid = useMemo(() => {
    // 7 rows (days), 24 cols (hours)
    const grid: (string|null)[][] = Array(7).fill(null).map(() => Array(24).fill(null));
    
    focusSessions.forEach(s => {
      const date = getLocalYMD(new Date(s.startedAt));
      const dayIndex = last7Days.indexOf(date);
      if (dayIndex !== -1) {
        const hour = new Date(s.startedAt).getHours();
        const task = tasks.find(t => t.id === s.taskId);
        let color = colors.primary;
        if (task) {
          if (task.priority === 'high') color = colors.healthColor;
          else if (task.priority === 'medium') color = colors.businessColor;
          else if (task.priority === 'low') color = colors.craftColor;
        }
        grid[dayIndex][hour] = color;
      }
    });
    return grid;
  }, [focusSessions, last7Days, tasks, colors]);

  // --- Phase 3: Daily Focus Goal ---
  const DAILY_GOAL_MIN = 240; // 4 hours
  const goalStats = useMemo(() => {
    const dailyMins: Record<string, number> = {};
    focusSessions.forEach(s => {
      const d = getLocalYMD(new Date(s.startedAt));
      dailyMins[d] = (dailyMins[d] || 0) + (s.actualMin || 0);
    });
    const focusDaysCount = Object.keys(dailyMins).length;
    const goalMetCount = Object.values(dailyMins).filter(m => m >= DAILY_GOAL_MIN).length;
    const rate = focusDaysCount > 0 ? Math.round((goalMetCount / focusDaysCount) * 100) : 0;
    
    const marks: Record<string, any> = {};
    Object.entries(dailyMins).forEach(([date, mins]) => {
      if (mins >= DAILY_GOAL_MIN) {
        marks[date] = { marked: true, dotColor: '#6B9E6E' };
      } else if (mins > 0) {
        marks[date] = { marked: true, dotColor: '#C87941' };
      }
    });

    return { focusDaysCount, goalMetCount, rate, marks };
  }, [focusSessions]);

  // --- Phase 4: Dynamic Focus Chart ---
  const chartData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    
    if (chartMode === 'Daily') {
      const days = getPastDays(7);
      days.forEach(d => {
        const [y, m, day] = d.split('-');
        const localDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
        labels.push(localDate.toLocaleDateString('en-US', { weekday: 'short' }));
        const mins = focusSessions.filter(s => getLocalYMD(new Date(s.startedAt)) === d).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      });
    } else if (chartMode === 'Weekly') {
      for (let i = 3; i >= 0; i--) {
        labels.push(`W${4-i}`);
        const end = new Date(); end.setDate(end.getDate() - i*7);
        const start = new Date(end); start.setDate(start.getDate() - 7);
        const mins = focusSessions.filter(s => {
          const d = new Date(s.startedAt);
          return d > start && d <= end;
        }).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      }
    } else if (chartMode === 'Monthly') {
      for (let i = 5; i >= 0; i--) {
        const d = new Date(); d.setMonth(d.getMonth() - i);
        labels.push(d.toLocaleDateString('en-US', { month: 'short' }));
        const monthStr = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
        const mins = focusSessions.filter(s => {
          const sd = new Date(s.startedAt);
          return sd.getFullYear() === d.getFullYear() && sd.getMonth() === d.getMonth();
        }).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      }
    } else {
      const year = new Date().getFullYear();
      labels.push(`${year-1}`, `${year}`);
      for(let y of [year-1, year]) {
        const mins = focusSessions.filter(s => new Date(s.startedAt).getFullYear() === y).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      }
    }
    return { labels: labels.length ? labels : [''], data: data.length ? data : [0] };
  }, [chartMode, focusSessions]);

  return (
    <ScrollView 
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingBottom: 100 }}
    >
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Ionicons name="arrow-back" size={24} color={colors.foreground} onPress={() => router.back()} style={{ marginRight: 12 }} />
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Statistics
        </Text>
      </View>

      {/* Top Overview Grid */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, margin: 16, padding: 20 }]}>
        <View style={styles.gridRow}>
          <StatBlock label="Total Focus Time" subLabel="(h)" val={(totalFocusMin / 60).toFixed(1)} />
          <StatBlock label="Focus Time This Week" subLabel="(h)" val={(weekFocusMin / 60).toFixed(1)} />
          <StatBlock label="Focus Time Today" subLabel="(h)" val={(todayFocusMin / 60).toFixed(1)} />
        </View>
        <View style={[styles.gridRow, { marginTop: 24 }]}>
          <StatBlock label="Total Pomodoros Completed" val={totalPomodoros} />
          <StatBlock label="Pomodoros Completed This Week" val={weekPomodoros} />
          <StatBlock label="Pomodoros Completed Today" val={todayPomodoros} />
        </View>
      </View>

      {/* Pomodoro Records Heatmap */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: 16, padding: 16, marginBottom: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>Pomodoro Records</Text>
        
        <View style={styles.heatmapWrapper}>
          <View style={styles.heatmapXAxis}>
            {[0, 4, 8, 12, 16, 20].map(h => (
              <Text key={h} style={[styles.heatmapLabel, { color: colors.mutedForeground, left: `${(h / 24) * 100}%` as any }]}>
                {h}:00
              </Text>
            ))}
          </View>
          
          <View style={[styles.heatmapGrid, { borderColor: colors.border }]}>
            {recordsGrid.map((row, rIndex) => (
              <View key={rIndex} style={styles.heatmapRow}>
                {row.map((cellColor, cIndex) => (
                  <View 
                    key={cIndex} 
                    style={[
                      styles.heatmapCell, 
                      { 
                        backgroundColor: cellColor || 'transparent',
                        borderRightColor: colors.border,
                        borderBottomColor: colors.border,
                      }
                    ]} 
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>

      {/* Daily Focus Goal */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: 16, padding: 0, overflow: 'hidden', marginBottom: 16 }]}>
        <View style={{ padding: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold', marginBottom: 4 }]}>Daily Focus Goal</Text>
            <View style={[styles.goalBadge, { backgroundColor: colors.primary + '18' }]}>
              <Text style={{ color: colors.primary, fontSize: 12, fontFamily: 'Inter_600SemiBold' }}>Goal: {DAILY_GOAL_MIN / 60}h</Text>
            </View>
          </View>
          <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
            Focus days: {goalStats.focusDaysCount}, Goal-met days: {goalStats.goalMetCount}, Completion rate: {goalStats.rate}%
          </Text>
        </View>
        <Calendar
          markedDates={goalStats.marks}
          theme={{
            backgroundColor: colors.card,
            calendarBackground: colors.card,
            textSectionTitleColor: colors.mutedForeground,
            selectedDayBackgroundColor: colors.primary,
            selectedDayTextColor: colors.primaryForeground,
            todayTextColor: colors.primary,
            dayTextColor: colors.foreground,
            textDisabledColor: colors.muted,
            dotColor: colors.primary,
            monthTextColor: colors.foreground,
            textDayFontFamily: 'Inter_400Regular',
            textMonthFontFamily: 'Inter_600SemiBold',
          }}
        />
      </View>

      {/* Dynamic Focus Time Chart */}
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginHorizontal: 16, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold', marginBottom: 16 }]}>Focus Time</Text>
        
        <View style={[styles.toggleRow, { backgroundColor: colors.background, borderColor: colors.border }]}>
          {['Daily', 'Weekly', 'Monthly', 'Yearly'].map(mode => {
            const active = chartMode === mode;
            return (
              <Pressable 
                key={mode}
                onPress={() => setChartMode(mode as any)}
                style={[styles.toggleBtn, active && { backgroundColor: colors.card, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 2, elevation: 2 }]}
              >
                <Text style={{ 
                  color: active ? colors.foreground : colors.mutedForeground,
                  fontFamily: active ? 'Inter_600SemiBold' : 'Inter_400Regular',
                  fontSize: 13
                }}>
                  {mode}
                </Text>
              </Pressable>
            )
          })}
        </View>

        <View style={{ alignItems: 'center', marginTop: 16 }}>
          <BarChart
            data={{
              labels: chartData.labels,
              datasets: [{ data: chartData.data }]
            }}
            width={width - 64}
            height={220}
            yAxisSuffix=""
            yAxisLabel=""
            chartConfig={{
              backgroundColor: colors.card,
              backgroundGradientFrom: colors.card,
              backgroundGradientTo: colors.card,
              decimalPlaces: 0,
              color: (opacity = 1) => colors.primary,
              labelColor: (opacity = 1) => colors.mutedForeground,
              barPercentage: 0.5,
              fillShadowGradientFrom: colors.primary,
              fillShadowGradientFromOpacity: 1,
              fillShadowGradientTo: colors.primary,
              fillShadowGradientToOpacity: 0.6,
            }}
            style={{ borderRadius: 16 }}
            withInnerLines={true}
            showBarTops={false}
          />
        </View>
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 24 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
  },
  gridRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  statBlock: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: 4,
  },
  statVal: {
    fontSize: 26,
    fontFamily: 'Inter_700Bold',
    marginBottom: 4,
  },
  statLabel: {
    fontSize: 11,
    textAlign: 'center',
    fontFamily: 'Inter_500Medium',
  },
  statSubLabel: {
    fontSize: 10,
    marginTop: 2,
  },
  sectionTitle: {
    fontSize: 18,
  },
  heatmapWrapper: {
    marginTop: 16,
  },
  heatmapXAxis: {
    height: 20,
    width: '100%',
    position: 'relative',
    marginBottom: 4,
  },
  heatmapLabel: {
    position: 'absolute',
    fontSize: 10,
    transform: [{ translateX: -10 }],
  },
  heatmapGrid: {
    borderWidth: 1,
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
  heatmapRow: {
    flexDirection: 'row',
    height: 24,
  },
  heatmapCell: {
    flex: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
  goalBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  toggleRow: {
    flexDirection: 'row',
    borderRadius: 8,
    borderWidth: 1,
    padding: 2,
  },
  toggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    borderRadius: 6,
  }
});

