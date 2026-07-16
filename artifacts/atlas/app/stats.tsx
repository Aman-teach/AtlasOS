import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator, Modal, TextInput, KeyboardAvoidingView, Platform } from 'react-native';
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

  const [activeTab, setActiveTab] = useState<TabType>('focus');
  const [chartMode, setChartMode] = useState<'Daily'|'Weekly'>('Daily');
  const [isGoalModalVisible, setIsGoalModalVisible] = useState(false);
  const [goalInputHours, setGoalInputHours] = useState(Math.floor(dailyFocusGoal / 60).toString());
  const [goalInputMins, setGoalInputMins] = useState((dailyFocusGoal % 60).toString());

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

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
          <ArrowLeft size={22} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
          Performance Hub
        </Text>
      </View>

      <View style={styles.tabContainer}>
        <View style={[styles.tabSelector, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {([
            { key: 'focus', label: 'Focus', icon: Clock },
            { key: 'tasks', label: 'Tasks', icon: CheckSquare },
            { key: 'habits', label: 'Habits', icon: Flame },
            { key: 'life', label: 'Life', icon: Globe }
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
            />
          )}

          {activeTab === 'tasks' && (
            <TasksTab 
              colors={colors} 
              taskStats={stats.taskStats} 
            />
          )}

          {activeTab === 'habits' && (
            <HabitsTab 
              colors={colors} 
              habitStatsSummary={stats.habitStatsSummary} 
            />
          )}

          {activeTab === 'life' && (
            <LifeTab 
              colors={colors} 
              dynamicAreas={dynamicAreas} 
              diagnosticText={diagnosticText} 
            />
          )}

        </ScrollView>
      )}

      <Modal visible={isGoalModalVisible} animationType="slide" transparent>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' }}>
            <View style={{ backgroundColor: colors.background, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, paddingBottom: insets.bottom + 24 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
                <Text style={{ fontSize: 20, fontFamily: Fonts.Heading.semiBold, color: colors.foreground }}>Set Daily Focus Goal</Text>
                <Pressable onPress={() => setIsGoalModalVisible(false)} style={{ padding: 4 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 24 }}>×</Text>
                </Pressable>
              </View>
              
              <Text style={{ color: colors.mutedForeground, marginBottom: 16 }}>Target daily deep work duration (hours and minutes).</Text>
              
              <View style={{ flexDirection: 'row', gap: 16, marginBottom: 24 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, fontSize: 12, marginBottom: 8, fontFamily: Fonts.Body.semiBold }}>HOURS</Text>
                  <TextInput
                    style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: UI.radius, padding: 16, color: colors.foreground, fontSize: 18, fontFamily: Fonts.Body.regular }}
                    keyboardType="number-pad"
                    value={goalInputHours}
                    onChangeText={setGoalInputHours}
                    placeholder="3"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, fontSize: 12, marginBottom: 8, fontFamily: Fonts.Body.semiBold }}>MINUTES</Text>
                  <TextInput
                    style={{ backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: UI.radius, padding: 16, color: colors.foreground, fontSize: 18, fontFamily: Fonts.Body.regular }}
                    keyboardType="number-pad"
                    value={goalInputMins}
                    onChangeText={setGoalInputMins}
                    placeholder="0"
                    placeholderTextColor={colors.mutedForeground}
                  />
                </View>
              </View>
              
              <Pressable
                style={{ backgroundColor: colors.primary, borderRadius: UI.radius, padding: 16, alignItems: 'center' }}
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
            </View>
          </View>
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
  },
  loader: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollContainer: {
    padding: 16,
    gap: 16,
    paddingBottom: 60,
  }
});
