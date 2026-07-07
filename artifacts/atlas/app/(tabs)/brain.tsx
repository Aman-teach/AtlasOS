import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { LifeAreaCard } from '@/components/brain/LifeAreaCard';
import { MemoryCard } from '@/components/brain/MemoryCard';

const TAB_BAR_HEIGHT = 80;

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

function BrainStats() {
  const colors = useColors();
  const { tasks, lifeAreas } = useAtlas();

  const activeTasks = tasks.filter(t => t.status !== 'done').length;
  const now = new Date();
  const doneToday = tasks.filter(t => {
    if (!t.completedAt) return false;
    const d = new Date(t.completedAt);
    return d.getFullYear() === now.getFullYear()
      && d.getMonth() === now.getMonth()
      && d.getDate() === now.getDate();
  }).length;
  const avgMomentum = lifeAreas.length
    ? Math.round(lifeAreas.reduce((s, la) => s + la.momentum, 0) / lifeAreas.length)
    : 0;

  const statItems = [
    { label: 'Active tasks', value: activeTasks },
    { label: 'Done today', value: doneToday },
    { label: 'Momentum', value: `${avgMomentum}%` },
  ];

  return (
    <View style={styles.statsRow}>
      {statItems.map(stat => (
        <View key={stat.label} style={[styles.statCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Text style={[styles.statValue, { color: colors.primary, fontFamily: 'Inter_700Bold' }]}>
            {stat.value}
          </Text>
          <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>
            {stat.label}
          </Text>
        </View>
      ))}
    </View>
  );
}

export default function BrainScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { lifeAreas, memories, isLoading } = useAtlas();
  const [search, setSearch] = useState('');
  const [activeType, setActiveType] = useState<string>('all');

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const filteredMemories = memories.filter(m => {
    const matchType = activeType === 'all' || m.type === activeType;
    const matchSearch = !search.trim()
      || m.content.toLowerCase().includes(search.toLowerCase())
      || m.tags.some(t => t.toLowerCase().includes(search.toLowerCase()));
    return matchType && matchSearch;
  });

  const MEMORY_TYPES = ['all', 'idea', 'decision', 'lesson', 'insight'];

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topPad + 12,
        paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20,
        gap: 24,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Brain
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
          {memories.length} memories · {lifeAreas.length} life areas
        </Text>
      </View>

      {/* Life Areas */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
          Life areas
        </Text>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : lifeAreas.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No life areas yet — they'll be seeded on first launch.
          </Text>
        ) : (
          <View style={styles.areaGrid}>
            {lifeAreas.map(area => (
              <View key={area.id} style={styles.areaCell}>
                <LifeAreaCard
                  area={area}
                  color={getAreaColor(area.name, colors)}
                  onPress={() => {}}
                />
              </View>
            ))}
          </View>
        )}
      </View>

      {/* Stats */}
      <View style={styles.sectionPadded}>
        <BrainStats />
      </View>

      {/* Memory search & list */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
          Memories
        </Text>

        {/* Search */}
        <View style={[styles.searchBar, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="search-outline" size={16} color={colors.mutedForeground} />
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Search memories..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch('')} hitSlop={8}>
              <Ionicons name="close-circle" size={16} color={colors.mutedForeground} />
            </Pressable>
          )}
        </View>

        {/* Type filter */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={{ marginHorizontal: -16, paddingHorizontal: 16 }}
        >
          <View style={{ flexDirection: 'row', gap: 7, paddingRight: 16 }}>
            {MEMORY_TYPES.map(t => (
              <Pressable
                key={t}
                onPress={() => setActiveType(t)}
                style={[styles.typePill, {
                  backgroundColor: activeType === t ? colors.primary : colors.card,
                  borderColor: activeType === t ? colors.primary : colors.border,
                }]}
              >
                <Text style={[styles.typePillText, {
                  color: activeType === t ? colors.primaryForeground : colors.mutedForeground,
                  fontFamily: activeType === t ? 'Inter_600SemiBold' : 'Inter_400Regular',
                }]}>
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </ScrollView>

        {/* Memory list */}
        {filteredMemories.length === 0 ? (
          <View style={[styles.emptyBox, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="library-outline" size={32} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              {memories.length === 0 ? 'No memories yet' : 'Nothing matches'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {memories.length === 0
                ? 'Capture thoughts and Atlas will extract memories from them.'
                : 'Try different search terms or filters.'}
            </Text>
          </View>
        ) : (
          filteredMemories.map(m => (
            <MemoryCard
              key={m.id}
              memory={m}
              onPress={() => router.push(`/memory/${m.id}`)}
            />
          ))
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { paddingHorizontal: 16, gap: 2 },
  title: { fontSize: 24 },
  subtitle: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  section: { paddingHorizontal: 16, gap: 12 },
  sectionPadded: { paddingHorizontal: 16 },
  sectionTitle: { fontSize: 17 },
  areaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  areaCell: { width: '48%' },
  statsRow: { flexDirection: 'row', gap: 10 },
  statCard: {
    flex: 1,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    alignItems: 'center',
    gap: 3,
  },
  statValue: { fontSize: 22 },
  statLabel: { fontSize: 11, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderRadius: 11,
    borderWidth: 1,
    paddingHorizontal: 12,
    height: 42,
  },
  searchInput: { flex: 1, fontSize: 14 },
  typePill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  typePillText: { fontSize: 13 },
  emptyBox: { borderRadius: 14, borderWidth: 1, padding: 28, alignItems: 'center', gap: 10 },
  emptyTitle: { fontSize: 17 },
  emptyText: { fontSize: 14, textAlign: 'center', fontFamily: 'Inter_400Regular' },
});
