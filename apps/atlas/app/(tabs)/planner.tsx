import React, { useState } from 'react';
import { View, Text, StyleSheet, Platform, ScrollView, Pressable } from 'react-native';
import { router } from 'expo-router';
import { Plus } from 'lucide-react-native';
import { useAtlas } from '@/context/AtlasContext';
import { useColors } from '@/hooks/useColors';
import { TimelineView } from '@/components/TimelineView';
import { TaskCard } from '@/components/tasks/TaskCard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export default function PlannerScreen() {
  const { tasks, tags, updateTask } = useAtlas();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [timelineWidth, setTimelineWidth] = useState(600);
  const [timelineView, setTimelineView] = useState<'intent' | 'reality'>('intent');
  
  // Inbox tasks are tasks that are not 'done' and not scheduled for any specific time.
  const inboxTasks = tasks.filter(t => t.status !== 'done' && !t.scheduledFor);

  const handleDropTask = async (taskId: string, dateStr: string) => {
    await updateTask(taskId, { scheduledFor: dateStr, reminderTime: dateStr });
  };

  const handlePressTask = (taskId: string) => {
    router.push({ pathname: '/new-task', params: { editTaskId: taskId } });
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: Platform.OS === 'web' ? 0 : insets.top }]}>
      {Platform.OS === 'web' ? (
        <View style={styles.splitContainer}>
          {/* Left Panel: Inbox */}
          <View style={[styles.inboxPanel, { borderColor: colors.border, backgroundColor: colors.background }]}>
            <View style={[styles.inboxHeader, { borderBottomColor: colors.border }]}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                <Text style={[styles.inboxTitle, { color: colors.foreground }]}>Inbox ({inboxTasks.length})</Text>
                
                <View style={[styles.segmentContainer, { backgroundColor: colors.border + '40' }]}>
                  <Pressable 
                    style={[styles.segmentBtn, timelineView === 'intent' && styles.segmentBtnActive]} 
                    onPress={() => setTimelineView('intent')}
                  >
                    <Text style={[styles.segmentText, { color: timelineView === 'intent' ? colors.foreground : colors.mutedForeground }]}>Intent</Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.segmentBtn, timelineView === 'reality' && styles.segmentBtnActive]} 
                    onPress={() => setTimelineView('reality')}
                  >
                    <Text style={[styles.segmentText, { color: timelineView === 'reality' ? colors.foreground : colors.mutedForeground }]}>Reality</Text>
                  </Pressable>
                </View>
              </View>
              
              <Pressable 
                onPress={() => router.push('/new-task')}
                style={({ pressed }) => [
                  { 
                    flexDirection: 'row', 
                    alignItems: 'center', 
                    gap: 8,
                    backgroundColor: colors.primary + '15', 
                    paddingHorizontal: 16, 
                    paddingVertical: 12,
                    borderRadius: 12,
                    borderWidth: 1,
                    borderColor: colors.primary + '30',
                    transform: [{ scale: pressed ? 0.98 : 1 }]
                  }
                ]}
              >
                <Plus size={18} color={colors.primary} strokeWidth={2.5} />
                <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
                  Add Task...
                </Text>
              </Pressable>
            </View>
            <ScrollView contentContainerStyle={styles.inboxList} showsVerticalScrollIndicator={false}>
              {inboxTasks.length === 0 && (
                <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 20, fontSize: 13 }}>
                  No unscheduled tasks. You're all caught up!
                </Text>
              )}
              {inboxTasks.map(task => {
                const taskTags = tags.filter(tag => task.tagIds?.includes(tag.id));
                const card = (
                  <TaskCard 
                    task={task} 
                    tags={taskTags} 
                    onPress={() => {}} 
                    onComplete={() => {}}
                    onFocus={() => {}}
                  />
                );
                
                if (Platform.OS === 'web') {
                  return (
                    <div 
                      key={task.id}
                      draggable={true}
                      onDragStart={(e: any) => {
                        e.dataTransfer.setData('taskId', task.id);
                      }}
                      style={{ cursor: 'grab', marginBottom: 12, display: 'block' }}
                    >
                      {card}
                    </div>
                  );
                }
                
                return (
                  <View key={task.id} style={{ marginBottom: 12 }}>
                    {card}
                  </View>
                );
              })}
            </ScrollView>
          </View>
          
          {/* Right Panel: Timeline */}
          <View style={styles.timelinePanel} onLayout={(e) => setTimelineWidth(e.nativeEvent.layout.width)}>
            <TimelineView sidebarWidth={timelineWidth} onDropTask={handleDropTask} onPressTask={handlePressTask} timelineView={timelineView} />
          </View>
        </View>
      ) : (
        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
          <Text style={{ color: colors.foreground, fontSize: 16 }}>
            Planner is optimized for web.
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  splitContainer: {
    flex: 1,
    flexDirection: 'row',
  },
  inboxPanel: {
    width: 320,
    borderRightWidth: 1,
    display: 'flex',
    flexDirection: 'column',
    height: '100%',
  },
  inboxHeader: {
    padding: 16,
    borderBottomWidth: 1,
  },
  inboxTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
  },
  segmentContainer: {
    flexDirection: 'row',
    borderRadius: 10,
    padding: 4,
  },
  segmentBtn: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 6,
  },
  segmentBtnActive: {
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  segmentText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  inboxList: {
    padding: 16,
  },
  timelinePanel: {
    flex: 1,
    padding: 16,
    height: '100%',
  },
});
