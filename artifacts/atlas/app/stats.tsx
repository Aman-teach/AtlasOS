import React, { useMemo, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Dimensions, Pressable, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { ArrowLeft, Clock, CheckSquare, Flame, Award, Zap, AlertCircle, BarChart2, ShieldAlert, Calendar } from 'lucide-react-native';
import { calculateHabitStats } from '@/utils/habitStats';
import { Fonts, UI } from '@/constants/theme';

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

type TabType = 'focus' | 'tasks' | 'habits';

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, focusSessions, lifeAreas, habits, habitLogs, isLoading, projects } = useAtlas();
  const topPad = insets.top;

  const [activeTab, setActiveTab] = useState<TabType>('focus');
  const [chartMode, setChartMode] = useState<'Daily'|'Weekly'>('Daily');

  const todayStr = getLocalYMD(new Date());
  const now = new Date();
  const dayOfWeek = now.getDay() || 7; 
  const monday = new Date(now);
  monday.setDate(now.getDate() - dayOfWeek + 1);
  const mondayStr = getLocalYMD(monday);

  // ==========================================
  // DATA COMPUTATIONS: FOCUS TAB
  // ==========================================
  const focusStats = useMemo(() => {
    let todayFocusMin = 0;
    let weekFocusMin = 0;
    let totalFocusMin = 0;
    let todayPomos = 0;
    let weekPomos = 0;
    let totalPomos = 0;

    focusSessions.forEach(s => {
      const date = getLocalYMD(new Date(s.startedAt));
      const min = s.actualMin || 0;
      totalFocusMin += min;
      totalPomos += 1;
      
      if (date >= mondayStr) {
        weekFocusMin += min;
        weekPomos += 1;
      }
      if (date === todayStr) {
        todayFocusMin += min;
        todayPomos += 1;
      }
    });

    return {
      todayFocusHours: (todayFocusMin / 60).toFixed(1),
      weekFocusHours: (weekFocusMin / 60).toFixed(1),
      totalFocusHours: (totalFocusMin / 60).toFixed(1),
      todayPomos,
      weekPomos,
      totalPomos,
      todayFocusMin
    };
  }, [focusSessions, mondayStr, todayStr]);

  const last7Days = useMemo(() => getPastDays(7), []);
  const recordsGrid = useMemo(() => {
    const grid: (string|null)[][] = Array(7).fill(null).map(() => Array(24).fill(null));
    focusSessions.forEach(s => {
      const date = getLocalYMD(new Date(s.startedAt));
      const dayIndex = last7Days.indexOf(date);
      if (dayIndex !== -1) {
        const hour = new Date(s.startedAt).getHours();
        const task = tasks.find(t => t.id === s.taskId);
        let cellColor = colors.primary; 
        if (task) {
          if (task.priority === 'high') cellColor = colors.healthColor;
          else if (task.priority === 'medium') cellColor = colors.businessColor;
          else if (task.priority === 'low') cellColor = colors.craftColor;
        }
        grid[dayIndex][hour] = cellColor;
      }
    });
    return grid;
  }, [focusSessions, last7Days, tasks, colors]);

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
    
    // Get last 7 days of goal success
    const weeklyGoalSuccess = getPastDays(7).map(date => {
      const mins = dailyMins[date] || 0;
      return {
        date,
        mins,
        met: mins >= DAILY_GOAL_MIN
      };
    });

    return { focusDaysCount, goalMetCount, rate, weeklyGoalSuccess };
  }, [focusSessions]);

  const focusChartData = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    
    if (chartMode === 'Daily') {
      const days = getPastDays(7);
      days.forEach(d => {
        const [y, m, day] = d.split('-');
        const localDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(day));
        labels.push(localDate.toLocaleDateString('en-US', { weekday: 'narrow' }));
        const mins = focusSessions.filter(s => getLocalYMD(new Date(s.startedAt)) === d).reduce((acc, s) => acc + (s.actualMin || 0), 0);
        data.push(Math.round(mins / 60 * 10) / 10);
      });
    } else {
      // 4 Weeks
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
    }
    return { labels, data };
  }, [chartMode, focusSessions]);

  // ==========================================
  // DATA COMPUTATIONS: TASKS TAB
  // ==========================================
  const taskStats = useMemo(() => {
    const total = tasks.length;
    const completed = tasks.filter(t => t.status === 'done').length;
    const pending = total - completed;
    const completionRate = total > 0 ? Math.round((completed / total) * 100) : 0;

    let highCompleted = 0, highTotal = 0;
    let medCompleted = 0, medTotal = 0;
    let lowCompleted = 0, lowTotal = 0;

    tasks.forEach(t => {
      if (t.priority === 'high') {
        highTotal++;
        if (t.status === 'done') highCompleted++;
      } else if (t.priority === 'medium') {
        medTotal++;
        if (t.status === 'done') medCompleted++;
      } else {
        lowTotal++;
        if (t.status === 'done') lowCompleted++;
      }
    });

    // Life Area Distribution with priority breakdown
    const areaDistribution = lifeAreas.map(area => {
      const areaTasks = tasks.filter(t => t.lifeAreaId === area.id);
      const totalArea = areaTasks.length;
      const completedArea = areaTasks.filter(t => t.status === 'done').length;
      
      const high = areaTasks.filter(t => t.priority === 'high');
      const med = areaTasks.filter(t => t.priority === 'medium');
      const low = areaTasks.filter(t => t.priority === 'low');

      return {
        id: area.id,
        name: area.name,
        total: totalArea,
        completed: completedArea,
        rate: totalArea > 0 ? Math.round((completedArea / totalArea) * 100) : 0,
        highCompleted: high.filter(t => t.status === 'done').length,
        highTotal: high.length,
        medCompleted: med.filter(t => t.status === 'done').length,
        medTotal: med.length,
        lowCompleted: low.filter(t => t.status === 'done').length,
        lowTotal: low.length
      };
    });

    // Project Distribution
    const activeProjects = projects.filter(p => p.status === 'active' || p.status === 'completed');
    const projectDistribution = activeProjects.map(proj => {
      const projTasks = tasks.filter(t => t.projectId === proj.id);
      const totalProj = projTasks.length;
      const completedProj = projTasks.filter(t => t.status === 'done').length;
      return {
        id: proj.id,
        title: proj.title,
        status: proj.status,
        total: totalProj,
        completed: completedProj,
        rate: totalProj > 0 ? Math.round((completedProj / totalProj) * 100) : 0
      };
    }).filter(pd => pd.total > 0); // Only show projects that have tasks linked to them

    return {
      total,
      completed,
      pending,
      completionRate,
      high: { completed: highCompleted, total: highTotal },
      medium: { completed: medCompleted, total: medTotal },
      low: { completed: lowCompleted, total: lowTotal },
      areaDistribution,
      projectDistribution
    };
  }, [tasks, lifeAreas, projects]);

  // ==========================================
  // DATA COMPUTATIONS: HABITS TAB
  // ==========================================
  const habitStatsSummary = useMemo(() => {
    if (habits.length === 0) return { avgStreak: 0, bestStreak: 0, consistency: 0, list: [] };

    let totalStreaks = 0;
    let bestStreak = 0;
    let totalLogsCount = habitLogs.length;
    let completedLogsCount = habitLogs.filter(l => l.completionStatus === 'done' || l.completionStatus === 'completed').length;

    const list = habits.map(h => {
      const stats = calculateHabitStats(h, habitLogs);
      totalStreaks += stats.currentStreak;
      if (stats.longestStreak > bestStreak) bestStreak = stats.longestStreak;

      // Last 7 days status map for rendering progress bubbles
      const last7DaysMap = getPastDays(7).map(date => {
        const log = habitLogs.find(l => l.habitId === h.id && l.date === date);
        return {
          date,
          status: log ? log.completionStatus : 'none'
        };
      });

      return {
        id: h.id,
        name: h.habitName,
        currentStreak: stats.currentStreak,
        longestStreak: stats.longestStreak,
        completionRate: Math.round(stats.completionRate * 100),
        last7DaysMap
      };
    });

    const avgStreak = Math.round(totalStreaks / habits.length);
    const consistency = totalLogsCount > 0 ? Math.round((completedLogsCount / totalLogsCount) * 100) : 0;

    return { avgStreak, bestStreak, consistency, list };
  }, [habits, habitLogs]);

  // ==========================================
  // METRIC CARD
  // ==========================================
  const StatWidget = ({ title, value, subText, icon: Icon, color }: { title: string, value: string|number, subText?: string, icon: any, color: string }) => (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, flex: 1, padding: 16 }]}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>{title}</Text>
        <Icon size={18} color={color} strokeWidth={2.5} />
      </View>
      <Text style={[styles.cardVal, { color: colors.foreground }]}>{value}</Text>
      {subText && <Text style={[styles.cardSubLabel, { color: colors.mutedForeground }]}>{subText}</Text>}
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
          Performance Hub
        </Text>
      </View>

      {/* Pill Segmented Tab Bar */}
      <View style={styles.tabContainer}>
        <View style={[styles.tabSelector, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {([
            { key: 'focus', label: 'Focus', icon: Clock },
            { key: 'tasks', label: 'Tasks', icon: CheckSquare },
            { key: 'habits', label: 'Habits', icon: Flame }
          ] as { key: TabType, label: string, icon: any }[]).map(tab => {
            const active = activeTab === tab.key;
            return (
              <Pressable
                key={tab.key}
                onPress={() => setActiveTab(tab.key)}
                style={[styles.tabBtn, active && { backgroundColor: colors.primary }]}
              >
                <tab.icon size={15} color={active ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.5} />
                <Text style={[
                  styles.tabText,
                  {
                    color: active ? colors.primaryForeground : colors.foreground,
                    fontFamily: active ? Fonts.Body.semiBold : Fonts.Body.regular
                  }
                ]}>
                  {tab.label}
                </Text>
              </Pressable>
            )
          })}
        </View>
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          
          {/* ==========================================
              TAB 1: FOCUS ANALYTICS
              ========================================== */}
          {activeTab === 'focus' && (
            <View style={styles.tabContent}>
              {/* Metric Grid */}
              <View style={styles.gridRow}>
                <StatWidget title="Deep Focus Today" value={`${focusStats.todayFocusHours} hrs`} subText={`${focusStats.todayPomos} blocks logged`} icon={Clock} color={colors.primary} />
                <StatWidget title="Weekly Leverage" value={`${focusStats.weekFocusHours} hrs`} subText={`${focusStats.weekPomos} blocks logged`} icon={Zap} color={colors.craftColor} />
              </View>

              {/* Custom Target Progress Ring Widget */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                  <View>
                    <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Daily Target Tracker</Text>
                    <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 2 }}>Target: {DAILY_GOAL_MIN / 60} hrs daily focus time</Text>
                  </View>
                  <View style={[styles.badge, { backgroundColor: colors.primary + '18' }]}>
                    <Text style={{ color: colors.primary, fontSize: 11, fontFamily: Fonts.Body.semiBold }}>
                      Success: {goalStats.rate}%
                    </Text>
                  </View>
                </View>

                {/* Progress bar and weekly mini calendar */}
                <View style={{ gap: 14 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={[styles.progressTrack, { backgroundColor: colors.border, flex: 1 }]}>
                      <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${Math.min(100, Math.round(focusStats.todayFocusMin / DAILY_GOAL_MIN * 100))}%` }]} />
                    </View>
                    <Text style={{ fontSize: 13, fontFamily: Fonts.Body.semiBold, color: colors.foreground }}>
                      {Math.min(100, Math.round(focusStats.todayFocusMin / DAILY_GOAL_MIN * 100))}%
                    </Text>
                  </View>
                  
                  {/* Last 7 Days mini calendar bubble row */}
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
                    {goalStats.weeklyGoalSuccess.map((day, idx) => {
                      const dayLetter = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
                      const isTodayDay = day.date === todayStr;
                      return (
                        <View key={day.date} style={{ alignItems: 'center', gap: 6 }}>
                          <Text style={{ fontSize: 10, color: isTodayDay ? colors.primary : colors.mutedForeground, fontFamily: Fonts.Body.semiBold }}>{dayLetter}</Text>
                          <View style={[
                            styles.bubbleDot,
                            {
                              borderColor: day.mins > 0 ? (day.met ? colors.primary : colors.craftColor) : colors.border,
                              backgroundColor: day.mins > 0 ? (day.met ? colors.primary : colors.craftColor + '30') : 'transparent',
                              borderWidth: day.mins > 0 ? 0 : 1
                            }
                          ]}>
                            {day.met && <Text style={{ fontSize: 8, color: colors.primaryForeground, fontFamily: Fonts.Body.bold }}>✓</Text>}
                          </View>
                        </View>
                      );
                    })}
                  </View>
                </View>
              </View>

              {/* Custom SVG-Like Flex Bar Chart */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Focus Duration</Text>
                  <View style={[styles.miniToggleBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
                    {['Daily', 'Weekly'].map(mode => {
                      const active = chartMode === mode;
                      return (
                        <Pressable key={mode} onPress={() => setChartMode(mode as any)} style={[styles.miniToggleBtn, active && { backgroundColor: colors.card }]}>
                          <Text style={{ color: active ? colors.foreground : colors.mutedForeground, fontSize: 10, fontFamily: Fonts.Body.semiBold }}>{mode}</Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </View>

                {/* Custom Charts Grid using native views */}
                <View style={styles.chartWrapper}>
                  {focusChartData.data.map((hVal, idx) => {
                    const maxHeight = 120;
                    const maxVal = Math.max(...focusChartData.data, 1);
                    const barHeight = (hVal / maxVal) * maxHeight;
                    return (
                      <View key={idx} style={{ alignItems: 'center', gap: 8 }}>
                        <Text style={{ fontSize: 10, color: colors.mutedForeground }}>{hVal}h</Text>
                        <View style={[styles.barTrack, { height: maxHeight, backgroundColor: colors.border }]}>
                          <View style={[styles.barFillVertical, { height: barHeight, backgroundColor: colors.primary }]} />
                        </View>
                        <Text style={{ fontSize: 11, fontFamily: Fonts.Body.semiBold, color: colors.foreground }}>{focusChartData.labels[idx]}</Text>
                      </View>
                    );
                  })}
                </View>
              </View>

              {/* Hour intensity heatmap */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 4 }]}>Hourly Focus Density</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 11, marginBottom: 16 }}>Intensity mapping of focused hours over the past 7 days.</Text>
                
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
                                borderRightColor: colors.border + '15',
                                borderBottomColor: colors.border + '15',
                              }
                            ]} 
                          />
                        ))}
                      </View>
                    ))}
                  </View>
                </View>
              </View>
            </View>
          )}

          {/* ==========================================
              TAB 2: TASK VELOCITY
              ========================================== */}
          {activeTab === 'tasks' && (
            <View style={styles.tabContent}>
              {/* Metric Grid */}
              <View style={styles.gridRow}>
                <StatWidget title="Completion Index" value={`${taskStats.completionRate}%`} subText={`${taskStats.completed} of ${taskStats.total} done`} icon={CheckSquare} color={colors.primary} />
                <StatWidget title="Task Backlog" value={taskStats.pending} subText="Tasks remaining" icon={AlertCircle} color={colors.businessColor} />
              </View>

              {/* Custom Circular completion indicator block */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20, alignItems: 'center', gap: 14 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, alignSelf: 'flex-start' }]}>Current Momentum</Text>
                <View style={[styles.circularGauge, { borderColor: colors.primary }]}>
                  <Text style={{ fontSize: 32, fontFamily: Fonts.Heading.bold, color: colors.foreground }}>{taskStats.completionRate}%</Text>
                  <Text style={{ fontSize: 10, fontFamily: Fonts.Body.medium, color: colors.mutedForeground, marginTop: 2, textTransform: 'uppercase' }}>Efficiency</Text>
                </View>
              </View>

              {/* Priority Breakdown Card */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Breakdown by Priority</Text>
                
                {/* High Priority Row */}
                <View style={styles.listMetricRow}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={[styles.rowLabel, { color: colors.foreground }]}>HIGH PRIORITY</Text>
                      <Text style={{ color: colors.healthColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                        {taskStats.high.total > 0 ? Math.round((taskStats.high.completed / taskStats.high.total) * 100) : 0}%
                      </Text>
                    </View>
                    <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                      <View style={[styles.progressFill, { backgroundColor: colors.healthColor, width: `${taskStats.high.total > 0 ? (taskStats.high.completed / taskStats.high.total) * 100 : 0}%` }]} />
                    </View>
                  </View>
                </View>

                {/* Medium Priority Row */}
                <View style={[styles.listMetricRow, { marginTop: 14 }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={[styles.rowLabel, { color: colors.foreground }]}>MEDIUM PRIORITY</Text>
                      <Text style={{ color: colors.businessColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                        {taskStats.medium.total > 0 ? Math.round((taskStats.medium.completed / taskStats.medium.total) * 100) : 0}%
                      </Text>
                    </View>
                    <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                      <View style={[styles.progressFill, { backgroundColor: colors.businessColor, width: `${taskStats.medium.total > 0 ? (taskStats.medium.completed / taskStats.medium.total) * 100 : 0}%` }]} />
                    </View>
                  </View>
                </View>

                {/* Low Priority Row */}
                <View style={[styles.listMetricRow, { marginTop: 14 }]}>
                  <View style={{ flex: 1, gap: 4 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <Text style={[styles.rowLabel, { color: colors.foreground }]}>LOW PRIORITY</Text>
                      <Text style={{ color: colors.craftColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                        {taskStats.low.total > 0 ? Math.round((taskStats.low.completed / taskStats.low.total) * 100) : 0}%
                      </Text>
                    </View>
                    <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                      <View style={[styles.progressFill, { backgroundColor: colors.craftColor, width: `${taskStats.low.total > 0 ? (taskStats.low.completed / taskStats.low.total) * 100 : 0}%` }]} />
                    </View>
                  </View>
                </View>
              </View>

              {/* Life Area Allocation */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Life Area Distribution</Text>
                
                {taskStats.areaDistribution.map((item, idx) => {
                  let areaColor = colors.primary;
                  if (item.name === 'Business') areaColor = colors.businessColor;
                  else if (item.name === 'Craft') areaColor = colors.craftColor;
                  else if (item.name === 'Health') areaColor = colors.healthColor;
                  else if (item.name === 'Mind') areaColor = colors.mindColor;
                  else if (item.name === 'Learning') areaColor = colors.learningColor;

                  return (
                    <View key={item.name} style={[styles.listMetricRow, idx > 0 && { marginTop: 14 }]}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={[styles.rowLabel, { color: colors.foreground }]}>{item.name}</Text>
                          <Text style={{ color: areaColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>{item.rate}%</Text>
                        </View>
                        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                          <View style={[styles.progressFill, { backgroundColor: areaColor, width: `${item.rate}%` }]} />
                        </View>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
                          <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>{item.completed} of {item.total} tasks completed</Text>
                          {item.total > 0 && (
                            <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>
                              H: {item.highCompleted}/{item.highTotal}  •  M: {item.medCompleted}/{item.medTotal}  •  L: {item.lowCompleted}/{item.lowTotal}
                            </Text>
                          )}
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>

              {/* Active Projects Breakdown */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Active Projects Breakdown</Text>
                
                {taskStats.projectDistribution.length === 0 ? (
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', padding: 20 }}>
                    No active projects with linked tasks found.
                  </Text>
                ) : (
                  taskStats.projectDistribution.map((item, idx) => (
                    <View key={item.id} style={[styles.listMetricRow, idx > 0 && { marginTop: 14 }]}>
                      <View style={{ flex: 1, gap: 4 }}>
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                          <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1, marginRight: 8 }]} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={{ color: colors.primary, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>{item.rate}%</Text>
                        </View>
                        <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                          <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${item.rate}%` }]} />
                        </View>
                        <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>{item.completed} of {item.total} project tasks completed</Text>
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

          {/* ==========================================
              TAB 3: HABITS CONSISTENCY
              ========================================== */}
          {activeTab === 'habits' && (
            <View style={styles.tabContent}>
              {/* Metric Grid */}
              <View style={styles.gridRow}>
                <StatWidget title="Overall Consistency" value={`${habitStatsSummary.consistency}%`} subText="Logs completed" icon={Award} color={colors.primary} />
                <StatWidget title="Peak Habit Streak" value={`${habitStatsSummary.bestStreak}d`} subText="All-time high" icon={Flame} color={colors.healthColor} />
              </View>

              {/* Habit list with week-at-a-glance visualization */}
              <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
                <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Routines Tracking</Text>
                
                {habitStatsSummary.list.length === 0 ? (
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', padding: 20 }}>
                    No habits set up yet. Add habits on the Home dashboard to track consistency.
                  </Text>
                ) : (
                  habitStatsSummary.list.map((h, idx) => (
                    <View key={h.id} style={[styles.habitBlockItem, idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 16, marginTop: 16 }]}>
                      
                      {/* Habit Name & Streak */}
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                        <View>
                          <Text style={[styles.habitName, { color: colors.foreground }]}>{h.name}</Text>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                            <Flame size={12} color={colors.healthColor} />
                            <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>Streak: {h.currentStreak}d (Best: {h.longestStreak}d)</Text>
                          </View>
                        </View>
                        <View style={[styles.badge, { backgroundColor: h.completionRate >= 80 ? colors.primary + '18' : colors.businessColor + '18' }]}>
                          <Text style={{ color: h.completionRate >= 80 ? colors.primary : colors.businessColor, fontSize: 11, fontFamily: Fonts.Body.semiBold }}>
                            {h.completionRate}%
                          </Text>
                        </View>
                      </View>

                      {/* Week-at-a-glance Row of bubbles */}
                      <View style={styles.weekBubblesRow}>
                        {h.last7DaysMap.map((day) => {
                          const isDone = day.status === 'completed' || day.status === 'done';
                          const isMissed = day.status === 'missed';
                          const dayLabel = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
                          return (
                            <View key={day.date} style={{ alignItems: 'center', gap: 4 }}>
                              <Text style={{ fontSize: 9, color: colors.mutedForeground }}>{dayLabel}</Text>
                              <View style={[
                                styles.habitBubbleDot,
                                {
                                  borderColor: isDone ? colors.primary : isMissed ? colors.healthColor : colors.border,
                                  backgroundColor: isDone ? colors.primary : isMissed ? colors.healthColor + '20' : 'transparent',
                                  borderWidth: isDone ? 0 : 1
                                }
                              ]}>
                                {isDone && <Text style={{ fontSize: 7, color: colors.primaryForeground, fontFamily: Fonts.Body.bold }}>✓</Text>}
                                {isMissed && <Text style={{ fontSize: 8, color: colors.healthColor, fontFamily: Fonts.Body.bold }}>×</Text>}
                              </View>
                            </View>
                          );
                        })}
                      </View>
                    </View>
                  ))
                )}
              </View>
            </View>
          )}

        </ScrollView>
      )}
    </View>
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
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 18 },
  tabContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  tabSelector: {
    flexDirection: 'row',
    borderRadius: 10,
    borderWidth: 1,
    padding: 3,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 8,
    borderRadius: 8,
  },
  tabText: {
    fontSize: 12,
    fontFamily: Fonts.Body.semiBold,
  },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContainer: {
    padding: 16,
    gap: 16,
    paddingBottom: 60,
  },
  tabContent: {
    gap: 16,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 1,
  },
  cardLabel: {
    fontSize: 11,
    fontFamily: Fonts.Body.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardVal: {
    fontSize: 22,
    fontFamily: Fonts.Heading.bold,
    marginTop: 8,
  },
  cardSubLabel: {
    fontSize: 10,
    marginTop: 4,
    fontFamily: Fonts.Body.regular,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: Fonts.Heading.semiBold,
    letterSpacing: 0.2,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  bubbleDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniToggleBar: {
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    padding: 2,
  },
  miniToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  chartWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    marginTop: 10,
  },
  barTrack: {
    width: 20,
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFillVertical: {
    width: '100%',
    borderRadius: 10,
  },
  heatmapWrapper: {
    marginTop: 8,
  },
  heatmapXAxis: {
    height: 16,
    width: '100%',
    position: 'relative',
    marginBottom: 4,
  },
  heatmapLabel: {
    position: 'absolute',
    fontSize: 9,
    transform: [{ translateX: -10 }],
  },
  heatmapGrid: {
    borderWidth: 1,
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
  heatmapRow: {
    flexDirection: 'row',
    height: 16,
  },
  heatmapCell: {
    flex: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  },
  circularGauge: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  listMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {
    fontSize: 10,
    fontFamily: Fonts.Body.semiBold,
    letterSpacing: 0.3,
  },
  habitBlockItem: {
    gap: 12,
  },
  habitName: {
    fontSize: 14,
    fontFamily: Fonts.Body.semiBold,
  },
  weekBubblesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  habitBubbleDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
