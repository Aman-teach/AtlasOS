import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Modal } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import type { Capture, ExtractedTask, ExtractedMemory } from '@/types/atlas';
import * as Haptics from 'expo-haptics';

interface Props {
  capture: Capture;
  visible: boolean;
  onApprove: (tasks: ExtractedTask[], memories: ExtractedMemory[]) => void;
  onDiscard: () => void;
  onClose: () => void;
}

export function ReviewCard({ capture, visible, onApprove, onDiscard, onClose }: Props) {
  const colors = useColors();
  const [selectedTasks, setSelectedTasks] = useState<Set<number>>(
    new Set((capture.extractedTasks ?? []).map((_, i) => i))
  );
  const [selectedMemories, setSelectedMemories] = useState<Set<number>>(
    new Set((capture.extractedMemories ?? []).map((_, i) => i))
  );

  // Re-sync selections when extracted data arrives (async from server)
  React.useEffect(() => {
    setSelectedTasks(new Set((capture.extractedTasks ?? []).map((_, i) => i)));
    setSelectedMemories(new Set((capture.extractedMemories ?? []).map((_, i) => i)));
  }, [capture.id, capture.extractedTasks?.length, capture.extractedMemories?.length]);

  const toggleTask = (i: number) => {
    const next = new Set(selectedTasks);
    next.has(i) ? next.delete(i) : next.add(i);
    setSelectedTasks(next);
  };

  const toggleMemory = (i: number) => {
    const next = new Set(selectedMemories);
    next.has(i) ? next.delete(i) : next.add(i);
    setSelectedMemories(next);
  };

  const handleApprove = () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const tasks = (capture.extractedTasks ?? []).filter((_, i) => selectedTasks.has(i));
    const memories = (capture.extractedMemories ?? []).filter((_, i) => selectedMemories.has(i));
    onApprove(tasks, memories);
  };

  const TYPE_COLORS: Record<string, string> = {
    idea: colors.businessColor,
    decision: colors.mindColor,
    lesson: colors.craftColor,
    insight: colors.learningColor,
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="formSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <View>
            <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
              Review capture
            </Text>
            <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
              Atlas found these — approve or discard
            </Text>
          </View>
          <Pressable onPress={onClose} hitSlop={8}>
            <Ionicons name="close" size={22} color={colors.mutedForeground} />
          </Pressable>
        </View>

        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {/* Summary */}
          {capture.summary && (
            <View style={[styles.section, { backgroundColor: colors.surface, borderRadius: colors.radius }]}>
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>Summary</Text>
              <Text style={[styles.summary, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                {capture.summary}
              </Text>
            </View>
          )}

          {/* Tasks */}
          {(capture.extractedTasks ?? []).length > 0 && (
            <View style={styles.group}>
              <Text style={[styles.groupLabel, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
                Tasks
              </Text>
              {(capture.extractedTasks ?? []).map((task, i) => (
                <Pressable
                  key={i}
                  onPress={() => toggleTask(i)}
                  style={[styles.item, {
                    backgroundColor: colors.card,
                    borderColor: selectedTasks.has(i) ? colors.primary : colors.border,
                    borderWidth: selectedTasks.has(i) ? 1.5 : StyleSheet.hairlineWidth,
                  }]}
                >
                  <View style={[styles.itemCheck, {
                    backgroundColor: selectedTasks.has(i) ? colors.primary : 'transparent',
                    borderColor: selectedTasks.has(i) ? colors.primary : colors.border,
                  }]}>
                    {selectedTasks.has(i) && <Ionicons name="checkmark" size={10} color={colors.primaryForeground} />}
                  </View>
                  <View style={styles.itemContent}>
                    <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: 'Inter_500Medium' }]}>
                      {task.title}
                    </Text>
                    {task.estimateMin && (
                      <Text style={[styles.itemMeta, { color: colors.mutedForeground }]}>
                        ~{task.estimateMin}m
                      </Text>
                    )}
                  </View>
                </Pressable>
              ))}
            </View>
          )}

          {/* Memories */}
          {(capture.extractedMemories ?? []).length > 0 && (
            <View style={styles.group}>
              <Text style={[styles.groupLabel, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
                Memories
              </Text>
              {(capture.extractedMemories ?? []).map((mem, i) => (
                <Pressable
                  key={i}
                  onPress={() => toggleMemory(i)}
                  style={[styles.item, {
                    backgroundColor: colors.card,
                    borderColor: selectedMemories.has(i) ? colors.primary : colors.border,
                    borderWidth: selectedMemories.has(i) ? 1.5 : StyleSheet.hairlineWidth,
                  }]}
                >
                  <View style={[styles.itemCheck, {
                    backgroundColor: selectedMemories.has(i) ? colors.primary : 'transparent',
                    borderColor: selectedMemories.has(i) ? colors.primary : colors.border,
                  }]}>
                    {selectedMemories.has(i) && <Ionicons name="checkmark" size={10} color={colors.primaryForeground} />}
                  </View>
                  <View style={styles.itemContent}>
                    <View style={[styles.memTypeBadge, { backgroundColor: (TYPE_COLORS[mem.type] ?? colors.primary) + '18' }]}>
                      <Text style={[styles.memTypeText, { color: TYPE_COLORS[mem.type] ?? colors.primary }]}>
                        {mem.type}
                      </Text>
                    </View>
                    <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                      {mem.content}
                    </Text>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </ScrollView>

        {/* Actions */}
        <View style={[styles.actions, { borderTopColor: colors.border }]}>
          <Pressable onPress={onDiscard} style={[styles.discardBtn, { borderColor: colors.border }]}>
            <Text style={[styles.discardText, { color: colors.mutedForeground, fontFamily: 'Inter_500Medium' }]}>
              Discard
            </Text>
          </Pressable>
          <Pressable onPress={handleApprove} style={[styles.approveBtn, { backgroundColor: colors.primary }]}>
            <Ionicons name="checkmark-circle" size={18} color={colors.primaryForeground} />
            <Text style={[styles.approveText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
              Create {selectedTasks.size + selectedMemories.size} item{selectedTasks.size + selectedMemories.size !== 1 ? 's' : ''}
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    padding: 20,
    paddingTop: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 18 },
  headerSub: { fontSize: 13, marginTop: 2 },
  scroll: { flex: 1 },
  scrollContent: { padding: 16, gap: 16, paddingBottom: 24 },
  section: { padding: 14 },
  sectionLabel: { fontSize: 11, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 6 },
  summary: { fontSize: 14, lineHeight: 20 },
  group: { gap: 8 },
  groupLabel: { fontSize: 15, marginBottom: 4 },
  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    padding: 13,
    borderRadius: 11,
    gap: 10,
  },
  itemCheck: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
    flexShrink: 0,
  },
  itemContent: { flex: 1, gap: 4 },
  itemTitle: { fontSize: 14, lineHeight: 20 },
  itemMeta: { fontSize: 12 },
  memTypeBadge: { alignSelf: 'flex-start', paddingHorizontal: 7, paddingVertical: 2, borderRadius: 4, marginBottom: 2 },
  memTypeText: { fontSize: 10, fontFamily: 'Inter_600SemiBold', textTransform: 'capitalize' },
  actions: {
    flexDirection: 'row',
    gap: 10,
    padding: 16,
    paddingBottom: 24,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  discardBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  discardText: { fontSize: 15 },
  approveBtn: {
    flex: 2,
    height: 48,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 7,
  },
  approveText: { fontSize: 15 },
});
