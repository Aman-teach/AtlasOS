import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, Modal, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Search, Plus, Sun, Calendar, CalendarClock, CheckCircle, BarChart2, LucideIcon, FolderOpen, AlertCircle, ChevronRight } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import { TaskListHeader } from '@/components/tasks/TaskListHeader';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { TaskCard } from '@/components/tasks/TaskCard';
import * as Haptics from 'expo-haptics';

export default function TasksDirectoryScreen() {
  const colors = useColors();
  const { width } = useWindowDimensions();
  const isDesktop = width >= 1024;
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { tags, tasks, addTag, deleteTag, completeTask, deleteTask, focusSessions } = useAtlas();
  const [search, setSearch] = useState('');
  const [isSearchFocused, setIsSearchFocused] = useState(false);
  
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
    if (filter === 'overdue') return activeTasks.filter(t => !t.scheduledFor || t.scheduledFor < todayStr).length;
    if (filter === 'completed') return tasks.filter(t => t.status === 'done').length;
    return 0;
  };

  const todaysTasks = tasks
    .filter(t => t.status !== 'done' && t.scheduledFor?.startsWith(todayStr))
    .sort((a, b) => b.leverageScore - a.leverageScore);

  const tomorrowTasks = tasks
    .filter(t => t.status !== 'done' && t.scheduledFor?.startsWith(tomorrowStr))
    .sort((a, b) => b.leverageScore - a.leverageScore);

  const overdueTasks = tasks
    .filter(t => t.status !== 'done' && (!t.scheduledFor || t.scheduledFor < todayStr))
    .sort((a, b) => b.leverageScore - a.leverageScore);

  const activeTasks = tasks.filter(t => t.status !== 'done');
  const estimatedMinutes = activeTasks.reduce((sum, t) => sum + (t.estimateMin || 0), 0);
  const incompleteCount = activeTasks.length;
  const timeSpentMinutes = tasks.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  const completedCount = tasks.filter(t => t.status === 'done').length;

  const hour = new Date().getHours();
  const timeGreeting = hour < 12 ? 'Morning tasks' : hour < 17 ? 'Afternoon tasks' : 'Evening overview';
  const firstName = user?.name ? user.name.split(' ')[0] : 'Explorer';

  const todayDateStr = new Date().toDateString();
  const todaysSessions = (focusSessions || []).filter(s => s.startedAt && new Date(s.startedAt).toDateString() === todayDateStr);
  const totalFocusMin = todaysSessions.reduce((sum, s) => sum + (s.actualMin || 0), 0);
  const focusHours = Math.floor(totalFocusMin / 60);
  const focusMins = totalFocusMin % 60;

  const getPromptText = () => {
    let text = "";
    
    if (totalFocusMin > 0) {
      if (focusHours > 0) {
        text += `${focusHours}h ${focusMins}m focused today. `;
      } else {
        text += `${focusMins}m focused today. `;
      }
    }

    if (todaysTasks.length > 0) {
      text += `You have ${todaysTasks.length} task${todaysTasks.length > 1 ? 's' : ''} left`;
    } else {
      text += "You're all caught up";
    }

    if (overdueTasks.length > 0) {
      text += `, and ${overdueTasks.length} overdue`;
    }
    
    return text + ".";
  };

  const NavListItem = ({ IconComponent, label, filter, color, route }: { IconComponent: LucideIcon, label: string, filter?: string, color: string, route?: string }) => {
    const count = filter ? getCount(filter) : 0;
    
    return (
      <AnimatedPressable 
        style={[styles.navListCard, { backgroundColor: colors.card, borderColor: colors.border }]} 
        scaleTo={0.98}
        onPress={() => {
          if (route) router.push(route as any);
          else router.push(`/(tabs)/tasks/list?filter=${filter}`);
        }}
      >
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={[styles.navListIcon, { backgroundColor: color + '15' }]}>
            <IconComponent size={18} color={color} strokeWidth={2} />
          </View>
          <Text style={[styles.navListLabel, { color: colors.foreground }]}>{label}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          {count > 0 && <Text style={[styles.navListCount, { color: colors.mutedForeground }]}>{count}</Text>}
          <ChevronRight size={18} color={colors.border} />
        </View>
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
      <ScrollView 
        contentContainerStyle={{ paddingBottom: 100, alignItems: 'center' }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: isDesktop ? 1200 : undefined, padding: isDesktop ? 40 : 16 }}>
          
          <View style={[styles.header, { paddingTop: isDesktop ? 0 : topPad, alignItems: 'center', marginBottom: 48 }]}>
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: isDesktop ? 32 : 28, textAlign: 'center', lineHeight: 44, letterSpacing: -0.5 }}>
              {timeGreeting}, {firstName}.{' '}
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium' }}>
                {getPromptText()}
              </Text>
            </Text>
          </View>

          <View style={{ width: '100%', gap: 32, flexDirection: isDesktop ? 'row' : 'column', alignItems: 'flex-start' }}>
            
            {/* LEFT COLUMN - MAIN CONTENT */}
            <View style={{ flex: isDesktop ? 1 : undefined, width: '100%', gap: 32 }}>
              <View style={[
                styles.searchContainer, 
                { 
                  backgroundColor: colors.card, 
                  borderColor: isSearchFocused ? colors.primary : colors.border,
                  borderWidth: isSearchFocused ? 2 : 1,
                  paddingHorizontal: isSearchFocused ? 11 : 12
                }
              ]}>
                <Search size={20} color={isSearchFocused ? colors.primary : colors.mutedForeground} strokeWidth={2} />
                <TextInput 
                  placeholder="Search tasks..."
                  placeholderTextColor={colors.mutedForeground}
                  style={[styles.searchInput, { color: colors.foreground, outlineStyle: 'none' } as any]}
                  value={search}
                  onChangeText={setSearch}
                  onFocus={() => setIsSearchFocused(true)}
                  onBlur={() => setIsSearchFocused(false)}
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
                  {overdueTasks.length > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <Text style={[styles.sectionTitle, { color: colors.destructive, marginBottom: 0 }]}>Overdue</Text>
                        <Pressable onPress={() => router.push('/(tabs)/tasks/list?filter=overdue')}>
                          <Text style={{ color: colors.primary, fontFamily: 'Inter_500Medium' }}>See all</Text>
                        </Pressable>
                      </View>
                      <View style={{ gap: 0 }}>
                        {overdueTasks.slice(0, 3).map(task => {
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
                              onPress={() => router.push(`/task/${task.id}`)}
                              onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                            />
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <View>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                      <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>Today</Text>
                      <Pressable onPress={() => router.push('/(tabs)/tasks/list?filter=today')}>
                        <Text style={{ color: colors.primary, fontFamily: 'Inter_500Medium' }}>See all</Text>
                      </Pressable>
                    </View>
                    
                    {todaysTasks.length === 0 ? (
                      <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border }]}>
                        <CheckCircle size={32} color={colors.mutedForeground} strokeWidth={1.5} />
                        <Text style={{ color: colors.mutedForeground, marginTop: 12, fontFamily: 'Inter_400Regular' }}>No tasks scheduled for today.</Text>
                      </View>
                    ) : (
                      <View style={{ gap: 0 }}>
                        {todaysTasks.slice(0, 5).map(task => {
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
                              onPress={() => router.push(`/task/${task.id}`)}
                              onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                            />
                          );
                        })}
                      </View>
                    )}
                  </View>

                  {tomorrowTasks.length > 0 && (
                    <View>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>Tomorrow</Text>
                        <Pressable onPress={() => router.push('/(tabs)/tasks/list?filter=tomorrow')}>
                          <Text style={{ color: colors.primary, fontFamily: 'Inter_500Medium' }}>See all</Text>
                        </Pressable>
                      </View>
                      <View style={{ gap: 0 }}>
                        {tomorrowTasks.slice(0, 3).map(task => {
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
                              onPress={() => router.push(`/task/${task.id}`)}
                              onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: task.id, autoStart: '1' } })}
                            />
                          );
                        })}
                      </View>
                    </View>
                  )}

                  <View>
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
                  </View>
                </>
              )}
            </View>

            {/* RIGHT COLUMN - NAVIGATION */}
            <View style={{ width: isDesktop ? 340 : '100%', gap: 24 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: -12 }}>
                <Text style={{ fontSize: 16, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5 }}>Overview</Text>
                <Pressable onPress={() => router.push('/stats')} hitSlop={10} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                  <BarChart2 size={16} color={colors.primary} strokeWidth={2.5} />
                  <Text style={{ fontFamily: 'Inter_600SemiBold', color: colors.primary, fontSize: 14 }}>Stats</Text>
                </Pressable>
              </View>

              <TaskListHeader 
                estimatedMinutes={estimatedMinutes}
                incompleteCount={incompleteCount}
                timeSpentMinutes={timeSpentMinutes}
                completedCount={completedCount}
              />
              
              {!search.trim() && (
                <View style={styles.navMenu}>
                  <NavListItem IconComponent={FolderOpen} label="Projects" color={colors.businessColor} route="/(tabs)/tasks/plan" />
                  <NavListItem IconComponent={Sun} label="Today" filter="today" color={colors.craftColor} />
                  <NavListItem IconComponent={Calendar} label="Tomorrow" filter="tomorrow" color={colors.businessColor} />
                  <NavListItem IconComponent={CalendarClock} label="Planned" filter="planned" color={colors.primary} />
                  <NavListItem IconComponent={AlertCircle} label="Overdue" filter="overdue" color={colors.destructive} />
                  <NavListItem IconComponent={CheckCircle} label="Completed" filter="completed" color={colors.mutedForeground} />
                </View>
              )}
            </View>

          </View>
        </View>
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
    marginBottom: 32,
    paddingHorizontal: 0,
  },
  headerTitle: { fontSize: 24 },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    gap: 8,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  navMenu: {
    gap: 8,
  },
  navListCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  navListIcon: {
    width: 32,
    height: 32,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  navListLabel: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  navListCount: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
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
  emptyState: {
    padding: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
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
    maxWidth: 420,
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
