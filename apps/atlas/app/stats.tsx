import React, { useState, useRef } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView, Platform, useWindowDimensions, Animated } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { useStatsData } from '@/hooks/useStatsData';
import { ArrowLeft, Clock, CheckSquare, Flame, Globe } from 'lucide-react-native';
import { Fonts, UI } from '@/constants/theme';
import { useDynamicMomentum } from '@/hooks/useDynamicMomentum';
import { API_URL } from '@/constants/Api';

import { FocusTab } from '@/components/stats/FocusTab';
import { TasksTab } from '@/components/stats/TasksTab';
import { HabitsTab } from '@/components/stats/HabitsTab';
import { LifeTab } from '@/components/stats/LifeTab';

type TabType = 'focus' | 'tasks' | 'habits' | 'life';

export default function StatsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { isLoading, dailyFocusGoal, updateDailyFocusGoal } = useAtlas();
  const topPad = insets.top;
  const { width } = useWindowDimensions();
  const isDesktop = width >= 960;

  const [activeTab, setActiveTab] = useState<TabType>('focus');
  const [chartMode, setChartMode] = useState<'Daily'|'Weekly'>('Daily');
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [goalInputHours, setGoalInputHours] = useState(Math.floor(dailyFocusGoal / 60).toString());
  const [goalInputMins, setGoalInputMins] = useState((dailyFocusGoal % 60).toString());

  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  const switchTab = (tab: TabType) => {
    Animated.parallel([
      Animated.timing(fadeAnim, { toValue: 0, duration: 110, useNativeDriver: true }),
      Animated.timing(slideAnim, { toValue: 8, duration: 110, useNativeDriver: true }),
    ]).start(() => {
      setActiveTab(tab);
      slideAnim.setValue(-14);
      Animated.parallel([
        Animated.timing(fadeAnim, { toValue: 1, duration: 200, useNativeDriver: true }),
        Animated.timing(slideAnim, { toValue: 0, duration: 200, useNativeDriver: true }),
      ]).start();
    });
  };

  const dynamicAreas = useDynamicMomentum();
  const [diagnosticText, setDiagnosticText] = React.useState("Analyzing life patterns...");
  const lastFetchedMomentum = React.useRef("");

  React.useEffect(() => {
    if (activeTab !== 'life' || dynamicAreas.length === 0) return;
    
    const momentumString = dynamicAreas.map(a => `${a.name}:${Math.round(a.dynamicMomentum)}`).join(', ');
    if (lastFetchedMomentum.current === momentumString) return;
    lastFetchedMomentum.current = momentumString;
    
    const fetchAI = async () => {
      try {
        const prompt = `You are an analytical AI diagnosing a user's life progress. They have 5 life areas with the following momentum out of 100:\n${momentumString}\nWrite exactly ONE short, punchy sentence diagnosing their overall state. Be brutally honest if they are neglecting something, or highly encouraging if they are balanced. Do not use asterisks or markdown.`;
        
        const res = await fetch(`${API_URL}/api/ai/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
             messages: [{ role: 'system', content: prompt }],
             stream: false
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.choices && data.choices[0]) {
             setDiagnosticText("⚡ " + data.choices[0].message.content.trim());
          }
        }
      } catch (err) {
         setDiagnosticText("⚡ Neural link degraded. Unable to fetch AI diagnosis.");
      }
    };
    
    fetchAI();
  }, [dynamicAreas, activeTab]);

  const stats = useStatsData(chartMode, colors);

  const getPersonalInsight = () => {
    const hour = new Date().getHours();
    const timeGreeting = hour < 12 ? 'Good morning, Aman'
      : hour < 17 ? 'Good afternoon, Aman'
      : 'Good evening, Aman';

    let insight = '';

    if (activeTab === 'focus') {
      const todayMin = stats.focusStats.todayFocusMin;
      const goalMin = dailyFocusGoal;
      const remaining = goalMin - todayMin;
      const weekH = parseFloat(stats.focusStats.weekFocusHours);

      // Find peak focus hour from recordsGrid
      const hourCounts: number[] = Array(24).fill(0);
      stats.recordsGrid.forEach((day: any[]) => {
        day.forEach((cell, h) => { if (cell) hourCounts[h]++; });
      });
      const peakHour = hourCounts.indexOf(Math.max(...hourCounts));
      const peakLabel = peakHour === 0 ? 'midnight'
        : peakHour < 12 ? `${peakHour} AM`
        : peakHour === 12 ? '12 PM'
        : `${peakHour - 12} PM`;

      if (todayMin === 0) {
        insight = hour < 12
          ? `No focus sessions yet today. Your peak window is around ${peakLabel}.`
          : `Still time to log a session. You've done ${stats.focusStats.weekFocusHours}h this week.`;
      } else if (remaining > 0) {
        insight = `${Math.floor(todayMin / 60)}h ${todayMin % 60}m logged today — ${Math.floor(remaining / 60)}h ${remaining % 60}m left to hit your goal.`;
      } else {
        insight = `Goal crushed! ${Math.floor(todayMin / 60)}h ${todayMin % 60}m today. You're ${weekH}h deep this week.`;
      }
    }

    else if (activeTab === 'tasks') {
      const { completed, total, completionRate } = stats.taskStats;
      const pending = total - completed;
      // Find best life area
      const bestArea = [...stats.taskStats.areaDistribution].sort((a: any, b: any) => b.rate - a.rate)[0];

      if (total === 0) {
        insight = 'No tasks yet. Add some work to start tracking your momentum.';
      } else if (pending === 0) {
        insight = `All ${completed} tasks complete. Clean slate — add what's next.`;
      } else if (completionRate >= 70) {
        insight = `Strong momentum — ${completed} of ${total} tasks done (${completionRate}%). ${bestArea ? `Best in ${bestArea.name}.` : ''}`;
      } else {
        insight = `${completed} done, ${pending} remaining. ${bestArea?.rate > 0 ? `${bestArea.name} is leading at ${bestArea.rate}%.` : 'Keep pushing.'}`;
      }
    }

    else if (activeTab === 'habits') {
      const habits = stats.habitStatsSummary || [];
      const strongHabits = habits.filter((h: any) => h.completionRate >= 80);
      const weakHabits = habits.filter((h: any) => h.completionRate < 40 && h.completionRate >= 0);
      const bestStreak = habits.reduce((max: any, h: any) => h.currentStreak > (max?.currentStreak || 0) ? h : max, null);

      if (habits.length === 0) {
        insight = 'No habits tracked yet. Set up routines to build your consistency engine.';
      } else if (strongHabits.length > 0 && bestStreak) {
        insight = `${strongHabits.length} habit${strongHabits.length > 1 ? 's' : ''} above 80%. ${bestStreak.name} leads with a ${bestStreak.currentStreak}-day streak.`;
      } else if (weakHabits.length > 0) {
        insight = `${weakHabits[0].name} needs attention at ${weakHabits[0].completionRate}%. ${bestStreak ? `${bestStreak.name} is your strongest at ${bestStreak.currentStreak} days.` : ''}`;
      } else {
        insight = `Tracking ${habits.length} habit${habits.length > 1 ? 's' : ''}. ${bestStreak ? `${bestStreak.name} is on a ${bestStreak.currentStreak}-day run.` : 'Keep building.'}`;
      }
    }

    else if (activeTab === 'life') {
      const areas = dynamicAreas || [];
      const top = [...areas].sort((a: any, b: any) => (b.dynamicMomentum || 0) - (a.dynamicMomentum || 0))[0];
      const low = [...areas].sort((a: any, b: any) => (a.dynamicMomentum || 0) - (b.dynamicMomentum || 0))[0];
      if (top && low && top.id !== low.id) {
        insight = `${top.name} is gaining momentum. ${low.name} could use more attention this week.`;
      } else {
        insight = 'Review your life area balance and adjust where energy is flowing.';
      }
    }

    return { timeGreeting, insight };
  };

  const { timeGreeting, insight } = getPersonalInsight();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={{ paddingTop: topPad + 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
        <View style={[styles.header, isDesktop && { paddingHorizontal: 24 }]}>
          <Pressable onPress={() => router.replace('/')} style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border }]} hitSlop={12}>
            <ArrowLeft size={20} color={colors.foreground} />
          </Pressable>
          <View style={{ flex: 1 }}>
            <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
              {insight}
            </Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: Fonts.Body.regular, marginTop: 4 }}>
              {timeGreeting}
            </Text>
          </View>
        </View>
      </View>

      {/* Tabs */}
      <View style={{ borderBottomWidth: 1, borderBottomColor: colors.border }}>
        {isDesktop ? (
          <View style={{ flexDirection: 'row', paddingHorizontal: 24, alignItems: 'center' }}>
            {([
              { key: 'focus', label: 'Focus', icon: Clock },
              { key: 'tasks', label: 'Tasks', icon: CheckSquare },
              { key: 'habits', label: 'Habits', icon: Flame },
              { key: 'life', label: 'Life', icon: Globe }
            ] as { key: TabType, label: string, icon: any }[]).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => switchTab(tab.key)}
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: 12,
                    paddingVertical: 12,
                    paddingHorizontal: 20,
                    marginRight: 12,
                    marginVertical: 12,
                    borderRadius: 14,
                    backgroundColor: active ? colors.primary + '18' : 'transparent',
                  }}
                >
                  <tab.icon size={22} color={active ? colors.primary : colors.mutedForeground} strokeWidth={active ? 2.5 : 2} />
                  <Text style={{ fontSize: 20, color: active ? colors.primary : colors.mutedForeground, fontFamily: active ? Fonts.Heading.bold : Fonts.Heading.semiBold }}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : (
          <View style={styles.tabContainer}>
            {([
              { key: 'focus', label: 'Focus', icon: Clock },
              { key: 'tasks', label: 'Tasks', icon: CheckSquare },
              { key: 'habits', label: 'Habits', icon: Flame },
              { key: 'life', label: 'Life', icon: Globe }
            ] as { key: TabType, label: string, icon: any }[]).map((tab) => {
              const active = activeTab === tab.key;
              return (
                <Pressable
                  key={tab.key}
                  onPress={() => switchTab(tab.key)}
                  style={[styles.tabBtn, active && { borderBottomColor: colors.primary, borderBottomWidth: 2 }]}
                >
                  <tab.icon size={15} color={active ? colors.primary : colors.mutedForeground} strokeWidth={active ? 2.5 : 2} />
                  <Text style={[styles.tabText, { color: active ? colors.primary : colors.mutedForeground, fontFamily: active ? Fonts.Body.bold : Fonts.Body.semiBold }]}>
                    {tab.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}
      </View>

      {isLoading ? (
        <View style={styles.loader}>
          <ActivityIndicator size="large" color={colors.primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={[
            styles.scrollContainer,
            isDesktop && { padding: 24 }
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fadeAnim, transform: [{ translateY: slideAnim }] }}>
            {activeTab === 'focus' && (
              <FocusTab 
                colors={colors}
                focusStats={stats.focusStats}
                goalStats={stats.goalStats}
                focusChartData={stats.focusChartData}
                recordsGrid={stats.recordsGrid}
                todayStr={stats.todayStr}
                dailyFocusGoal={dailyFocusGoal}
                chartMode={chartMode}
                setChartMode={setChartMode}
                setIsGoalModalVisible={setIsGoalModalVisible}
                isDesktop={isDesktop}
              />
            )}

            {activeTab === 'tasks' && (
              <TasksTab 
                colors={colors} 
                taskStats={stats.taskStats}
                isDesktop={isDesktop}
              />
            )}

            {activeTab === 'habits' && (
              <HabitsTab 
                colors={colors} 
                habitStatsSummary={stats.habitStatsSummary}
                isDesktop={isDesktop}
              />
            )}

            {activeTab === 'life' && (
              <LifeTab 
                colors={colors} 
                dynamicAreas={dynamicAreas} 
                diagnosticText={diagnosticText}
                isDesktop={isDesktop}
              />
            )}
          </Animated.View>

        </ScrollView>
      )}

      <Modal visible={isGoalModalVisible} animationType="fade" transparent>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable 
            style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: isDesktop ? 'center' : 'flex-end', alignItems: isDesktop ? 'center' : 'stretch' }} 
            onPress={() => setIsGoalModalVisible(false)}
          >
            <Pressable 
              onPress={(e) => e.stopPropagation()} 
              style={[
                { backgroundColor: colors.background, padding: 32, gap: 24 },
                isDesktop 
                  ? { width: 440, borderRadius: 24, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 20, elevation: 10 } 
                  : { borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingBottom: insets.bottom + 24 }
              ]}
            >
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                  <View style={{ width: 40, height: 40, borderRadius: 12, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center' }}>
                    <Clock size={20} color={colors.primary} />
                  </View>
                  <View>
                    <Text style={{ fontSize: 20, fontFamily: Fonts.Heading.semiBold, color: colors.foreground }}>Daily Focus Goal</Text>
                    <Text style={{ fontSize: 13, color: colors.mutedForeground, marginTop: 2 }}>Target duration for deep work</Text>
                  </View>
                </View>
                <Pressable onPress={() => setIsGoalModalVisible(false)} style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center' }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 18, lineHeight: 20 }}>×</Text>
                </Pressable>
              </View>
              
              <View style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, marginBottom: 8, fontFamily: Fonts.Body.semiBold, letterSpacing: 0.5 }}>HOURS</Text>
                  <TextInput
                    style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16, color: colors.foreground, fontSize: 20, fontFamily: Fonts.Heading.semiBold, textAlign: 'center' }}
                    keyboardType="number-pad"
                    value={goalInputHours}
                    onChangeText={setGoalInputHours}
                    placeholder="3"
                    placeholderTextColor={colors.mutedForeground + '60'}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 12, marginBottom: 8, fontFamily: Fonts.Body.semiBold, letterSpacing: 0.5 }}>MINUTES</Text>
                  <TextInput
                    style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 14, padding: 16, color: colors.foreground, fontSize: 20, fontFamily: Fonts.Heading.semiBold, textAlign: 'center' }}
                    keyboardType="number-pad"
                    value={goalInputMins}
                    onChangeText={setGoalInputMins}
                    placeholder="0"
                    placeholderTextColor={colors.mutedForeground + '60'}
                  />
                </View>
              </View>
              
              <Pressable
                style={({ pressed }) => [{ backgroundColor: colors.primary, borderRadius: 14, padding: 16, alignItems: 'center', marginTop: 8 }, pressed && { opacity: 0.8 }]}
                onPress={async () => {
                  const h = parseInt(goalInputHours) || 0;
                  const m = parseInt(goalInputMins) || 0;
                  const total = h * 60 + m;
                  await updateDailyFocusGoal(total > 0 ? total : 180);
                  setIsGoalModalVisible(false);
                }}
              >
                <Text style={{ color: colors.primaryForeground, fontSize: 16, fontFamily: Fonts.Body.semiBold }}>Save Target</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingBottom: 24,
    gap: 16,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 28, letterSpacing: -0.5 },
  tabContainer: {
    flexDirection: 'row',
    paddingHorizontal: 20,
  },
  tabBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 14,
  },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContainer: {
    padding: 16,
    gap: 16,
    paddingBottom: 80,
  }
});
