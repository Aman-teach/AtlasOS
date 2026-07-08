import React, { useEffect, useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, RefreshControl, Platform, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import { TaskCard } from '@/components/tasks/TaskCard';
import * as Haptics from 'expo-haptics';

const TAB_BAR_HEIGHT = 80;

export default function HomeScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { tasks, lifeAreas, tags, fetchDailyBrief, refresh, isLoading, completeTask } = useAtlas();
  const [brief, setBrief] = useState('');
  const [briefLoading, setBriefLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  const firstName = user?.name?.split(' ')[0] ?? 'there';

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  // Today's plan = non-done tasks sorted by leverage score
  const todaysTasks = tasks
    .filter(t => t.status !== 'done')
    .sort((a, b) => b.leverageScore - a.leverageScore)
    .slice(0, 5);

  useEffect(() => {
    loadBrief();
  }, [tasks.length]);

  const loadBrief = async () => {
    setBriefLoading(true);
    try {
      const b = await fetchDailyBrief();
      setBrief(b);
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
      <ScrollView
        contentContainerStyle={{
          paddingTop: topPad + 16,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20,
          paddingHorizontal: 16,
          gap: 20,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor={colors.primary} />}
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.headerRow}>
          <View>
            <Text style={[styles.greeting, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
              {greeting}
            </Text>
            <Text style={[styles.name, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
              {firstName}
            </Text>
          </View>
          <View style={styles.headerRight}>
            {doneTodayCount > 0 && (
              <View style={[styles.doneBadge, { backgroundColor: colors.craftColor + '20' }]}>
                <Ionicons name="checkmark-circle" size={13} color={colors.craftColor} />
                <Text style={[styles.doneBadgeText, { color: colors.craftColor }]}>
                  {doneTodayCount} done
                </Text>
              </View>
            )}
          </View>
        </View>

        {/* Atlas Brief */}
        <View style={[styles.briefCard, { backgroundColor: colors.primary + '12', borderColor: colors.primary + '30' }]}>
          <View style={styles.briefHeader}>
            <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <Text style={[styles.briefLabel, { color: colors.primary, fontFamily: 'Inter_600SemiBold' }]}>
              Atlas
            </Text>
          </View>
          {briefLoading
            ? <ActivityIndicator color={colors.primary} style={{ alignSelf: 'flex-start' }} />
            : <Text style={[styles.briefText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                {brief || 'Loading your daily brief...'}
              </Text>
          }
          <Pressable
            onPress={() => router.push('/(tabs)/atlas')}
            style={styles.briefAction}
          >
            <Text style={[styles.briefActionText, { color: colors.primary, fontFamily: 'Inter_600SemiBold' }]}>
              Talk to Atlas
            </Text>
            <Ionicons name="arrow-forward" size={14} color={colors.primary} />
          </Pressable>
        </View>

        {/* Life Area Momentum Row */}
        {lifeAreas.length > 0 && (
          <View style={styles.section}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Life areas
            </Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16, paddingHorizontal: 16 }}>
              <View style={styles.areaRow}>
                {lifeAreas.map(area => {
                  const areaColor = getAreaColor(area.name, colors);
                  return (
                    <Pressable
                      key={area.id}
                      onPress={() => router.push('/(tabs)/brain')}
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
          </View>
        )}

        {/* Today's Plan */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Today's plan
            </Text>
            <Pressable onPress={() => router.push('/(tabs)/tasks')} hitSlop={8}>
              <Text style={[styles.seeAll, { color: colors.primary, fontFamily: 'Inter_500Medium' }]}>
                All tasks
              </Text>
            </Pressable>
          </View>

          {isLoading ? (
            <ActivityIndicator color={colors.primary} />
          ) : todaysTasks.length === 0 ? (
            <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Ionicons name="checkmark-circle-outline" size={32} color={colors.mutedForeground} />
              <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
                No tasks yet. Capture something or add a task.
              </Text>
              <Pressable
                onPress={() => router.push('/(tabs)/capture')}
                style={[styles.emptyBtn, { backgroundColor: colors.primary }]}
              >
                <Text style={[styles.emptyBtnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                  Capture a thought
                </Text>
              </Pressable>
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
                  onFocus={() => {}}
                />
              );
            })
          )}
        </View>

        {/* Evening: Reflect prompt */}
        {hour >= 18 && (
          <Pressable
            onPress={() => router.push('/(tabs)/reflect')}
            style={[styles.reflectBanner, { backgroundColor: colors.mindColor + '12', borderColor: colors.mindColor + '30' }]}
          >
            <Ionicons name="moon-outline" size={20} color={colors.mindColor} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.reflectTitle, { color: colors.mindColor, fontFamily: 'Inter_600SemiBold' }]}>
                Time to reflect
              </Text>
              <Text style={[styles.reflectSub, { color: colors.mutedForeground }]}>
                Close today and let Atlas learn.
              </Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={colors.mindColor} />
          </Pressable>
        )}
      </ScrollView>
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
  greeting: { fontSize: 14 },
  name: { fontSize: 26, letterSpacing: -0.5 },
  headerRight: { flexDirection: 'row', gap: 8, alignItems: 'center' },
  doneBadge: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, paddingVertical: 4, borderRadius: 10 },
  doneBadgeText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  briefCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  briefHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  atlasAvatar: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  atlasAvatarText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  briefLabel: { fontSize: 13, letterSpacing: 0.2 },
  briefText: { fontSize: 14, lineHeight: 22 },
  briefAction: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start' },
  briefActionText: { fontSize: 13 },
  section: { gap: 12 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 17 },
  seeAll: { fontSize: 14 },
  areaRow: { flexDirection: 'row', gap: 8, paddingRight: 16 },
  areaChip: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 12, paddingVertical: 7, borderRadius: 20, borderWidth: 1 },
  areaStateDot: { width: 6, height: 6, borderRadius: 3 },
  areaChipText: { fontSize: 13 },
  emptyState: { borderRadius: 14, borderWidth: 1, padding: 24, alignItems: 'center', gap: 12 },
  emptyText: { fontSize: 14, textAlign: 'center', lineHeight: 20 },
  emptyBtn: { paddingHorizontal: 20, paddingVertical: 10, borderRadius: 10 },
  emptyBtnText: { fontSize: 14 },
  reflectBanner: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 14, borderWidth: 1, padding: 16 },
  reflectTitle: { fontSize: 15 },
  reflectSub: { fontSize: 13, marginTop: 1 },
});
