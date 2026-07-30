import React, { useEffect, useState, useCallback } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, RefreshControl, Platform, ActivityIndicator, TextInput, LayoutAnimation, UIManager, useWindowDimensions
} from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CheckCircle2, Settings, ArrowRight, CheckCircle, Moon, ChevronRight, ChevronDown, ActivitySquare, Monitor, Check } from 'lucide-react-native';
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
import { DotsLoader } from '@/components/DotsLoader';
import { LinearGradient } from 'expo-linear-gradient';
import { BlurView } from 'expo-blur';
import { LifeAreaCard } from '@/components/brain/LifeAreaCard';
import { useDynamicMomentum } from '@/hooks/useDynamicMomentum';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

const TAB_BAR_HEIGHT = 80;

function UsableHours({ dayStartTime, dayEndTime, colors }: { dayStartTime: string, dayEndTime: string, colors: any }) {
  const parseTime = (timeStr: string) => {
     try {
       const clean = timeStr ? timeStr.trim() : '10:00 PM';
       const parts = clean.split(' ');
       const time = parts[0];
       const modifier = parts.length > 1 ? parts[1] : '';
       let [hours, minutes] = time.split(':').map(Number);
       if (isNaN(hours)) hours = 10;
       if (isNaN(minutes)) minutes = 0;
       if (modifier) {
         if (hours === 12 && modifier.toLowerCase() === 'am') hours = 0;
         if (hours < 12 && modifier.toLowerCase() === 'pm') hours += 12;
       }
       const d = new Date();
       d.setHours(hours, minutes, 0, 0);
       return d;
     } catch (e) {
       return new Date();
     }
  };

  const start = parseTime(dayStartTime || '04:00 AM');
  const end = parseTime(dayEndTime || '10:00 PM');
  const now = new Date();
  
  if (end < start) end.setDate(end.getDate() + 1);

  let progress = 0;
  let remainingMs = 0;
  let isResting = false;

  const totalMs = end.getTime() - start.getTime();

  if (now < start) {
    progress = 0;
    remainingMs = end.getTime() - start.getTime();
  } else if (now > end) {
    progress = 1;
    isResting = true;
  } else {
    progress = totalMs > 0 ? (now.getTime() - start.getTime()) / totalMs : 0;
    remainingMs = end.getTime() - now.getTime();
  }

  if (isNaN(progress)) progress = 0;
  progress = Math.max(0, Math.min(1, progress));

  let hoursRemaining = Math.floor(remainingMs / (1000 * 60 * 60));
  let minutesRemaining = Math.floor((remainingMs % (1000 * 60 * 60)) / (1000 * 60));
  if (isNaN(hoursRemaining)) hoursRemaining = 0;
  if (isNaN(minutesRemaining)) minutesRemaining = 0;

  let barColor = colors.primary;
  let situationText = "Finish strong";

  if (isResting || progress >= 1) {
    barColor = colors.mutedForeground;
    situationText = "Time to rest. You've earned it.";
  } else if (progress < 0.2) {
    barColor = '#3b82f6'; // Blue
    situationText = "Fresh start. Make it count.";
  } else if (progress < 0.5) {
    barColor = '#14b8a6'; // Teal
    situationText = "Building momentum. Keep pushing.";
  } else if (progress < 0.75) {
    barColor = '#eab308'; // Yellow
    situationText = "Halfway there. Maintain focus.";
  } else if (progress < 0.9) {
    barColor = '#f97316'; // Orange
    situationText = "Crunch time. Focus up!";
  } else {
    barColor = '#ef4444'; // Red
    situationText = "Final stretch. Empty the tank.";
  }

  return (
    <View style={{ marginBottom: 16, backgroundColor: colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ marginBottom: 12 }}>
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>
          {isResting ? "Rest & Recharge" : `${hoursRemaining}h ${minutesRemaining}m usable time left`}
        </Text>
        <Text style={{ color: barColor, fontFamily: 'Inter_500Medium', fontSize: 13, opacity: 0.9, marginTop: 4 }}>
          {situationText}
        </Text>
      </View>
      <View style={{ height: 8, backgroundColor: colors.border, borderRadius: 4, overflow: 'hidden' }}>
        <View style={{ width: `${progress * 100}%`, height: '100%', backgroundColor: barColor, borderRadius: 4 }} />
      </View>
    </View>
  );
}

export default function HomeScreen() {
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { tasks, lifeAreas, tags, fetchDailyBrief, refresh, isLoading, completeTask, deleteTask, goals, projects, dailyDirective, habits, habitLogs, toggleHabitLog, saveHabitLog, dayStartTime, dayEndTime } = useAtlas();
  const dynamicAreas = useDynamicMomentum();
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
  const [inlineNote, setInlineNote] = useState('');

  const [dynamicGreeting, setDynamicGreeting] = useState('');
  const [conversationalPrompt, setConversationalPrompt] = useState('');

  useFocusEffect(
    useCallback(() => {
      const now = new Date();
      const hr = now.getHours();
      
      const greetings = hr < 12 
        ? ['Good morning', 'Rise and shine', 'Let’s win the morning', 'Ready for a great day', 'A fresh start', 'Morning hustle', 'Wake up and win']
        : hr < 17 
        ? ['Good afternoon', 'Midday check-in', 'Hey there', 'Keep the momentum going', 'Halfway there', 'Afternoon grind', 'Staying focused?']
        : ['Good evening', 'Winding down', 'Great work today', 'Time to recharge', 'Evening reflections', 'Almost done', 'Night owl mode'];
        
      const prompts = hr < 12 
        ? ['What’s the main focus for today?', 'Ready to tackle your goals?', 'Let’s set the tone for the day.', 'What’s on the agenda?', 'How can I assist you this morning?', 'Let’s crush those habits.', 'What’s the first priority?']
        : hr < 17 
        ? ['How is your progress so far?', 'Anything on your mind?', 'Let’s review the afternoon plan.', 'Still crushing it?', 'Need a quick break?', 'What are we working on now?', 'Let’s finish the day strong.']
        : ['Ready to wrap up?', 'Let’s review what you accomplished.', 'Time to wind down and reflect.', 'Any final thoughts for today?', 'Did you hit your goals today?', 'Prepare for tomorrow.', 'Relax, you’ve earned it.'];
        
      // Random selection on every focus for a dynamic feel
      const randomGreetingIndex = Math.floor(Math.random() * greetings.length);
      const randomPromptIndex = Math.floor(Math.random() * prompts.length);
      
      setDynamicGreeting(greetings[randomGreetingIndex]);
      setConversationalPrompt(prompts[randomPromptIndex]);
    }, [])
  );

  const [tasksExpanded, setTasksExpanded] = useState(true);
  const [areasExpanded, setAreasExpanded] = useState(true);
  const [goalsExpanded, setGoalsExpanded] = useState(true);
  const [projectsExpanded, setProjectsExpanded] = useState(true);
  const [habitsExpanded, setHabitsExpanded] = useState(true);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];

  // Today's plan = non-done tasks scheduled for today (or past due), sorted by leverage score
  const todaysTasks = tasks
    .filter(t => t.status !== 'done' && t.scheduledFor && t.scheduledFor <= todayStr)
    .sort((a, b) => b.leverageScore - a.leverageScore)
    .slice(0, 5);

  const activeGoals = goals.filter(g => g.status === 'active');
  const activeProjects = projects.filter(p => p.status === 'active');

  useEffect(() => {
    if (!isLoading) {
      loadBrief();
    }
  }, [isLoading]);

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
          paddingTop: isDesktop ? 32 : topPad + UI.spacing.md,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + UI.padding.screen,
          paddingHorizontal: isDesktop ? 32 : UI.padding.screen,
          
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
        layout={LinearTransition.springify()}
      >
        
        {/* Full Width Header */}
        <View style={{ 
          marginBottom: isDesktop ? 32 : 24, 
          paddingBottom: isDesktop ? 32 : 24,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          alignItems: 'center', 
          justifyContent: 'center', 
          position: 'relative' 
        }}>
          <View style={{ paddingHorizontal: 64 }}>
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Heading.semiBold, fontSize: 28, textAlign: 'center', letterSpacing: -0.5 }}>
              {dynamicGreeting || greeting}, {firstName}.{' '}
              <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Heading.medium }}>
                {conversationalPrompt}
              </Text>
            </Text>
          </View>

          <View style={{ position: 'absolute', right: 0, top: '50%', transform: [{ translateY: -16 }], flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            {doneTodayCount > 0 && (
              <View style={[styles.doneBadge, { backgroundColor: colors.craftColor + '15', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1, borderColor: colors.craftColor + '30' }]}>
                <CheckCircle2 size={14} color={colors.craftColor} strokeWidth={2.5} />
                <Text style={[styles.doneBadgeText, { color: colors.craftColor, fontSize: 13, fontFamily: Fonts.Body.semiBold }]}>
                  {doneTodayCount} completed
                </Text>
              </View>
            )}
          </View>
        </View>

        <View style={{ flexDirection: isDesktop ? 'row' : 'column', gap: isDesktop ? 48 : UI.spacing.md, width: '100%' }}>

          {/* LEFT COLUMN */}
          <View style={{ flex: isDesktop ? 1 : undefined, gap: UI.spacing.lg }}>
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
            <DotsLoader color={colors.primary} />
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
              const isExpanded = logSheetHabit?.id === habit.id;
              const isQuit = habit.habitType === 'quit';
              const themeColor = isQuit ? (colors.destructive || '#FF3B30') : (habit.Color || colors.primary);
              return (
                <View key={habit.id}>
                  <HabitRow
                    habit={habit}
                    logStatus={todayLog?.completionStatus}
                    currentStreak={stats.currentStreak}
                    onPress={() => {
                      LayoutAnimation.configureNext(LayoutAnimation.create(250, 'easeInEaseOut', 'opacity'));
                      if (isExpanded) {
                        setLogSheetHabit(null);
                        setInlineNote('');
                      } else {
                        setLogSheetHabit(habit);
                        setInlineNote('');
                      }
                    }}
                    onToggle={async () => {
                      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                      await toggleHabitLog(habit.id, todayStr);
                    }}
                  />
                  {isExpanded && (
                    <View style={{ backgroundColor: colors.card, borderWidth: 1, borderTopWidth: 0, borderColor: colors.border, borderBottomLeftRadius: 12, borderBottomRightRadius: 12, marginTop: -9, marginBottom: 8, padding: 16, gap: 12 }}>
                      <TextInput
                        value={inlineNote}
                        onChangeText={setInlineNote}
                        placeholder="How did it go?"
                        placeholderTextColor={colors.mutedForeground}
                        multiline
                        style={{ borderWidth: 1, borderColor: colors.border, borderRadius: 10, padding: 12, fontSize: 14, fontFamily: 'Inter_400Regular', color: colors.foreground, minHeight: 60, textAlignVertical: 'top' }}
                      />
                      <View style={{ flexDirection: 'row', gap: 10 }}>
                        <Pressable
                          onPress={async () => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            await saveHabitLog({ habitId: habit.id, date: new Date(todayStr).toISOString(), completionStatus: 'missed', actualDurationMinutes: 0, notes: inlineNote });
                            setLogSheetHabit(null);
                            setInlineNote('');
                          }}
                          style={{ flex: 1, paddingVertical: 12, borderRadius: 10, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}
                        >
                          <Text style={{ color: colors.destructive || '#FF3B30', fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
                            {isQuit ? 'Relapsed' : 'Missed It'}
                          </Text>
                        </Pressable>
                        <Pressable
                          onPress={async () => {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                            await saveHabitLog({ habitId: habit.id, date: new Date(todayStr).toISOString(), completionStatus: 'completed', actualDurationMinutes: habit.durationMinutes || 1, notes: inlineNote });
                            setLogSheetHabit(null);
                            setInlineNote('');
                          }}
                          style={{ flex: 1, paddingVertical: 12, borderRadius: 10, backgroundColor: themeColor, alignItems: 'center', flexDirection: 'row', justifyContent: 'center', gap: 6 }}
                        >
                          <Check size={16} color="#fff" />
                          <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
                            {isQuit ? 'Stayed Clean' : 'Done'}
                          </Text>
                        </Pressable>
                      </View>
                      <Pressable onPress={() => { setLogSheetHabit(null); router.push(`/habit/${habit.id}`); }} style={{ alignItems: 'center', paddingTop: 4 }}>
                        <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 13, textDecorationLine: 'underline' }}>View Full Details</Text>
                      </Pressable>
                    </View>
                  )}
                </View>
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

            {goalsExpanded && (
              <ResponsiveScrollRow isDesktop={isDesktop} innerStyle={[styles.areaRow, { paddingRight: 40 }]}>
                  {activeGoals.map(goal => {
                    const progress = goal.type === 'numeric' && goal.numericTarget ? Math.min(100, Math.round((goal.numericCurrent || 0) / goal.numericTarget * 100)) : 0;
                    const lifeArea = lifeAreas.find(la => la.id === goal.lifeAreaId);
                    const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;

                    return (
                      <AnimatedPressable 
                        key={goal.id} 
                        onPress={() => router.push(`/life-area/${goal.lifeAreaId}`)}
                        style={[
                          styles.goalCard, 
                          { 
                            backgroundColor: colors.card, 
                            borderColor: colors.border, 
                            minWidth: 280,
                            flexGrow: 1,
                            flexBasis: isDesktop ? '30%' : '80%',
                            padding: 18,
                            shadowColor: colors.foreground,
                            shadowOffset: { width: 0, height: 3 },
                            shadowOpacity: 0.04,
                            shadowRadius: 10,
                            elevation: 2
                          }
                        ]}
                        scaleTo={0.97}
                      >
                        <View style={{ flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: 14 }}>
                          <Text style={[styles.goalTitle, { color: colors.foreground, flex: 1, fontSize: 15, lineHeight: 22 }]} numberOfLines={2}>{goal.title}</Text>
                        </View>
                        {goal.type === 'numeric' && (
                          <View style={styles.progressContainer}>
                            <View style={[styles.progressBar, { backgroundColor: colors.border, height: 10 }]}>
                              <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: laColor }]} />
                            </View>
                            <Text style={[styles.progressText, { color: colors.mutedForeground, fontSize: 12, fontWeight: '600' }]}>{progress}%</Text>
                          </View>
                        )}
                        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 }}>
                           {lifeArea && (
                            <View style={[styles.laTag, { backgroundColor: laColor + '15', borderColor: laColor + '30', borderWidth: 1, marginLeft: 0 }]}>
                              <Text style={[styles.laTagText, { color: laColor, fontWeight: '600', fontSize: 11 }]}>{lifeArea.name}</Text>
                            </View>
                          )}
                          {goal.type === 'numeric' && (
                             <Text style={[styles.progressText, { color: colors.mutedForeground, fontSize: 12 }]}>{goal.numericCurrent} / {goal.numericTarget}</Text>
                          )}
                        </View>
                      </AnimatedPressable>
                    );
                  })}
                </ResponsiveScrollRow>
            )}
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
            <ResponsiveScrollRow isDesktop={isDesktop} innerStyle={styles.areaRow}>
                {activeProjects.map(project => {
                  const lifeArea = lifeAreas.find(la => la.id === project.lifeAreaId);
                  const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;

                  return (
                  <Pressable 
                    key={project.id} 
                    onPress={() => router.push(`/project/${project.id}`)}
                    style={[
                      styles.projectCard, 
                      { 
                        backgroundColor: colors.card, 
                        borderColor: colors.border,
                        minWidth: 160,
                        flexGrow: 1,
                        flexBasis: isDesktop ? '20%' : '40%',
                        padding: 16,
                        shadowColor: colors.foreground,
                        shadowOffset: { width: 0, height: 2 },
                        shadowOpacity: 0.03,
                        shadowRadius: 8,
                        elevation: 1
                      }
                    ]}
                  >
                    <View>
                      <Text style={[styles.projectTitle, { color: colors.foreground, fontSize: 15, lineHeight: 20 }]} numberOfLines={2}>{project.title}</Text>
                      {lifeArea && (
                        <View style={[styles.laTag, { backgroundColor: laColor + '15', borderColor: laColor + '30', borderWidth: 1, alignSelf: 'flex-start', marginTop: 10 }]}>
                          <Text style={[styles.laTagText, { color: laColor, fontWeight: '600', fontSize: 11 }]}>{lifeArea.name}</Text>
                        </View>
                      )}
                    </View>
                    {project.dueDate && <Text style={[styles.projectDate, { color: colors.mutedForeground, marginTop: 12, fontWeight: '500' }]}>{project.dueDate}</Text>}
                  </Pressable>
                  );
                })}
              </ResponsiveScrollRow>
            )}
          </View>
        )}
          </View>
  

          {/* RIGHT COLUMN */}
          <View style={{ width: isDesktop ? 400 : '100%', gap: UI.spacing.lg }}>
            <View style={styles.section}>
              {isDesktop && (
                <View style={styles.sectionHeader}>
                  <Text style={[styles.sectionTitle, { opacity: 0 }]}>X</Text>
                </View>
              )}
              <UsableHours dayStartTime={dayStartTime!} dayEndTime={dayEndTime!} colors={colors} />
            </View>
            
            {/* Atlas Brief */}
        <Animated.View entering={FadeInUp.delay(50).springify()} style={{ borderRadius: UI.radius + 4, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary + '30' }}>
          <View style={{ borderRadius: UI.radius + 3, overflow: 'hidden' }}>
            <LinearGradient colors={[colors.primary + '15', colors.background]} style={StyleSheet.absoluteFill} />
            <BlurView intensity={Platform.OS === 'ios' ? 40 : 100} tint={colors.background === '#000000' ? 'dark' : 'light'} style={[styles.briefCard, { backgroundColor: 'transparent', borderColor: colors.border, borderWidth: 1, shadowOpacity: 0, elevation: 0 }]}>
            <View style={styles.briefHeader}>
              <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
                <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
              </View>
              <Text style={{ fontFamily: Fonts.Body.bold, fontSize: 11, letterSpacing: 1, color: colors.mutedForeground, textTransform: 'uppercase' }}>
                Atlas Intelligence Brief
              </Text>
            </View>
            
            {dailyDirective && !dailyDirective.read && (
              <AnimatedPressable 
                onPress={() => router.push('/directive')}
                style={[styles.directiveBox, { backgroundColor: colors.craftColor + '15', borderColor: colors.craftColor + '30', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}
              >
                <View>
                  <Text style={[styles.directiveLabel, { color: colors.craftColor }]}>COGNITIVE SUMMARY</Text>
                  <Text style={[styles.directiveText, { color: colors.foreground, marginTop: 4 }]}>Your personalized daily digest is prepared.</Text>
                </View>
                <ChevronRight size={20} color={colors.craftColor} />
              </AnimatedPressable>
            )}

            {briefLoading
              ? <DotsLoader color={colors.primary} />
              : <Text style={[styles.briefText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                  {brief || 'Loading your daily brief...'}
                </Text>
            }
            <AnimatedPressable
              onPress={() => router.push('/(tabs)/atlas')}
              style={[styles.briefAction, { backgroundColor: colors.primary, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, alignSelf: 'flex-start', marginTop: 8 }]}
              scaleTo={0.96}
            >
              <Text style={[styles.briefActionText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                Talk to Atlas
              </Text>
              <ArrowRight size={14} color={colors.primaryForeground} strokeWidth={2.5} />
            </AnimatedPressable>
          </BlurView>
          </View>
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
              <View style={{ gap: 12 }}>
                {dynamicAreas.map(area => {
                  const areaColor = getAreaColor(area.name, colors);
                  return (
                    <LifeAreaCard
                      key={area.id}
                      area={area}
                      color={areaColor}
                      onPress={() => router.push(`/life-area/${area.id}`)}
                    />
                  );
                })}
              </View>
            )}
          </View>
        )}
          </View>
  
        </View>
  
        <AddHabitModal visible={habitModalVisible} onClose={() => setHabitModalVisible(false)} />
      



      </Animated.ScrollView>
    </View>
  );
}




function ResponsiveScrollRow({ children, isDesktop, innerStyle }: { children: React.ReactNode, isDesktop: boolean, innerStyle: any }) {
  if (isDesktop) {
    return (
      <View style={[innerStyle, { flexWrap: 'wrap', paddingRight: 0 }]}>
        {children}
      </View>
    );
  }
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -UI.padding.screen, paddingHorizontal: UI.padding.screen }}>
      <View style={innerStyle}>
        {children}
      </View>
    </ScrollView>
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
    borderWidth: 1,
    borderColor: '#E2E8F0', // fallback, overridden by inline style
    padding: UI.padding.card,
    gap: UI.spacing.sm,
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
  goalCard: { padding: 12, borderRadius: UI.radius, borderWidth: UI.border.width, gap: 8, backgroundColor: '#FFFFFF' },
  goalTitle: { fontSize: 14, fontFamily: Fonts.Body.semiBold, lineHeight: 18 },
  progressContainer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden', flex: 1 },
  progressFill: { height: '100%', borderRadius: 4 },
  progressText: { fontSize: 11, fontFamily: Fonts.Body.medium },
  projectCard: { padding: 12, borderRadius: UI.radius, borderWidth: UI.border.width, width: 140, minHeight: 80, justifyContent: 'space-between', backgroundColor: '#FFFFFF' },
  projectTitle: { fontSize: 14, fontFamily: Fonts.Body.semiBold },
  projectDate: { fontSize: 11, marginTop: 4, fontFamily: Fonts.Body.regular },
  laTag: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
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
  },
  laTagText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
  }
});

