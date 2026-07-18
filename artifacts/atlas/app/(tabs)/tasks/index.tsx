import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, Modal } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Plus, Compass, Sun, Calendar, CalendarClock, CheckCircle, BarChart2, LucideIcon, FolderOpen } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { TaskListHeader } from '@/components/tasks/TaskListHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { TaskCard } from '@/components/tasks/TaskCard';
import * as Haptics from 'expo-haptics';

export default function TasksDirectoryScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tags, tasks, addTag, deleteTag, completeTask, deleteTask } = useAtlas();
  const [search, setSearch] = useState('');
  
  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const todayStr = new Date().toISOString().split('T')[0];
  const tomorrowObj = new Date();
  tomorrowObj.setDate(tomorrowObj.getDate() + 1);
  const tomorrowStr = tomorrowObj.toISOString().split('T')[0];

  const searchResults = search.trim() 
    ? tasks.filter(t => 
        t.title.toLowerCase().includes(search.toLowerCase()) || 
        t.notes?.toLowerCase().includes(search.toLowerCase())
      ).sort((a, b) => b.leverageScore - a.leverageScore)
    : [];

  const getCount = (filter: string) => {
    const activeTasks = tasks.filter(t => t.status !== 'done');
    if (filter === 'today') return activeTasks.filter(t => t.scheduledFor?.startsWith(todayStr)).length;
    if (filter === 'tomorrow') return activeTasks.filter(t => t.scheduledFor?.startsWith(tomorrowStr)).length;
    if (filter === 'planned') return activeTasks.filter(t => t.scheduledFor && t.scheduledFor > tomorrowStr).length;
    if (filter === 'completed') return tasks.filter(t => t.status === 'done').length;
    return 0;
  };

  // Global Stats calculation
  const activeTasks = tasks.filter(t => t.status !== 'done');
  const estimatedMinutes = activeTasks.reduce((sum, t) => sum + (t.estimateMin || 0), 0);
  const incompleteCount = activeTasks.length;
  const timeSpentMinutes = tasks.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  const completedCount = tasks.filter(t => t.status === 'done').length;

  const NavCard = ({ IconComponent, label, filter, color, route, fullWidth }: { IconComponent: LucideIcon, label: string, filter?: string, color: string, route?: string, fullWidth?: boolean }) => {
    const count = filter ? getCount(filter) : 0;
    return (
      <AnimatedPressable 
        style={[
          styles.navCard, 
          { backgroundColor: colors.card, borderColor: colors.border, width: fullWidth ? '100%' : '48%' }
        ]} 
        scaleTo={0.96}
        onPress={() => {
          if (route) router.push(route as any);
          else router.push(`/(tabs)/tasks/list?filter=${filter}`);
        }}
      >
        <View style={[styles.navCardIcon, { backgroundColor: color + '15' }]}>
          <IconComponent size={24} color={color} strokeWidth={2} />
        </View>
        <Text style={[styles.navCardLabel, { color: colors.foreground }]}>{label}</Text>
        {count > 0 ? (
          <Text style={[styles.navCardCount, { color: colors.foreground }]}>{count}</Text>
        ) : null}
      </AnimatedPressable>
    );
  };

  const TagPill = ({ tag }: { tag: any }) => {
    const count = tasks.filter(t => t.status !== 'done' && t.tagIds?.includes(tag.id)).length;
    return (
      <Pressable 
        style={({ pressed }) => [
          styles.tagPill, 
          { backgroundColor: tag.color + '15', borderColor: tag.color + '30' },
          pressed && { opacity: 0.8 }
        ]} 
        onPress={() => router.push(`/(tabs)/tasks/list?tagId=${tag.id}`)}
        onLongPress={() => {
          Alert.alert(
            'Delete Tag',
            `Are you sure you want to delete "${tag.name}"?`,
            [
              { text: 'Cancel', style: 'cancel' },
              { text: 'Delete', style: 'destructive', onPress: () => deleteTag(tag.id) }
            ]
          );
        }}
      >
        <View style={[styles.tagDot, { backgroundColor: tag.color }]} />
        <Text style={[styles.tagPillLabel, { color: tag.color }]}>{tag.name}</Text>
        {count > 0 ? (
          <Text style={[styles.tagPillCount, { color: tag.color }]}>{count}</Text>
        ) : null}
      </Pressable>
    );
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
          Tasks
        </Text>
        <Pressable onPress={() => router.push('/stats')} hitSlop={10}>
          <BarChart2 size={24} color={colors.primary} strokeWidth={2} />
        </Pressable>
      </View>

      <ScrollView 
        contentContainerStyle={{ padding: 16, paddingBottom: 100 }}
        showsVerticalScrollIndicator={false}
      >
        <TaskListHeader 
          estimatedMinutes={estimatedMinutes}
          incompleteCount={incompleteCount}
          timeSpentMinutes={timeSpentMinutes}
          completedCount={completedCount}
        />

        <View style={[styles.searchContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={20} color={colors.mutedForeground} strokeWidth={2} />
          <TextInput 
            placeholder="Search tasks..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.searchInput, { color: colors.foreground }]}
            value={search}
            onChangeText={setSearch}
          />
        </View>

        {search.trim() ? (
          <View style={{ gap: 0, marginTop: 8 }}>
            {searchResults.length === 0 ? (
              <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 32, fontFamily: 'Inter_400Regular' }}>
                No tasks found for "{search}"
              </Text>
            ) : (
              searchResults.map(task => {
                const taskTags = tags.filter(tag => task.tagIds?.includes(tag.id));
                return (
                  <TaskCard
                    key={task.id}
                    task={task}
                    tags={taskTags}
                    onComplete={() => {
                      if (task.status !== 'done') {
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        completeTask(task.id);
                      }
                    }}
                    onDelete={() => {
                      Alert.alert('Delete Task', 'Are you sure?', [
                        { text: 'Cancel', style: 'cancel' },
                        { text: 'Delete', style: 'destructive', onPress: () => deleteTask(task.id) }
                      ]);
                    }}
                    onPress={() => router.push(`/task/${task.id}`)}
                    onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                  />
                );
              })
            )}
          </View>
        ) : (
          <>
            <View style={styles.grid}>
              <NavCard IconComponent={FolderOpen} label="Projects" color={colors.businessColor} route="/(tabs)/tasks/plan" fullWidth />
              <NavCard IconComponent={Sun} label="Today" filter="today" color={colors.craftColor} />
              <NavCard IconComponent={Calendar} label="Tomorrow" filter="tomorrow" color={colors.businessColor} />
              <NavCard IconComponent={CalendarClock} label="Planned" filter="planned" color={colors.primary} />
              <NavCard IconComponent={Calendar} label="Calendar" color={colors.healthColor} route="/(tabs)/tasks/calendar" />
              <NavCard IconComponent={CheckCircle} label="Completed" filter="completed" color={colors.mutedForeground} fullWidth />
            </View>

            <View style={styles.divider} />
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>My Tags</Text>

            <View style={styles.tagsGrid}>
              {tags.map(tag => (
                <TagPill key={tag.id} tag={tag} />
              ))}

              <Pressable style={({ pressed }) => [styles.createTagPill, { borderColor: colors.border }, pressed && { opacity: 0.7 }]} onPress={() => setIsCreatingTag(true)}>
                <Plus size={16} color={colors.mutedForeground} strokeWidth={2.5} />
                <Text style={[styles.createTagText, { color: colors.mutedForeground }]}>Add Tag</Text>
              </Pressable>
            </View>
          </>
        )}
      </ScrollView>

      {/* Create Tag Modal */}
      <Modal visible={isCreatingTag} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create New Tag</Text>
            
            <TextInput
              style={[styles.modalInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
              placeholder="Tag Name"
              placeholderTextColor={colors.mutedForeground}
              value={newTagName}
              onChangeText={setNewTagName}
              autoFocus
            />

            <View style={styles.modalActions}>
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.card }]} onPress={() => {
                setIsCreatingTag(false);
                setNewTagName('');
              }}>
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>Cancel</Text>
              </Pressable>
              
              <Pressable style={[styles.modalBtn, { backgroundColor: colors.primary }]} onPress={async () => {
                if (!newTagName.trim()) return;
                const TAG_COLORS = ['#3498DB', '#E74C3C', '#2ECC71', '#F1C40F', '#9B59B6', '#E67E22', '#1ABC9C', '#34495E'];
                const randomColor = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
                await addTag({ name: newTagName.trim(), color: randomColor });
                setIsCreatingTag(false);
                setNewTagName('');
              }}>
                <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold' }}>Create</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  headerTitle: { fontSize: 24 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 44,
    borderRadius: 10,
    borderWidth: 1,
    marginBottom: 24,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    justifyContent: 'space-between',
  },
  navCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    flexDirection: 'column',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    minHeight: 110,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  navCardIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 12,
  },
  navCardLabel: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  navCardCount: {
    fontSize: 24,
    fontFamily: 'Inter_600SemiBold',
    position: 'absolute',
    top: 16,
    right: 16,
  },
  sectionTitle: {
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 16,
  },
  tagsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  tagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    gap: 6,
  },
  tagDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  tagPillLabel: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  tagPillCount: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    opacity: 0.7,
  },
  createTagPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderStyle: 'dashed',
    gap: 4,
  },
  createTagText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  divider: {
    height: 1,
    backgroundColor: '#00000015',
    marginVertical: 24,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
  },
  modalInput: {
    height: 48,
    borderWidth: 1,
    borderRadius: 8,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: 12,
  },
  modalBtn: {
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 8,
  }
});
