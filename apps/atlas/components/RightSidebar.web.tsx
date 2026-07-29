import React, { useRef } from 'react';
import { View, Text, Pressable, StyleSheet, ScrollView, Platform, PanResponder } from 'react-native';
import { ChevronRight, Clock, CheckCircle2, Calendar, Play, Pause, Square, Maximize2 } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { isToday, format } from 'date-fns';
import { router } from 'expo-router';

export function RightSidebar({
  isCollapsed,
  onToggle,
  width = 380,
  onWidthChange,
  onResizeStart,
  onResizeEnd
}: {
  isCollapsed?: boolean;
  onToggle?: () => void;
  width?: number;
  onWidthChange?: (newWidth: number) => void;
  onResizeStart?: () => void;
  onResizeEnd?: () => void;
}) {
  const colors = useColors();
  const { tasks, globalTimer, stopGlobalTimer, pauseGlobalTimer, resumeGlobalTimer } = useAtlas();

  const [displaySeconds, setDisplaySeconds] = React.useState(globalTimer.remainingSeconds);

  React.useEffect(() => {
    if (globalTimer.state === 'running' && globalTimer.lastStartedAt) {
      const interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - new Date(globalTimer.lastStartedAt!).getTime()) / 1000);
        setDisplaySeconds(Math.max(0, globalTimer.remainingSeconds - elapsed));
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setDisplaySeconds(globalTimer.remainingSeconds);
    }
  }, [globalTimer]);

  const activeTask = tasks.find(t => t.id === globalTimer.activeTaskId);

  // Activity Feed (recently completed tasks today)
  const activityFeed = [...tasks]
    .filter(t => t.status === 'done' && t.completedAt && isToday(new Date(t.completedAt)))
    .sort((a, b) => new Date(b.completedAt!).getTime() - new Date(a.completedAt!).getTime());

  // Format timer string if active
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const initialWidth = useRef(width);

  const panResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onPanResponderGrant: () => {
        initialWidth.current = width;
        if (Platform.OS === 'web') {
          document.body.style.userSelect = 'none';
        }
        if (onResizeStart) onResizeStart();
      },
      onPanResponderMove: (evt, gestureState) => {
        // Dragging left (negative dx) increases width since sidebar is on the right
        const newWidth = initialWidth.current - gestureState.dx;
        // Clamp width between 340 and 800
        const clampedWidth = Math.min(Math.max(newWidth, 340), 800);
        
        // Update React state directly, layout CSS transitions are disabled
        if (onWidthChange) {
          onWidthChange(clampedWidth);
        }
      },
      onPanResponderRelease: (evt, gestureState) => {
        if (Platform.OS === 'web') {
          document.body.style.userSelect = 'auto';
        }
        if (onResizeEnd) onResizeEnd();
      },
      onPanResponderTerminate: () => {
        if (Platform.OS === 'web') {
          document.body.style.userSelect = 'auto';
        }
        if (onResizeEnd) onResizeEnd();
      }
    })
  ).current;

  return (
    <View 
      style={[
        styles.container, 
        { 
          backgroundColor: Platform.OS === 'web' ? colors.background + 'B3' : colors.background,
          borderColor: colors.foreground + '15', // Darker adaptive border
          width: width,
          transform: [{ translateX: isCollapsed ? width + 50 : 0 }],
          ...(Platform.OS === 'web' ? { 
            transition: 'transform 0.4s cubic-bezier(0.16, 1, 0.3, 1)',
            backdropFilter: 'blur(24px)',
            WebkitBackdropFilter: 'blur(24px)',
          } : {}) as any,
        }
      ]}
    >
      {/* Draggable resize handle */}
      {!isCollapsed && Platform.OS === 'web' && (
        <View 
          {...panResponder.panHandlers}
          style={{
            position: 'absolute',
            left: -4,
            top: 0,
            bottom: 0,
            width: 8,
            cursor: 'ew-resize',
            zIndex: 100,
          }}
        />
      )}
      
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <Pressable onPress={onToggle} style={({ pressed }) => [
            styles.collapseBtn, 
            { backgroundColor: pressed ? colors.border : colors.secondary }
          ]}>
            <ChevronRight size={18} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.title, { color: colors.foreground }]}>Focus & Activity</Text>
        </View>
        <View style={[styles.divider, { backgroundColor: colors.border }]} />
      </View>
      
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        
        {/* ACTIVE POMODORO WIDGET */}
        <View style={[styles.section, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
          {globalTimer.state === 'idle' ? (
            <View style={{ alignItems: 'center', paddingVertical: 12 }}>
              <Clock size={32} color={colors.border} style={{ marginBottom: 12 }} />
              <Text style={{ fontFamily: 'Inter_500Medium', color: colors.mutedForeground, fontSize: 14 }}>No active session</Text>
              <Text style={{ fontFamily: 'Inter_400Regular', color: colors.mutedForeground, fontSize: 12, marginTop: 4, textAlign: 'center' }}>Pick a task and start focusing.</Text>
            </View>
          ) : (
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
                <View style={{ flex: 1, paddingRight: 12 }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: globalTimer.state === 'running' ? colors.primary : colors.destructive }} />
                    <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 11, color: colors.primary, letterSpacing: 0.5, textTransform: 'uppercase' }}>
                      {globalTimer.mode === 'focus' ? 'Focusing' : 'Break'}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: 'Inter_600SemiBold', fontSize: 14, color: colors.foreground }} numberOfLines={1}>
                    {activeTask?.title || 'Unknown Task'}
                  </Text>
                </View>
                <Pressable onPress={() => {
                  if (globalTimer.activeTaskId) {
                    router.push({ pathname: '/focus/[id]', params: { id: globalTimer.activeTaskId } });
                  }
                }} style={({ pressed }) => [{ padding: 6, borderRadius: 6, backgroundColor: colors.background }, pressed && { opacity: 0.7 }]}>
                  <Maximize2 size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <View style={{ alignItems: 'center', marginBottom: 20 }}>
                <Text style={{ fontFamily: 'Inter_700Bold', fontSize: 48, color: colors.foreground, fontVariant: ['tabular-nums'], letterSpacing: -1 }}>
                  {formatTime(displaySeconds)}
                </Text>
              </View>

              <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 16 }}>
                <Pressable
                  onPress={() => {
                    if (globalTimer.state !== 'idle') {
                      const elapsedSeconds = globalTimer.plannedSeconds - displaySeconds;
                      const actualMin = Math.round(elapsedSeconds / 60);
                      stopGlobalTimer(actualMin);
                    }
                  }}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center' }}
                >
                  <Square size={16} color={colors.foreground} />
                </Pressable>
                <Pressable
                  onPress={() => {
                    if (globalTimer.state === 'running') {
                      pauseGlobalTimer();
                    } else if (globalTimer.state === 'paused') {
                      resumeGlobalTimer();
                    }
                  }}
                  style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.primary, alignItems: 'center', justifyContent: 'center' }}
                >
                  {globalTimer.state === 'running' ? (
                    <Pause size={20} color={colors.primaryForeground} strokeWidth={3} />
                  ) : (
                    <Play size={20} color={colors.primaryForeground} strokeWidth={3} style={{ marginLeft: 2 }} />
                  )}
                </Pressable>
              </View>
            </View>
          )}
        </View>

        {/* ACTIVITY FEED */}
        <View style={styles.feedContainer}>
          <Text style={[styles.feedTitle, { color: colors.mutedForeground }]}>Action Stream</Text>
          
          {activityFeed.length === 0 ? (
            <Text style={[styles.emptyFeed, { color: colors.mutedForeground }]}>No activity yet today. Get to work!</Text>
          ) : (
            <View style={styles.timeline}>
              {activityFeed.map((task, index) => (
                <View key={task.id} style={styles.timelineItem}>
                  {/* Timeline line */}
                  {index !== activityFeed.length - 1 && (
                    <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
                  )}
                  {/* Timeline dot */}
                  <View style={[styles.timelineDot, { backgroundColor: colors.background, borderColor: colors.primary }]}>
                    <CheckCircle2 size={10} color={colors.primary} />
                  </View>
                  {/* Timeline content */}
                  <View style={styles.timelineContent}>
                    <Text style={[styles.feedTime, { color: colors.mutedForeground }]}>
                      {format(new Date(task.completedAt!), 'h:mm a')}
                    </Text>
                    <Text style={[styles.feedTask, { color: colors.foreground }]} numberOfLines={2}>
                      Completed "{task.title}"
                    </Text>
                  </View>
                </View>
              ))}
            </View>
          )}
        </View>

        {/* CALENDAR TIMELINE REMOVED (Moved to dedicated section) */}

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 16,
    right: 16,
    bottom: 16,
    borderWidth: 1,
    borderRadius: 24,
    paddingTop: 32,
    zIndex: 50,
    overflow: 'hidden',
  },
  header: {
    marginBottom: 20,
    paddingHorizontal: 20,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
    gap: 12,
  },
  collapseBtn: {
    padding: 8,
    borderRadius: 8,
    marginRight: 4,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.2,
  },
  divider: {
    height: 1,
    width: '100%',
    opacity: 0.5,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingBottom: 40,
    gap: 24,
  },
  section: {
    borderRadius: 16,
    padding: 16,
    gap: 12,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 4,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  statRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  statLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  statValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  progressBarBg: {
    height: 6,
    borderRadius: 3,
    width: '100%',
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 3,
  },
  timerBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 10,
    borderRadius: 8,
    marginTop: 4,
  },
  timerText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  feedContainer: {
    marginTop: 8,
  },
  feedTitle: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
    marginBottom: 16,
  },
  emptyFeed: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    fontStyle: 'italic',
  },
  timeline: {
    paddingLeft: 6,
  },
  timelineItem: {
    flexDirection: 'row',
    marginBottom: 20,
    position: 'relative',
  },
  timelineLine: {
    position: 'absolute',
    left: 7,
    top: 20,
    bottom: -20,
    width: 2,
  },
  timelineDot: {
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
    marginTop: 2,
    zIndex: 1,
  },
  timelineContent: {
    flex: 1,
    gap: 2,
  },
  feedTime: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
  },
  feedTask: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  calendarContainer: {
    marginTop: 16,
    paddingBottom: 20,
  },
  currentTimeLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#ef4444',
  },
});
