import React from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';

const TYPE_CONFIG: Record<string, { icon: string; label: string }> = {
  idea: { icon: 'bulb-outline', label: 'Idea' },
  decision: { icon: 'git-branch-outline', label: 'Decision' },
  lesson: { icon: 'school-outline', label: 'Lesson' },
  insight: { icon: 'flash-outline', label: 'Insight' },
};

const MODE_LABELS: Record<string, string> = {
  working: 'Working memory',
  project: 'Project memory',
  longterm: 'Long-term',
  identity: 'Identity',
};

export default function MemoryDetailScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { memories } = useAtlas();

  const memory = memories.find(m => m.id === id);
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  if (!memory) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, alignItems: 'center', justifyContent: 'center' }]}>
        <Text style={{ color: colors.mutedForeground }}>Memory not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary }}>Go back</Text>
        </Pressable>
      </View>
    );
  }

  const cfg = TYPE_CONFIG[memory.type] ?? TYPE_CONFIG.insight;
  const typeColor = {
    idea: colors.businessColor,
    decision: colors.mindColor,
    lesson: colors.craftColor,
    insight: colors.learningColor,
  }[memory.type] ?? colors.primary;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 10, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} hitSlop={8}>
          <Ionicons name="arrow-back" size={22} color={colors.foreground} />
        </Pressable>
        <View style={[styles.typeBadge, { backgroundColor: typeColor + '18' }]}>
          <Ionicons name={cfg.icon as Parameters<typeof Ionicons>[0]['name']} size={14} color={typeColor} />
          <Text style={[styles.typeText, { color: typeColor }]}>{cfg.label}</Text>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={{ padding: 16, gap: 20, paddingBottom: insets.bottom + 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.content, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
          {memory.content}
        </Text>

        {/* Tags */}
        {memory.tags.length > 0 && (
          <View style={styles.tagsRow}>
            {memory.tags.map(tag => (
              <View key={tag} style={[styles.tag, { backgroundColor: colors.secondary }]}>
                <Text style={[styles.tagText, { color: colors.mutedForeground }]}>#{tag}</Text>
              </View>
            ))}
          </View>
        )}

        {/* Meta */}
        <View style={[styles.metaCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <View style={styles.metaRow}>
            <Ionicons name="layers-outline" size={15} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              Mode: {MODE_LABELS[memory.mode] ?? memory.mode}
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="trending-up-outline" size={15} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              Importance: {memory.importance}/100
            </Text>
          </View>
          <View style={styles.metaRow}>
            <Ionicons name="calendar-outline" size={15} color={colors.mutedForeground} />
            <Text style={[styles.metaText, { color: colors.mutedForeground }]}>
              {new Date(memory.createdAt).toLocaleDateString('en-US', {
                weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
              })}
            </Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  typeBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  typeText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', textTransform: 'capitalize' },
  content: { fontSize: 17, lineHeight: 28 },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tag: { paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  tagText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  metaCard: { borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, padding: 14, gap: 10 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  metaText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
});
