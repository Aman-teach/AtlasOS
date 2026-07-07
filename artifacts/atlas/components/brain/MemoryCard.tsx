import React from 'react';
import { View, Text, Pressable, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { Memory, MemoryType } from '@/types/atlas';

const TYPE_CONFIG: Record<MemoryType, { icon: string; color: string; label: string }> = {
  idea: { icon: 'bulb-outline', color: '#C87941', label: 'Idea' },
  decision: { icon: 'git-branch-outline', color: '#5C7EA8', label: 'Decision' },
  lesson: { icon: 'school-outline', color: '#6B9E6E', label: 'Lesson' },
  insight: { icon: 'flash-outline', color: '#8B6BB5', label: 'Insight' },
};

interface Props {
  memory: Memory;
  onPress: () => void;
}

export function MemoryCard({ memory, onPress }: Props) {
  const colors = useColors();
  const cfg = TYPE_CONFIG[memory.type];
  const timeAgo = getTimeAgo(memory.createdAt);

  return (
    <Pressable
      onPress={onPress}
      style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <View style={[styles.typeIcon, { backgroundColor: cfg.color + '18' }]}>
        <Ionicons name={cfg.icon as Parameters<typeof Ionicons>[0]['name']} size={16} color={cfg.color} />
      </View>
      <View style={styles.content}>
        <Text style={[styles.content_text, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]} numberOfLines={2}>
          {memory.content}
        </Text>
        <View style={styles.footer}>
          <Text style={[styles.typeLabel, { color: cfg.color }]}>{cfg.label}</Text>
          {memory.tags.slice(0, 2).map(tag => (
            <Text key={tag} style={[styles.tag, { color: colors.mutedForeground }]}>#{tag}</Text>
          ))}
          <Text style={[styles.time, { color: colors.mutedForeground }]}>{timeAgo}</Text>
        </View>
      </View>
    </Pressable>
  );
}

function getTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return `${days}d ago`;
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    marginBottom: 8,
    gap: 12,
  },
  typeIcon: {
    width: 32,
    height: 32,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  content: { flex: 1, gap: 5 },
  content_text: { fontSize: 14, lineHeight: 20 },
  footer: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 },
  typeLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  tag: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  time: { fontSize: 11, fontFamily: 'Inter_400Regular', marginLeft: 'auto' },
});
