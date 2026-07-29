import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Animated, PanResponder, Platform } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { Calendar, ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react-native';
import { format, isToday, isSameDay, parseISO, setHours, setMinutes, subDays, addDays } from 'date-fns';

export function TimelineView({ sidebarWidth = 320, onDropTask, onPressTask, timelineView = 'intent' }: { sidebarWidth?: number; onDropTask?: (taskId: string, dateStr: string) => void; onPressTask?: (taskId: string) => void; timelineView?: 'intent' | 'reality' }) {
  const colors = useColors();
  const { tasks, focusSessions, calendarEvents, updateTask } = useAtlas();
  
  const [now, setNow] = useState(new Date());
  const [currentDate, setCurrentDate] = useState(new Date());
  
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const hours = Array.from({ length: 25 }, (_, i) => i); // 0 to 24 (12 AM to 12 AM)
  const hourHeight = 60; // 1 pixel per minute

  const nowTop = (now.getHours() * 60) + now.getMinutes();

  // Reality: Actual Pomodoros completed or running today
  const todaysSessions = (focusSessions || []).filter(s => 
    s.startedAt && isSameDay(parseISO(s.startedAt), currentDate)
  );

  // Intent: Scheduled tasks for today
  const scheduledTasks = tasks.filter(t => 
    t.scheduledFor && 
    isSameDay(parseISO(t.scheduledFor), currentDate)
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
    .filter(e => e.start?.dateTime && isSameDay(parseISO(e.start.dateTime), currentDate)) // Filter out all-day events and keep only selected day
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
      <View style={[styles.sectionHeader, { justifyContent: 'space-between', marginBottom: 16 }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Calendar size={18} color={colors.foreground} />
          <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>
            {format(currentDate, 'do')} <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>{format(currentDate, 'eee MMM, yyyy')}</Text>
          </Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginLeft: 8 }}>
            <Pressable onPress={() => setCurrentDate(subDays(currentDate, 1))} style={{ padding: 4 }}>
              <ChevronLeft size={18} color={colors.mutedForeground} />
            </Pressable>
            <Pressable onPress={() => setCurrentDate(addDays(currentDate, 1))} style={{ padding: 4 }}>
              <ChevronRight size={18} color={colors.mutedForeground} />
            </Pressable>
          </View>
        </View>
      </View>
      
      <ScrollView showsVerticalScrollIndicator={false} style={styles.calendarBody}>
        {/* The 24-hour grid */}
        {Platform.OS === 'web' && timelineView === 'intent' ? (
          <div 
            id="calendar-grid"
            style={{ position: 'relative', marginLeft: 10, height: 24 * hourHeight }}
            onDragOver={(e: any) => {
              e.preventDefault();
              e.dataTransfer.dropEffect = 'move';
            }}
            onDrop={(e: any) => {
              e.preventDefault();
              const taskId = e.dataTransfer.getData('taskId');
              if (taskId && onDropTask) {
                const rect = e.currentTarget.getBoundingClientRect();
                const y = e.clientY - rect.top;
                const mins = Math.max(0, Math.round(y));
                const droppedDate = setMinutes(setHours(currentDate, Math.floor(mins / 60)), mins % 60);
                onDropTask(taskId, droppedDate.toISOString());
              }
            }}
          >
            {renderGrid(hours, hourHeight, colors, allBlocks, now, tasks, sidebarWidth, updateTask, styles, timelineView, currentDate, nowTop, onDropTask, onPressTask)}
          </div>
        ) : (
          <View style={[styles.calendarGrid, { height: 24 * hourHeight }]}>
            {renderGrid(hours, hourHeight, colors, allBlocks, now, tasks, sidebarWidth, updateTask, styles, timelineView, currentDate, nowTop, onDropTask, onPressTask)}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function renderGrid(hours: any[], hourHeight: number, colors: any, allBlocks: any[], now: Date, tasks: any[], sidebarWidth: number, updateTask: any, styles: any, timelineView: string, currentDate: Date, nowTop: number, onDropTask: any, onPressTask?: any) {
  return (
    <>
      {hours.map(hour => (
            <View key={hour} style={[styles.hourRow, { height: hourHeight, borderColor: colors.border }]}>
              <Text style={[styles.hourLabel, { color: colors.mutedForeground + '90' }]}>
                {hour === 0 || hour === 24 ? '12 AM' : hour < 12 ? `${hour} AM` : hour === 12 ? '12 PM' : `${hour - 12} PM`}
              </Text>
              <View style={[styles.hourLine, { borderColor: colors.border }]} />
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
              
              // The container width dynamically adjusts to sidebarWidth
              // (sidebarWidth - 40 padding - 10 grid margin - 55 left offset - 10 right offset = sidebarWidth - 115)
              const containerWidth = sidebarWidth - 115;
              
              const bgColor = isCalendar ? '#3b82f615' : (isGhost ? colors.primary + '15' : colors.primary);
              const bColor = isCalendar ? '#3b82f640' : (isGhost ? colors.primary + '30' : 'transparent');
              const bLeftColor = isCalendar ? '#3b82f6' : (isGhost ? colors.primary : colors.primaryForeground);
              const textColor = isCalendar ? (colors.foreground) : (isGhost ? colors.foreground : colors.primaryForeground);
              const timeColor = isCalendar ? (colors.mutedForeground) : (isGhost ? colors.mutedForeground : colors.primaryForeground + '90');
              
              const isTiny = block.duration <= 25;

              return (
                <DraggableTaskBlock 
                  key={block.id}
                  block={block}
                  title={title}
                  timeLabel={timeLabel}
                  containerWidth={containerWidth}
                  bgColor={bgColor}
                  bColor={bColor}
                  bLeftColor={bLeftColor}
                  textColor={textColor}
                  timeColor={timeColor}
                  isTiny={isTiny}
                  isGhost={isGhost}
                  isCalendar={isCalendar}
                  styles={styles}
                  updateTask={updateTask}
                  onPressTask={onPressTask}
                  colors={colors}
                />
              );
            })}

            {/* Current Time Indicator Line */}
            {isToday(currentDate) && (
              <View 
                style={[
                  styles.currentTimeLine, 
                  { top: nowTop }
                ]} 
              >
                <View style={styles.pulseDot} />
              </View>
            )}
          </View>
    </>
  );
}

function DraggableTaskBlock({ 
  block, title, timeLabel, containerWidth, bgColor, bColor, bLeftColor, 
  textColor, timeColor, isTiny, isGhost, isCalendar, styles, updateTask, onPressTask, colors 
}: any) {
  // We only allow dragging for ghost blocks (planned tasks) on web
  const isDraggable = isGhost && Platform.OS === 'web';
  
  const panY = React.useRef(new Animated.Value(0)).current;
  const hasMoved = React.useRef(false);
  const [isDragging, setIsDragging] = useState(false);
  const [dragMins, setDragMins] = useState<number | null>(null);
  const [isResizing, setIsResizing] = useState(false);
  const [resizeDuration, setResizeDuration] = useState<number | null>(null);
  
  // Optimistic states to completely eliminate flickers caused by database latency
  const [optimisticStartMins, setOptimisticStartMins] = useState<number | null>(null);
  const [optimisticDuration, setOptimisticDuration] = useState<number | null>(null);

  // When external data confirms, clear optimistic states
  useEffect(() => {
    setOptimisticStartMins(null);
    panY.setValue(0);
  }, [block.startMins]);
  
  useEffect(() => {
    setOptimisticDuration(null);
  }, [block.duration]);

  const handleResizeStart = (e: any) => {
    e.stopPropagation();
    hasMoved.current = false;
    setIsResizing(true);
    
    const durationBase = optimisticDuration !== null ? optimisticDuration : block.duration;
    setResizeDuration(durationBase);
    
    const startY = e.clientY;
    const startDuration = durationBase;
    
    const onMouseMove = (moveEvent: any) => {
      hasMoved.current = true;
      const dy = moveEvent.clientY - startY;
      const newDuration = Math.max(15, Math.round((startDuration + dy) / 15) * 15);
      setResizeDuration(newDuration);
    };
    
    const onMouseUp = (upEvent: any) => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = 'auto';
      setIsResizing(false);
      
      const dy = upEvent.clientY - startY;
      const newDuration = Math.max(15, Math.round((startDuration + dy) / 15) * 15);
      
      setResizeDuration(null);
      setOptimisticDuration(newDuration);
      
      if (newDuration !== startDuration && block.task) {
        updateTask(block.task.id, { estimateMin: newDuration });
      }
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.body.style.userSelect = 'none';
  };

  const handleMoveStart = (e: any) => {
    if (Platform.OS !== 'web' || !isDraggable || isResizing) return;
    if (e.target?.dataset?.resizeHandle) return;
    
    e.stopPropagation();
    hasMoved.current = false;
    setIsDragging(true);
    
    const startMinsBase = optimisticStartMins !== null ? optimisticStartMins : block.startMins;
    setDragMins(startMinsBase);
    
    const grid = document.getElementById('calendar-grid');
    if (!grid) return;
    
    const blockRect = e.currentTarget.getBoundingClientRect();
    const offsetY = e.clientY - blockRect.top;
    
    const onMouseMove = (moveEvent: any) => {
      hasMoved.current = true;
      const gridRect = grid.getBoundingClientRect();
      const rawY = (moveEvent.clientY - gridRect.top) - offsetY;
      
      const boundedRawY = Math.max(0, Math.min(24 * 60 - block.duration, rawY));
      const snappedMins = Math.round(boundedRawY / 5) * 5;
      
      const floatDy = boundedRawY - startMinsBase;
      panY.setValue(floatDy);
      
      setDragMins(snappedMins);
    };
    
    const onMouseUp = (upEvent: any) => {
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mouseup', onMouseUp);
      document.body.style.userSelect = 'auto';
      setIsDragging(false);
      
      const gridRect = grid.getBoundingClientRect();
      const rawY = (upEvent.clientY - gridRect.top) - offsetY;
      const boundedRawY = Math.max(0, Math.min(24 * 60 - block.duration, rawY));
      const snappedMins = Math.round(boundedRawY / 5) * 5;
      
      setDragMins(null);
      setOptimisticStartMins(snappedMins);
      panY.setValue(0); // Immediately reset transform since we use optimistic top
      
      if (snappedMins !== startMinsBase && block.task) {
        const newHour = Math.floor(snappedMins / 60);
        const newMinute = snappedMins % 60;
        const dateObj = parseISO(block.task.reminderTime || block.task.scheduledFor);
        const updatedDate = setMinutes(setHours(dateObj, newHour), newMinute);
        updateTask(block.task.id, { reminderTime: updatedDate.toISOString() });
      }
    };
    
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mouseup', onMouseUp);
    document.body.style.userSelect = 'none';
  };
  
  // When the external block time updates, reset our animated offset
  useEffect(() => {
    panY.setValue(0);
  }, [block.startMins]);

  const animatedStyle = {
    transform: [{ translateY: panY }],
    zIndex: isDragging || isResizing ? 100 : (isCalendar ? 3 : (isGhost ? 5 : 10)),
    opacity: isDragging || isResizing ? 0.95 : 1,
    shadowColor: isDragging || isResizing ? colors.primary : 'transparent',
    shadowOpacity: isDragging || isResizing ? 0.6 : 0,
    shadowRadius: isDragging || isResizing ? 15 : 0,
    shadowOffset: isDragging || isResizing ? { width: 0, height: 8 } : { width: 0, height: 0 },
  };

  const effectiveStartMins = optimisticStartMins !== null ? optimisticStartMins : block.startMins;
  const effectiveDuration = optimisticDuration !== null ? optimisticDuration : block.duration;
  
  const currentHeight = isResizing && resizeDuration !== null ? Math.max(resizeDuration, 18) : Math.max(effectiveDuration, 18);

  // Dynamically update time label during drag
  let displayTimeLabel = timeLabel;
  if (isDragging && dragMins !== null && block.task) {
    const newHour = Math.floor(dragMins / 60);
    const newMinute = dragMins % 60;
    const dateObj = parseISO(block.task.reminderTime || block.task.scheduledFor);
    const tempDateObj = setMinutes(setHours(dateObj, newHour), newMinute);
    displayTimeLabel = `${format(tempDateObj, 'h:mm a')} (Plan)`;
  } else if (isResizing && resizeDuration !== null && block.task) {
    const dateObj = parseISO(block.task.reminderTime || block.task.scheduledFor);
    displayTimeLabel = `${format(dateObj, 'h:mm a')} (${resizeDuration}m)`;
  } else if ((optimisticStartMins !== null || optimisticDuration !== null) && block.task) {
    const oMins = optimisticStartMins !== null ? optimisticStartMins : block.startMins;
    const oDur = optimisticDuration !== null ? optimisticDuration : block.duration;
    const newHour = Math.floor(oMins / 60);
    const newMinute = oMins % 60;
    const dateObj = parseISO(block.task.reminderTime || block.task.scheduledFor);
    const tempDateObj = setMinutes(setHours(dateObj, newHour), newMinute);
    displayTimeLabel = `${format(tempDateObj, 'h:mm a')} (${oDur}m)`;
  }

  return (
    <>
      {/* Visual snap preview block during drag */}
      {isDragging && dragMins !== null && (
        <View style={[
          styles.taskBlock,
          {
            top: dragMins,
            height: currentHeight,
            left: (block.column / block.totalColumns) * containerWidth,
            width: (1 / block.totalColumns) * containerWidth,
            backgroundColor: bgColor,
            opacity: 0.25,
            borderColor: colors.primary,
            borderWidth: 1.5,
            borderStyle: 'dashed',
            zIndex: 2,
            paddingVertical: isTiny ? 0 : 4,
            justifyContent: isTiny ? 'center' : 'flex-start',
          }
        ]} />
      )}
      
      <Animated.View 
      onMouseDown={handleMoveStart}
      onDoubleClick={(e: any) => {
        e.stopPropagation();
        const taskId = block.task?.id || block.session?.taskId;
        if (taskId && onPressTask) {
           onPressTask(taskId);
        }
      }}
      style={[
        styles.taskBlock, 
        { 
          top: effectiveStartMins, 
          height: currentHeight, 
          left: (block.column / block.totalColumns) * containerWidth,
          width: (1 / block.totalColumns) * containerWidth - 4, // slight gap
          backgroundColor: bgColor,
          borderColor: bColor,
          borderWidth: 1,
          borderStyle: 'solid',
          borderLeftWidth: 4,
          borderLeftColor: bLeftColor,
          paddingVertical: isTiny ? 0 : 8,
          justifyContent: isTiny ? 'center' : 'flex-start',
          ...(Platform.OS === 'web' && isDraggable && !isResizing ? { cursor: isDragging ? 'grabbing' : 'grab' } : {}),
          ...(Platform.OS === 'web' && { backdropFilter: 'blur(8px)' }),
        },
        animatedStyle
      ]}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Text style={[styles.taskBlockTitle, { color: textColor, fontSize: isTiny ? 11 : 14, flex: 1, paddingRight: 8 }]} numberOfLines={1}>
          {title} {isTiny ? `(${Math.round(currentHeight)}m)` : ''}
        </Text>
        {(block.task || block.session) && Platform.OS === 'web' ? (
          <div onMouseDown={(e: any) => e.stopPropagation()} style={{ zIndex: 10 }}>
            <Pressable 
              onPress={(e: any) => {
                e.stopPropagation();
                const taskId = block.task?.id || block.session?.taskId;
                if (taskId && onPressTask) onPressTask(taskId);
              }}
              style={{ 
                padding: 2,
                opacity: 0.7,
                cursor: 'pointer'
              }}
            >
              <ArrowUpRight size={14} color={textColor} />
            </Pressable>
          </div>
        ) : (block.task || block.session) ? (
          <Pressable 
            onPress={(e: any) => {
              e.stopPropagation();
              const taskId = block.task?.id || block.session?.taskId;
              if (taskId && onPressTask) onPressTask(taskId);
            }}
            style={{ 
              padding: 2,
              opacity: 0.7,
            }}
          >
            <ArrowUpRight size={14} color={textColor} />
          </Pressable>
        ) : null}
      </View>
      {!isTiny && (
        <Text style={[styles.taskBlockTime, { color: timeColor, opacity: (isGhost || isCalendar) ? 1 : 0.8 }]} numberOfLines={1}>
          {displayTimeLabel}
        </Text>
      )}

      {isDraggable && (
        <div 
          onMouseDown={handleResizeStart}
          data-resize-handle="true"
          style={{
            position: 'absolute',
            bottom: -5,
            left: 0,
            right: 0,
            height: 15,
            cursor: 'ns-resize',
            zIndex: 20
          }}
        />
      )}
    </Animated.View>
    </>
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
    width: 60,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginTop: -8,
    letterSpacing: 0.5,
  },
  hourLine: {
    flex: 1,
    height: 1,
    borderBottomWidth: 1,
    borderStyle: 'dashed',
    opacity: 0.3,
  },
  taskBlock: {
    position: 'absolute',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 6,
    overflow: 'hidden',
    zIndex: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  taskBlockTitle: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  taskBlockTime: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
  },
  currentTimeLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1.5,
    backgroundColor: '#ef4444',
    zIndex: 20,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.6,
    shadowRadius: 4,
  },
  pulseDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#ef4444',
    position: 'absolute',
    left: -4,
    top: -3,
    shadowColor: '#ef4444',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 1,
    shadowRadius: 6,
    elevation: 4,
  },
});
