import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { Calendar } from 'lucide-react-native';
import { format, isToday, parseISO } from 'date-fns';

export function TimelineView() {
  const colors = useColors();
  const { tasks, focusSessions, calendarEvents } = useAtlas();
  
  const [now, setNow] = useState(new Date());
  const [timelineView, setTimelineView] = useState<'intent' | 'reality'>('intent');
  
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const hours = Array.from({ length: 25 }, (_, i) => i); // 0 to 24 (12 AM to 12 AM)
  const hourHeight = 60; // 1 pixel per minute

  const nowTop = (now.getHours() * 60) + now.getMinutes();

  // Reality: Actual Pomodoros completed or running today
  const todaysSessions = (focusSessions || []).filter(s => 
    s.startedAt && isToday(parseISO(s.startedAt))
  );

  // Intent: Scheduled tasks for today
  const scheduledTasks = tasks.filter(t => 
    t.scheduledFor && 
    isToday(parseISO(t.scheduledFor))
  );

  // Combine and calculate overlaps for calendar blocks
  type CalendarBlock = {
    id: string;
    type: 'ghost' | 'reality' | 'calendar';
    task?: any;
    session?: any;
    event?: any;
    startMins: number;
    duration: number;
    column: number;
    totalColumns: number;
  };

  const baseBlocks: CalendarBlock[] = timelineView === 'intent' 
    ? scheduledTasks.map(t => {
        const timeToParse = t.reminderTime || t.scheduledFor!;
        const date = parseISO(timeToParse);
        const startMins = (date.getHours() * 60) + date.getMinutes();
        return { id: `intent-${t.id}`, type: 'ghost' as const, task: t, startMins, duration: t.estimateMin || 30, column: 0, totalColumns: 1 };
      })
    : todaysSessions.map(s => {
        const date = parseISO(s.startedAt);
        const startMins = (date.getHours() * 60) + date.getMinutes();
        let duration = s.actualMin || s.plannedMin || 25;
        if (s.endedAt) {
          duration = Math.max(1, (parseISO(s.endedAt).getTime() - date.getTime()) / 60000);
        } else {
          const maxDuration = s.plannedMin || 60;
          const elapsed = Math.max(1, (now.getTime() - date.getTime()) / 60000);
          duration = Math.min(elapsed, maxDuration);
        }
        return { id: `reality-${s.id}`, type: 'reality' as const, session: s, startMins, duration, column: 0, totalColumns: 1 };
      });

  const calBlocks = (calendarEvents || [])
    .filter(e => e.start?.dateTime) // Filter out all-day events which break the timeline layout
    .map(e => {
      let date = parseISO(e.start.dateTime);
      let duration = 60;
      
      if (e.end?.dateTime) {
        const endDate = parseISO(e.end.dateTime);
        duration = Math.max(1, (endDate.getTime() - date.getTime()) / 60000);
      }
      
      const startMins = (date.getHours() * 60) + date.getMinutes();
      return { id: `cal-${e.id}`, type: 'calendar' as const, event: e, startMins, duration, column: 0, totalColumns: 1 };
    });

  const allBlocks: CalendarBlock[] = [...baseBlocks, ...calBlocks].sort((a, b) => a.startMins - b.startMins);

  // Group overlapping blocks
  const groups: typeof allBlocks[] = [];
  let currentGroup: typeof allBlocks = [];
  let groupEnd = -1;

  allBlocks.forEach(block => {
    if (block.startMins >= groupEnd) {
      if (currentGroup.length > 0) groups.push(currentGroup);
      currentGroup = [block];
      groupEnd = block.startMins + block.duration;
    } else {
      currentGroup.push(block);
      groupEnd = Math.max(groupEnd, block.startMins + block.duration);
    }
  });
  if (currentGroup.length > 0) groups.push(currentGroup);

  // Assign columns
  groups.forEach(group => {
    const columns: typeof group[] = [];
    group.forEach(block => {
      let placed = false;
      for (let i = 0; i < columns.length; i++) {
        const col = columns[i];
        const lastInCol = col[col.length - 1];
        if (lastInCol.startMins + lastInCol.duration <= block.startMins) {
          col.push(block);
          block.column = i;
          placed = true;
          break;
        }
      }
      if (!placed) {
        block.column = columns.length;
        columns.push([block]);
      }
    });
    group.forEach(block => {
      block.totalColumns = columns.length;
    });
  });

  return (
    <View style={styles.calendarContainer}>
      <View style={styles.sectionHeader}>
        <Calendar size={16} color={colors.primary} />
        <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Today's Timeline</Text>
      </View>
      
      <View style={[styles.segmentContainer, { borderColor: colors.border }]}>
        <Pressable 
          style={[styles.segmentBtn, timelineView === 'intent' && { backgroundColor: colors.primary }]} 
          onPress={() => setTimelineView('intent')}
        >
          <Text style={[styles.segmentText, { color: timelineView === 'intent' ? colors.primaryForeground : colors.mutedForeground }]}>Intent</Text>
        </Pressable>
        
        <View style={[styles.segmentDivider, { backgroundColor: colors.border }]} />
        
        <Pressable 
          style={[styles.segmentBtn, timelineView === 'reality' && { backgroundColor: colors.primary }]} 
          onPress={() => setTimelineView('reality')}
        >
          <Text style={[styles.segmentText, { color: timelineView === 'reality' ? colors.primaryForeground : colors.mutedForeground }]}>Reality</Text>
        </Pressable>
      </View>
      
      <ScrollView showsVerticalScrollIndicator={false} style={styles.calendarBody}>
        {/* The 24-hour grid */}
        <View style={[styles.calendarGrid, { height: 24 * hourHeight }]}>
          {hours.map(hour => (
            <View key={hour} style={[styles.hourRow, { height: hourHeight, borderColor: colors.border }]}>
              <Text style={[styles.hourLabel, { color: colors.mutedForeground }]}>
                {hour === 0 || hour === 24 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
              </Text>
              <View style={[styles.hourLine, { backgroundColor: colors.border }]} />
            </View>
          ))}

          {/* Task Blocks Container */}
          <View style={{ position: 'absolute', top: 0, bottom: 0, left: 55, right: 10 }}>
            {allBlocks.map(block => {
              const isGhost = block.type === 'ghost';
              const isCalendar = block.type === 'calendar';
              
              let title = 'Focus Session';
              let dateObj = now;
              let timeLabel = '';

              if (isCalendar) {
                title = block.event.summary || 'Busy';
                dateObj = parseISO(block.event.start?.dateTime || block.event.start?.date);
                timeLabel = `${format(dateObj, 'h:mm a')} (${Math.round(block.duration)}m)`;
              } else if (isGhost) {
                title = block.task.title;
                dateObj = parseISO(block.task.reminderTime || block.task.scheduledFor);
                timeLabel = `${format(dateObj, 'h:mm a')} (Plan)`;
              } else {
                title = tasks.find(t => t.id === block.session.taskId)?.title || 'Focus Session';
                dateObj = parseISO(block.session.startedAt);
                timeLabel = `${format(dateObj, 'h:mm a')} ${block.session.endedAt ? `(${Math.round(block.duration)}m)` : '(Live)'}`;
              }
              
              // The container is 205px wide (320 sidebar - 40 padding - 10 grid margin - 55 left offset - 10 right offset = 205)
              const containerWidth = 205;
              
              const bgColor = isCalendar ? '#3b82f630' : (isGhost ? colors.primary + '30' : colors.primary);
              const bColor = isCalendar ? '#3b82f680' : (isGhost ? colors.primary + '50' : 'transparent');
              const bLeftColor = isCalendar ? '#3b82f6' : (isGhost ? colors.primary : 'transparent');
              const textColor = isCalendar ? (colors.foreground) : (isGhost ? colors.foreground : colors.primaryForeground);
              const timeColor = isCalendar ? (colors.mutedForeground) : (isGhost ? colors.mutedForeground : colors.primaryForeground);
              
              const isTiny = block.duration <= 25;

              return (
                <View 
                  key={block.id} 
                  style={[
                    styles.taskBlock, 
                    { 
                      top: block.startMins, 
                      height: Math.max(block.duration, 18), // Enforce minimum 18px height for readability
                      left: (block.column / block.totalColumns) * containerWidth,
                      width: (1 / block.totalColumns) * containerWidth,
                      backgroundColor: bgColor,
                      borderColor: bColor,
                      borderWidth: (isGhost || isCalendar) ? 1 : 0,
                      borderStyle: 'solid',
                      borderLeftWidth: (isGhost || isCalendar) ? 3 : 0,
                      borderLeftColor: bLeftColor,
                      zIndex: isCalendar ? 3 : (isGhost ? 5 : 10),
                      paddingVertical: isTiny ? 0 : 4,
                      justifyContent: isTiny ? 'center' : 'flex-start'
                    }
                  ]}
                >
                  <Text style={[styles.taskBlockTitle, { color: textColor, fontSize: isTiny ? 10 : 12 }]} numberOfLines={1}>
                    {title} {isTiny ? `(${Math.round(block.duration)}m)` : ''}
                  </Text>
                  {!isTiny && (
                    <Text style={[styles.taskBlockTime, { color: timeColor, opacity: (isGhost || isCalendar) ? 1 : 0.8 }]} numberOfLines={1}>
                      {timeLabel}
                    </Text>
                  )}
                </View>
              );
            })}

            {/* Current Time Indicator Line */}
            <View 
              style={[
                styles.currentTimeLine, 
                { 
                  top: nowTop, 
                  backgroundColor: 'red'
                }
              ]} 
            />
          </View>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  calendarContainer: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
    letterSpacing: -0.2,
  },
  segmentContainer: {
    flexDirection: 'row',
    marginTop: 12,
    borderWidth: 1,
    borderRadius: 6,
    overflow: 'hidden',
  },
  segmentBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  segmentDivider: {
    width: 1,
  },
  calendarBody: {
    marginTop: 16,
    flex: 1,
  },
  calendarGrid: {
    position: 'relative',
    marginLeft: 10,
  },
  hourRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  hourLabel: {
    width: 45,
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    marginTop: -7,
  },
  hourLine: {
    flex: 1,
    height: 1,
    opacity: 0.3,
  },
  taskBlock: {
    position: 'absolute',
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 4,
    overflow: 'hidden',
    zIndex: 10,
  },
  taskBlockTitle: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  taskBlockTime: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    marginTop: 2,
  },
  currentTimeLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 2,
    zIndex: 20,
    shadowColor: 'red',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.8,
    shadowRadius: 4,
  },
});
