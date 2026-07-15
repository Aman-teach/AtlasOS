import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, RefreshControl, Platform, ActivityIndicator,
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Settings, ArrowRight, CheckCircle, Moon, ChevronRight, ChevronDown, ActivitySquare, Monitor } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import { fetchTodayActivity, DailyActivitySummary } from '@/services/activityWatch';
import { TaskCard } from '@/components/tasks/TaskCard';
import { SettingsModal } from '@/components/SettingsModal';
import { HabitRow } from '@/components/habits/HabitRow';
import { AddHabitModal } from '@/components/habits/AddHabitModal';
import HabitLogSheet from '@/components/habits/HabitLogSheet';
import { calculateHabitStats } from '@/utils/habitStats';
import { Habit, Project } from '@/types/atlas';
import * as Haptics from 'expo-haptics';
import { UI, Fonts } from '@/constants/theme';
import Animated, { FadeInUp, FadeIn, LinearTransition, Layout } from 'react-native-reanimated';
import { AnimatedPressable } from '@/components/AnimatedPressable';

const TAB_BAR_HEIGHT = 80;

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { tasks, lifeAreas, tags, fetchDailyBrief, refresh, isLoading, completeTask, deleteTask, goals, projects, dailyDirective, habits, habitLogs, toggleHabitLog } = useAtlas();
  const [brief, setBrief] = useState('');
  const [briefLoading, setBriefLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [digitalActivity, setDigitalActivity] = useState<DailyActivitySummary | null>(null);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.name ? user.name.split(' ')[0] : 'Explorer';
  
  const [settingsVisible, setSettingsVisible] = useState(false);
  const [habitModalVisible, setHabitModalVisible] = useState(false);
  const [logSheetHabit, setLogSheetHabit] = useState<Habit | null>(null);

  const [dynamicGreeting, setDynamicGreeting] = useState('');
  const [conversationalPrompt, setConversationalPrompt] = useState('');

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      const hr = now.getHours();
      
      const greetings = hr < 12 
        ? ['Good morning', 'Rise and shine', 'Let’s win the morning', 'Ready for a great day']
        : hr < 17 
        ? ['Good afternoon', 'Midday check-in', 'Hey there', 'Keep the momentum going']
        : ['Good evening', 'Winding down', 'Great work today', 'Time to recharge'];
        
      const prompts = hr < 12 
        ? ['What’s the main focus for today?', 'Ready to tackle your goals?', 'Let’s set the tone for the day.', 'What’s on the agenda?']
        : hr < 17 
        ? ['How is your progress so far?', 'Anything on your mind?', 'Let’s review the afternoon plan.', 'Still crushing it?']
        : ['Ready to wrap up?', 'Let’s review what you accomplished.', 'Time to wind down and reflect.', 'Any final thoughts for today?'];
        
      // Create a deterministic seed based on the day of the year and the time block
      // This ensures it changes every day/block, but stays stable when switching tabs
      const startOfYear = new Date(now.getFullYear(), 0, 0).getTime();
      const dayOfYear = Math.floor((now.getTime() - startOfYear) / 86400000);
      const block = hr < 12 ? 0 : hr < 17 ? 1 : 2;
      const seed = dayOfYear + block;
      
      setDynamicGreeting(greetings[seed % greetings.length]);
      setConversationalPrompt(prompts[(seed + 1) % prompts.length]);
    }, [])
  );

  const [tasksExpanded, setTasksExpanded] = useState(true);
  const [areasExpanded, setAreasExpanded] = useState(true);
  const [goalsExpanded, setGoalsExpanded] = useState(true);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [habitsExpanded, setHabitsExpanded] = useState(true);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];

  // Today's plan = non-done tasks sorted by leverage score
  const todaysTasks = tasks
    .filter(t => t.status !== 'done')
    .sort((a, b) => b.leverageScore - a.leverageScore)
    .slice(0, 5);

  const activeGoals = goals.filter(g => g.status === 'active');
  const activeProjects = projects.filter(p => p.status === 'active');

  useEffect(() => {
    loadBrief();
    
    // Silent purge of seed tasks
    const purgeSeed = async () => {
      const toDelete = tasks.filter(t => 
        t.title === 'Launch new marketing campaign' || 
        t.title === 'Work 12 hours on weekend to finish the MVP' || 
        t.title === 'Review analytics for ad spend'
      );
      if (toDelete.length > 0) {
        for (const t of toDelete) {
          await deleteTask(t.id);
        }
      }
    };
    purgeSeed();
  }, [tasks.length]);

  const loadBrief = async () => {
    setBriefLoading(true);
    try {
      const b = await fetchDailyBrief();
      setBrief(b);
      
      // Fetch Digital Activity
      const activity = await fetchTodayActivity();
      if (activity) {
        setDigitalActivity(activity);
      }
    } finally {
      setBriefLoading(false);
    }
  };

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refresh();
      await loadBrief();
    } finally {
      setRefreshing(false);
    }
  };

  const doneTodayCount = tasks.filter(t => t.completedAt && isToday(t.completedAt)).length;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Animated.ScrollView
        contentContainerStyle={{
          paddingTop: topPad + UI.spacing.md,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + UI.padding.screen,
          paddingHorizontal: UI.padding.screen,
          gap: UI.spacing.md,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        layout={LinearTransition.springify()}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>
              {dynamicGreeting || greeting},
            </Text>
            <Text style={[styles.name, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
              {firstName}
            </Text>
            <Text style={{ color: colors.primary, fontFamily: 'Inter_500Medium', fontSize: 14, marginTop: 4 }}>
              {conversationalPrompt}
            </Text>
          </View>
          <View style={[styles.headerRight, { flexDirection: 'row', alignItems: 'center', gap: 12 }]}>
            {doneTodayCount > 0 && (
              <View style={[styles.doneBadge, { backgroundColor: colors.craftColor + '20' }]}>
                <CheckCircle2 size={13} color={colors.craftColor} strokeWidth={2.5} />
                <Text style={[styles.doneBadgeText, { color: colors.craftColor }]}>
                  {doneTodayCount} done
                </Text>
              </View>
            )}
            <Pressable onPress={() => setSettingsVisible(true)} hitSlop={8}>
              <Settings size={24} color={colors.mutedForeground} strokeWidth={2} />
            </Pressable>
          </View>
        </View>

        <SettingsModal visible={settingsVisible} onClose={() => setSettingsVisible(false)} />

        {/* Atlas Brief */}
        <Animated.View entering={FadeInUp.delay(50).springify()} style={[styles.briefCard, { backgroundColor: colors.card, borderColor: colors.primary + '14' }]}>
          <View style={styles.briefHeader}>
            <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <Text style={[styles.briefLabel, { color: colors.primary, fontFamily: Fonts.Heading.semiBold }]}>
              Atlas Command Center
            </Text>
          </View>
          
          {dailyDirective && !dailyDirective.read && (
            <Animated.View entering={FadeInUp.delay(100).springify()} style={[styles.directiveBox, { backgroundColor: colors.craftColor + '15', borderColor: colors.craftColor + '30' }]}>
              <Text style={[styles.directiveLabel, { color: colors.craftColor }]}>DAILY DIRECTIVE</Text>
              <Text style={[styles.directiveText, { color: colors.foreground }]}>{dailyDirective.directive}</Text>
            </Animated.View>
          )}

          {briefLoading
            ? <ActivityIndicator color={colors.primary} style={{ alignSelf: 'flex-start' }} />
            : <Text style={[styles.briefText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                {brief || 'Loading your daily brief...'}
              </Text>
          }
          <AnimatedPressable
            onPress={() => router.push('/(tabs)/atlas')}
            style={styles.briefAction}
            scaleTo={0.96}
          >
            <Text style={[styles.briefActionText, { color: colors.primary, fontFamily: 'Inter_600SemiBold' }]}>
              Talk to Atlas
            </Text>
            <ArrowRight size={14} color={colors.primary} strokeWidth={2.5} />
          </AnimatedPressable>
        </Animated.View>

        {/* Digital Activity (ActivityWatch) */}
        {digitalActivity && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
              Digital Activity
            </Text>
            <AnimatedPressable 
              onPress={() => router.push('/digital-activity')}
              style={[styles.briefCard, { backgroundColor: colors.card, borderColor: colors.border, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              scaleTo={0.98}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <ActivitySquare size={24} color={colors.primary} />
                <View>
                  <Text style={{ color: colors.foreground, fontFamily: Fonts.Heading.bold, fontSize: 16 }}>
                    {Math.floor(digitalActivity.totalMinutes / 60)}h {digitalActivity.totalMinutes % 60}m Total Screen Time
                  </Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, marginTop: 2 }}>
                    {digitalActivity.categories.Focus > 0 ? `${Math.floor(digitalActivity.categories.Focus / 60)}h ${digitalActivity.categories.Focus % 60}m Focus Time` : 'Tap to view dashboard'}
                  </Text>
                </View>
              </View>
              <ChevronRight size={20} color={colors.mutedForeground} />
            </AnimatedPressable>
          </View>
        )}

        {/* Today's Plan */}
        <Animated.View entering={FadeInUp.delay(150).springify()} style={styles.section}>
          <View style={styles.sectionHeader}>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => setTasksExpanded(!tasksExpanded)} hitSlop={8}>
              {tasksExpanded ? <ChevronDown size={20} color={colors.foreground} /> : <ChevronRight size={20} color={colors.foreground} />}
              <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
                Today's plan
              </Text>
            </Pressable>
            <Pressable onPress={() => router.push('/(tabs)/tasks')} hitSlop={8}>
              <Text style={[styles.seeAll, { color: colors.primary, fontFamily: 'Inter_500Medium' }]}>
                All tasks
              </Text>
            </Pressable>
          </View>

          {tasksExpanded && (isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : todaysTasks.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <CheckCircle size={32} color={colors.mutedForeground} strokeWidth={1.5} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
                No tasks yet. Capture something or add a task.
              </Text>
              <AnimatedPressable
                onPress={() => router.push('/(tabs)/capture')}
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
                scaleTo={0.95}
              >
                <Text style={[styles.emptyBtnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                  Capture a thought
                </Text>
              </AnimatedPressable>
            </View>
          ) : (
            todaysTasks.map(task => {
              const taskTags = tags.filter(tag => task.tagIds?.includes(tag.id));
              return (
                <TaskCard
                  key={task.id}
                  task={task}
                  tags={taskTags}
                  onComplete={async () => {
                    await completeTask(task.id);
                    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                  }}
                  onPress={() => router.push(`/task/${task.id}`)}
                  onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                />
              );
            })
          ))}
        </Animated.View>

        {/* Life Area Momentum Row */}
        {lifeAreas.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => setAreasExpanded(!areasExpanded)} hitSlop={8}>
                {areasExpanded ? <ChevronDown size={20} color={colors.foreground} /> : <ChevronRight size={20} color={colors.foreground} />}
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
                  Life areas
                </Text>
              </Pressable>
            </View>
            
            {areasExpanded && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -UI.padding.screen, paddingHorizontal: UI.padding.screen }}>
              <View style={styles.areaRow}>
                {lifeAreas.map(area => {
                  const areaColor = getAreaColor(area.name, colors);
                  return (
                    <Pressable
                      key={area.id}
                      onPress={() => router.push(`/life-area/${area.id}`)}
                      style={[styles.areaChip, { backgroundColor: areaColor + '16', borderColor: areaColor + '35' }]}
                    >
                      <View style={[styles.areaStateDot, {
                        backgroundColor: area.state === 'momentum' ? colors.craftColor
                          : area.state === 'attention' ? colors.businessColor
                          : colors.healthColor
                      }]} />
                      <Text style={[styles.areaChipText, { color: areaColor, fontFamily: 'Inter_600SemiBold' }]}>
                        {area.name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            )}
          </View>
        )}

        {/* Daily Habits */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => setHabitsExpanded(!habitsExpanded)} hitSlop={8}>
              {habitsExpanded ? <ChevronDown size={20} color={colors.foreground} /> : <ChevronRight size={20} color={colors.foreground} />}
              <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
                Daily habits
              </Text>
            </Pressable>
            <Pressable onPress={() => setHabitModalVisible(true)} hitSlop={8}>
              <Text style={[styles.seeAll, { color: colors.primary, fontFamily: 'Inter_500Medium' }]}>
                + Add
              </Text>
            </Pressable>
          </View>

          {habitsExpanded && (habits.length === 0 ? (
            <Pressable
              onPress={() => setHabitModalVisible(true)}
              style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}
            >
              <Text style={[styles.emptyText, { color: colors.mutedForeground, fontSize: 14 }]}>
                No habits yet. Start tracking your daily routines!
              </Text>
            </Pressable>
          ) : (
            habits.map(habit => {
              const stats = calculateHabitStats(habit, habitLogs);
              const todayLog = habitLogs.find(log => log.habitId === habit.id && isToday(log.date));
              return (
                <HabitRow
                  key={habit.id}
                  habit={habit}
                  logStatus={todayLog?.completionStatus}
                  currentStreak={stats.currentStreak}
                  onPress={() => setLogSheetHabit(habit)}
                  onToggle={async () => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    await toggleHabitLog(habit.id, todayStr);
                  }}
                />
              );
            })
          ))}
        </View>

        {/* Macro Goals */}
        {activeGoals.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => setGoalsExpanded(!goalsExpanded)} hitSlop={8}>
                {goalsExpanded ? <ChevronDown size={20} color={colors.foreground} /> : <ChevronRight size={20} color={colors.foreground} />}
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
                  Macro goals
                </Text>
              </Pressable>
            </View>

            {goalsExpanded && activeGoals.map(goal => {
              const progress = goal.type === 'numeric' && goal.numericTarget ? Math.min(100, Math.round((goal.numericCurrent || 0) / goal.numericTarget * 100)) : 0;
              const lifeArea = lifeAreas.find(la => la.id === goal.lifeAreaId);
              const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;

              return (
                <View key={goal.id} style={[styles.goalCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between' }}>
                    <Text style={[styles.goalTitle, { color: colors.foreground, flex: 1 }]}>{goal.title}</Text>
                    {lifeArea && (
                      <View style={[styles.laTag, { backgroundColor: laColor + '20' }]}>
                        <Text style={[styles.laTagText, { color: laColor }]}>{lifeArea.name}</Text>
                      </View>
                    )}
                  </View>
                  {goal.type === 'numeric' && (
                    <View style={styles.progressContainer}>
                      <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
                        <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: laColor }]} />
                      </View>
                      <Text style={[styles.progressText, { color: colors.mutedForeground }]}>{goal.numericCurrent} / {goal.numericTarget} {goal.numericUnit}</Text>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        )}

        {/* Active Projects */}
        {activeProjects.length > 0 && (
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Pressable style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }} onPress={() => setProjectsExpanded(!projectsExpanded)} hitSlop={8}>
                {projectsExpanded ? <ChevronDown size={20} color={colors.foreground} /> : <ChevronRight size={20} color={colors.foreground} />}
                <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
                  Active projects
                </Text>
              </Pressable>
            </View>

            {projectsExpanded && (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -UI.padding.screen, paddingHorizontal: UI.padding.screen }}>
              <View style={styles.areaRow}>
                {activeProjects.map(project => {
                  const lifeArea = lifeAreas.find(la => la.id === project.lifeAreaId);
                  const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;

                  return (
                  <Pressable 
                    key={project.id} 
                    onPress={() => router.push(`/project/${project.id}`)}
                    style={[styles.projectCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                  >
                    <View>
                      <Text style={[styles.projectTitle, { color: colors.foreground }]} numberOfLines={2}>{project.title}</Text>
                      {lifeArea && (
                        <View style={[styles.laTag, { backgroundColor: laColor + '20', alignSelf: 'flex-start', marginTop: 6 }]}>
                          <Text style={[styles.laTagText, { color: laColor }]}>{lifeArea.name}</Text>
                        </View>
                      )}
                    </View>
                    {project.dueDate && <Text style={[styles.projectDate, { color: colors.mutedForeground }]}>{project.dueDate}</Text>}
                  </Pressable>
                  );
                })}
              </View>
            </ScrollView>
            )}
          </View>
        )}

        <AddHabitModal visible={habitModalVisible} onClose={() => setHabitModalVisible(false)} />
      
        <HabitLogSheet 
          habit={logSheetHabit} 
          visible={!!logSheetHabit} 
          onClose={() => setLogSheetHabit(null)} 
          dateStr={todayStr} 
        />

        {/* Daily Reflection Call to Action */}
        <Pressable
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            router.push('/reflect');
          }}
          style={[styles.reflectBtn, { backgroundColor: colors.primary, borderColor: colors.primaryForeground + '20' }]}
        >
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Moon size={24} color={colors.primaryForeground} strokeWidth={2} />
            <View>
              <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>
                Close the Day
              </Text>
              <Text style={{ color: colors.primaryForeground, opacity: 0.8, fontSize: 13, marginTop: 2 }}>
                Daily Reflection & Journal
              </Text>
            </View>
          </View>
          <ChevronRight size={20} color={colors.primaryForeground} opacity={0.6} strokeWidth={2} />
        </Pressable>
      </Animated.ScrollView>
    </View>
  );
}



function isToday(isoString: string): boolean {
  const d = new Date(isoString);
  const now = new Date();
  return d.getFullYear() === now.getFullYear() && d.getMonth() === now.getMonth() && d.getDate() === now.getDate();
}

function getAreaColor(name: string, colors: ReturnType<typeof useColors>): string {
  const map: Record<string, string> = {
    Business: colors.businessColor,
    Craft: colors.craftColor,
    Health: colors.healthColor,
    Mind: colors.mindColor,
    Learning: colors.learningColor,
  };
  return map[name] ?? colors.primary;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' },
  greeting: { fontSize: Fonts.Size.body },
  name: { fontSize: Fonts.Size.title + 2, letterSpacing: -0.5 },
  headerRight: { flexDirection: 'row', gap: UI.spacing.xs, alignItems: 'center' },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  doneBadgeText: { fontSize: 12, fontFamily: Fonts.Body.semiBold },
  briefCard: {
    borderRadius: UI.radius,
    borderWidth: StyleSheet.hairlineWidth,
    padding: UI.padding.card,
    gap: UI.spacing.sm,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.06,
    shadowRadius: 18,
    elevation: 2,
    backgroundColor: '#FFFFFF',
  },
  briefHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  atlasAvatar: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  atlasAvatarText: { fontSize: 13, fontFamily: Fonts.Body.bold },
  briefLabel: { fontSize: Fonts.Size.meta, letterSpacing: 0.2 },
  briefText: { fontSize: Fonts.Size.body, lineHeight: 22 },
  briefAction: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  briefActionText: { fontSize: Fonts.Size.meta },
  section: { gap: UI.spacing.sm },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: Fonts.Size.section },
  seeAll: { fontSize: Fonts.Size.body },
  areaRow: { flexDirection: 'row', gap: UI.spacing.sm, paddingRight: UI.padding.screen },
  areaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  areaStateDot: { width: 6, height: 6, borderRadius: 3 },
  areaChipText: { fontSize: Fonts.Size.meta },
  emptyState: { borderRadius: UI.radius, borderWidth: UI.border.width, padding: 24, alignItems: 'center', gap: 12, backgroundColor: '#FFFFFF' },
  emptyText: { fontSize: Fonts.Size.body, textAlign: 'center', lineHeight: 20 },
  emptyBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  emptyBtnText: { fontSize: Fonts.Size.body },
  reflectBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: UI.radius, borderWidth: 1, padding: 16 },
  reflectTitle: { fontSize: 15 },
  reflectSub: { fontSize: 13, marginTop: 1 },
  directiveBox: { padding: 12, borderRadius: UI.radius - 4, borderWidth: UI.border.width, marginVertical: 8, gap: 4 },
  directiveLabel: { fontSize: 11, fontFamily: Fonts.Body.bold, letterSpacing: 0.5 },
  directiveText: { fontSize: Fonts.Size.body, fontFamily: Fonts.Body.medium, lineHeight: 20 },
  goalCard: { padding: 12, borderRadius: UI.radius, borderWidth: UI.border.width, gap: 8, backgroundColor: '#FFFFFF', ...UI.shadow.card },
  goalTitle: { fontSize: 14, fontFamily: Fonts.Body.semiBold, lineHeight: 18 },
  progressContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: { height: 6, borderRadius: 3, overflow: 'hidden', flex: 1 },
  progressFill: { height: '100%', borderRadius: 3 },
  progressText: { fontSize: 11, fontFamily: Fonts.Body.medium },
  projectCard: { padding: 12, borderRadius: UI.radius, borderWidth: UI.border.width, width: 140, minHeight: 80, justifyContent: 'space-between', backgroundColor: '#FFFFFF', ...UI.shadow.card },
  projectTitle: { fontSize: 14, fontFamily: Fonts.Body.semiBold },
  projectDate: { fontSize: 11, marginTop: 4, fontFamily: Fonts.Body.regular },
  laTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 6,
  },
  taskIcon: {
    marginRight: 12,
  },
  reflectBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginHorizontal: 16,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  laTagText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
  }
});

