import React, { useState } from 'react';
import {
  View, Text, ScrollView, Pressable, StyleSheet, TextInput,
  Modal, Platform, Alert, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { TaskCard } from '@/components/tasks/TaskCard';
import type { TaskPriority, TaskStatus } from '@/types/atlas';

const TAB_BAR_HEIGHT = 80;

type Filter = 'all' | 'todo' | 'doing' | 'done';

export default function TasksScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, lifeAreas, addTask, completeTask, updateTask, isLoading } = useAtlas();
  const [filter, setFilter] = useState<Filter>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newPriority, setNewPriority] = useState<TaskPriority>('medium');
  const [newEstimate, setNewEstimate] = useState('');
  const [addLoading, setAddLoading] = useState(false);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const filtered = tasks.filter(t => filter === 'all' ? t.status !== 'done' : t.status === filter)
    .sort((a, b) => {
      if (a.status === 'doing' && b.status !== 'doing') return -1;
      if (b.status === 'doing' && a.status !== 'doing') return 1;
      return b.leverageScore - a.leverageScore;
    });

  const handleAddTask = async () => {
    if (!newTitle.trim()) return;
    setAddLoading(true);
    try {
      await addTask({
        title: newTitle.trim(),
        status: 'todo',
        priority: newPriority,
        leverageScore: newPriority === 'high' ? 80 : newPriority === 'medium' ? 50 : 20,
        estimateMin: newEstimate ? parseInt(newEstimate, 10) : undefined,
        lifeAreaId: lifeAreas[0]?.id,
      });
      setNewTitle('');
      setNewPriority('medium');
      setNewEstimate('');
      setShowAdd(false);
    } finally {
      setAddLoading(false);
    }
  };

  const FILTERS: { key: Filter; label: string }[] = [
    { key: 'all', label: 'Active' },
    { key: 'doing', label: 'In progress' },
    { key: 'todo', label: 'To do' },
    { key: 'done', label: 'Done' },
  ];

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          Tasks
        </Text>
        <Pressable onPress={() => setShowAdd(true)} hitSlop={8}>
          <Ionicons name="add-circle" size={28} color={colors.primary} />
        </Pressable>
      </View>

      {/* Filter pills */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={[styles.filterBar, { borderBottomColor: colors.border }]} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
        {FILTERS.map(f => (
          <Pressable
            key={f.key}
            onPress={() => setFilter(f.key)}
            style={[styles.filterPill, {
              backgroundColor: filter === f.key ? colors.primary : colors.card,
              borderColor: filter === f.key ? colors.primary : colors.border,
            }]}
          >
            <Text style={[styles.filterText, {
              color: filter === f.key ? colors.primaryForeground : colors.mutedForeground,
              fontFamily: filter === f.key ? 'Inter_600SemiBold' : 'Inter_400Regular',
            }]}>
              {f.label}
            </Text>
          </Pressable>
        ))}
      </ScrollView>

      {/* Task list */}
      <ScrollView
        contentContainerStyle={{
          padding: 16,
          paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20,
        }}
        showsVerticalScrollIndicator={false}
      >
        {isLoading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : filtered.length === 0 ? (
          <View style={[styles.empty, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Ionicons name="checkmark-done-circle-outline" size={36} color={colors.mutedForeground} />
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              {filter === 'done' ? 'Nothing completed yet' : 'All clear'}
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              {filter === 'done' ? 'Complete tasks and they appear here.' : 'No tasks here. Add one or capture a thought.'}
            </Text>
          </View>
        ) : (
          filtered.map(task => {
            const lifeArea = lifeAreas.find(la => la.id === task.lifeAreaId);
            return (
              <TaskCard
                key={task.id}
                task={task}
                lifeArea={lifeArea}
                onComplete={() => {
                  if (task.status !== 'done') completeTask(task.id);
                  else updateTask(task.id, { status: 'todo', completedAt: undefined });
                }}
                onPress={() => router.push(`/task/${task.id}`)}
              />
            );
          })
        )}
      </ScrollView>

      {/* Add task modal */}
      <Modal visible={showAdd} animationType="slide" presentationStyle="formSheet" onRequestClose={() => setShowAdd(false)}>
        <View style={[styles.modal, { backgroundColor: colors.background }]}>
          <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
              New task
            </Text>
            <Pressable onPress={() => setShowAdd(false)} hitSlop={8}>
              <Ionicons name="close" size={22} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.modalBody}>
            <TextInput
              value={newTitle}
              onChangeText={setNewTitle}
              placeholder="What needs to get done?"
              placeholderTextColor={colors.mutedForeground}
              multiline
              style={[styles.titleInput, {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.foreground,
                fontFamily: 'Inter_400Regular',
              }]}
              autoFocus
            />
            {/* Priority */}
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Priority</Text>
            <View style={styles.priorityRow}>
              {(['high', 'medium', 'low'] as TaskPriority[]).map(p => (
                <Pressable
                  key={p}
                  onPress={() => setNewPriority(p)}
                  style={[styles.priorityBtn, {
                    backgroundColor: newPriority === p ? PRIORITY_BG[p] : colors.card,
                    borderColor: newPriority === p ? PRIORITY_BORDER[p] : colors.border,
                  }]}
                >
                  <Text style={[styles.priorityBtnText, {
                    color: newPriority === p ? PRIORITY_BORDER[p] : colors.mutedForeground,
                    fontFamily: 'Inter_600SemiBold',
                  }]}>
                    {p.charAt(0).toUpperCase() + p.slice(1)}
                  </Text>
                </Pressable>
              ))}
            </View>
            {/* Estimate */}
            <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Estimate (minutes)</Text>
            <TextInput
              value={newEstimate}
              onChangeText={setNewEstimate}
              placeholder="25"
              placeholderTextColor={colors.mutedForeground}
              keyboardType="number-pad"
              style={[styles.estimateInput, {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.foreground,
                fontFamily: 'Inter_400Regular',
              }]}
            />
            <Pressable
              onPress={handleAddTask}
              disabled={!newTitle.trim() || addLoading}
              style={[styles.addBtn, {
                backgroundColor: newTitle.trim() ? colors.primary : colors.muted,
              }]}
            >
              {addLoading
                ? <ActivityIndicator color={colors.primaryForeground} />
                : <Text style={[styles.addBtnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                    Add task
                  </Text>
              }
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const PRIORITY_BG: Record<string, string> = { high: '#C0392B18', medium: '#C8794118', low: '#6B9E6E18' };
const PRIORITY_BORDER: Record<string, string> = { high: '#C0392B', medium: '#C87941', low: '#6B9E6E' };

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontSize: 24 },
  filterBar: { borderBottomWidth: StyleSheet.hairlineWidth, paddingVertical: 10 },
  filterPill: { paddingHorizontal: 14, paddingVertical: 6, borderRadius: 20, borderWidth: 1 },
  filterText: { fontSize: 13 },
  empty: { borderRadius: 14, borderWidth: 1, padding: 32, alignItems: 'center', gap: 10, marginTop: 20 },
  emptyTitle: { fontSize: 17 },
  emptyText: { fontSize: 14, textAlign: 'center', fontFamily: 'Inter_400Regular' },
  modal: { flex: 1 },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    paddingTop: 24,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: { fontSize: 18 },
  modalBody: { padding: 16, gap: 12 },
  titleInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  fieldLabel: { fontSize: 13, fontFamily: 'Inter_500Medium', letterSpacing: 0.2 },
  priorityRow: { flexDirection: 'row', gap: 10 },
  priorityBtn: { flex: 1, paddingVertical: 10, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  priorityBtnText: { fontSize: 14 },
  estimateInput: { height: 46, borderRadius: 11, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  addBtn: { height: 52, borderRadius: 14, alignItems: 'center', justifyContent: 'center', marginTop: 8 },
  addBtnText: { fontSize: 16 },
});
