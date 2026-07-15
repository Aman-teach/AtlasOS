import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, TextInput, ActivityIndicator, Modal, TouchableWithoutFeedback, Alert, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { TimelineView } from '@/components/TimelineView';
import type { TaskPriority, RecurrenceRule } from '@/types/atlas';
import { Calendar, DateData } from 'react-native-calendars';
import { scheduleReminderNotification } from '@/utils/notifications';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

// Helper to get YYYY-MM-DD
function getLocalYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export default function NewTaskModal() {
  const { projectId, lifeAreaId, editTaskId } = useLocalSearchParams<{ projectId?: string, lifeAreaId?: string, editTaskId?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [estimate, setEstimate] = useState('25');
  const [sessionCount, setSessionCount] = useState(1);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedLifeAreaId, setSelectedLifeAreaId] = useState<string | undefined>(lifeAreaId);
  const [recurrence, setRecurrence] = useState<RecurrenceRule>('none');
  const [reminderTime, setReminderTime] = useState(''); // HH:MM 24hr format
  const [addLoading, setAddLoading] = useState(false);
  const [isDatePickerVisible, setDatePickerVisible] = useState(false);
  const [tempDate, setTempDate] = useState(''); // Used inside modal before hitting Done

  const [isTimePickerVisible, setTimePickerVisible] = useState(false);
  const [tempHour, setTempHour] = useState('12');
  const [tempMinute, setTempMinute] = useState('00');
  const [tempAmPm, setTempAmPm] = useState<'AM'|'PM'>('PM');

  const displayTime = React.useMemo(() => {
    if (!reminderTime) return 'Time...';
    const parts = reminderTime.split(':');
    if (parts.length !== 2) return reminderTime;
    const h = parseInt(parts[0], 10);
    const ampm = h >= 12 ? 'PM' : 'AM';
    const h12 = h % 12 || 12;
    return `${h12}:${parts[1]} ${ampm}`;
  }, [reminderTime]);

  const [isCreatingTag, setIsCreatingTag] = useState(false);
  const [newTagName, setNewTagName] = useState('');

  const { addTask, updateTask, tasks, tags, addTag, lifeAreas } = useAtlas();

  // Load existing task data if in edit mode
  React.useEffect(() => {
    if (editTaskId) {
      const existingTask = tasks.find(t => t.id === editTaskId);
      if (existingTask) {
        setTitle(existingTask.title);
        setNotes(existingTask.notes || '');
        setScheduledFor(existingTask.scheduledFor || '');
        setPriority(existingTask.priority || 'medium');
        if (existingTask.estimateMin && existingTask.defaultFocusMin) {
           setEstimate(String(existingTask.defaultFocusMin));
           setSessionCount(Math.ceil(existingTask.estimateMin / existingTask.defaultFocusMin));
        } else if (existingTask.estimateMin) {
           setEstimate('25');
           setSessionCount(Math.ceil(existingTask.estimateMin / 25));
        }
        setSelectedTagIds(existingTask.tagIds || []);
        setSelectedLifeAreaId(existingTask.lifeAreaId);
        setRecurrence(existingTask.recurrenceRule || 'none');
        
        if (existingTask.reminderTime) {
           const d = new Date(existingTask.reminderTime);
           if (!isNaN(d.getTime())) {
             setReminderTime(`${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`);
           }
        }
      }
    }
  }, [editTaskId]);

  const handleSave = async () => {
    if (!title.trim()) {
      Alert.alert('Title Required', 'Please enter a task title.');
      return;
    }
    setAddLoading(true);
    try {
      console.log('[Task Save] Starting save process...', { title, editTaskId });
      
      let finalReminderTime = undefined;
      let reminderNotifId = undefined;
      let finalScheduledFor = scheduledFor.trim() || undefined;

      if (scheduledFor && reminderTime) {
        const [hh, mm] = reminderTime.split(':');
        if (hh && mm && !isNaN(parseInt(hh)) && !isNaN(parseInt(mm))) {
          // Parse as local time 
          const parts = scheduledFor.split('-');
          const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
          d.setHours(parseInt(hh, 10), parseInt(mm, 10), 0, 0);
          finalReminderTime = d.toISOString();
          
          // Also set the main scheduledFor to this exact time so the timeline reads it correctly!
          finalScheduledFor = d.toISOString();

          // Schedule local notification
          const nid = await scheduleReminderNotification(`Reminder: ${title.trim()}`, 'It is time to focus on this task.', finalReminderTime);
          if (nid) reminderNotifId = nid;
        }
      }

      const taskData = {
        title: title.trim(),
        notes: notes.trim() || undefined,
        scheduledFor: finalScheduledFor,
        priority,
        leverageScore: priority === 'high' ? 80 : priority === 'medium' ? 50 : 20,
        estimateMin: estimate ? parseInt(estimate, 10) * sessionCount : undefined,
        defaultFocusMin: estimate ? parseInt(estimate, 10) : undefined,
        sessionCount: sessionCount > 1 ? sessionCount : undefined,
        sessionDurationMin: estimate ? parseInt(estimate, 10) : undefined,
        tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
        recurrenceRule: recurrence,
        reminderTime: finalReminderTime,
        reminderNotificationId: reminderNotifId,
        projectId,
        lifeAreaId: selectedLifeAreaId,
      };

      console.log('[Task Save] Task data prepared:', taskData);

      if (editTaskId) {
         console.log('[Task Save] Updating existing task:', editTaskId);
         await updateTask(editTaskId, taskData);
      } else {
         console.log('[Task Save] Creating new task');
         await addTask({ ...taskData, status: 'todo' });
      }

      console.log('[Task Save] Task saved successfully, navigating back');
      router.back();
    } catch (err) {
      console.error('[Task Save] Error saving task:', err);
      const errorMessage = err instanceof Error ? err.message : 'Unknown error occurred';
      Alert.alert('Save Failed', `Could not save task: ${errorMessage}`);
    } finally {
      setAddLoading(false);
    }
  };

  const toggleTag = (id: string) => {
    setSelectedTagIds(prev => 
      prev.includes(id) ? prev.filter(t => t !== id) : [...prev, id]
    );
  };

  const handleCreateTag = async () => {
    if (!newTagName.trim()) {
      setIsCreatingTag(false);
      return;
    }
    const TAG_COLORS = ['#3498DB', '#E74C3C', '#2ECC71', '#F1C40F', '#9B59B6', '#E67E22'];
    const randomColor = TAG_COLORS[Math.floor(Math.random() * TAG_COLORS.length)];
    const t = await addTag({ name: newTagName.trim(), color: randomColor });
    toggleTag(t.id);
    setNewTagName('');
    setIsCreatingTag(false);
  };

  const getQuickDate = (daysToAdd: number) => {
    const d = new Date();
    d.setDate(d.getDate() + daysToAdd);
    return getLocalYMD(d);
  };

  const todayStr = getQuickDate(0);
  const tomorrowStr = getQuickDate(1);
  const in7DaysStr = getQuickDate(7);

  const getDisplayDate = (dateStr: string) => {
    if (!dateStr) return 'No Date';
    if (dateStr === todayStr) return 'Today';
    if (dateStr === tomorrowStr) return 'Tomorrow';
    if (dateStr === 'someday') return 'Someday';
    
    // Parse as local to avoid UTC shift
    const parts = dateStr.split('-');
    if (parts.length === 3) {
      const d = new Date(parseInt(parts[0]), parseInt(parts[1]) - 1, parseInt(parts[2]));
      return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
    return dateStr;
  };

  const PRIORITY_BG: Record<string, string> = { high: '#C0392B18', medium: '#C8794118', low: '#6B9E6E18' };
  const PRIORITY_BORDER: Record<string, string> = { high: '#C0392B', medium: '#C87941', low: '#6B9E6E' };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, flexDirection: Platform.OS === 'web' ? 'row' : 'column' }]}>
      <View style={{ flex: 1, alignItems: 'center' }}>
        <View style={{ width: '100%', maxWidth: 768, flex: 1 }}>
          <View style={[styles.header, { backgroundColor: colors.background, paddingTop: Math.max(insets.top, 16), borderBottomColor: colors.border }]}>
        <Pressable 
          onPress={() => {
            router.back();
          }} 
          style={({ pressed }) => [
            styles.navBtn, 
            { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 }
          ]}
        >
          <Ionicons name="close" size={20} color={colors.foreground} />
        </Pressable>

        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          {editTaskId ? 'Edit Task' : 'New Task'}
        </Text>

        <Pressable 
          onPress={handleSave} 
          disabled={addLoading || !title.trim()} 
          style={({ pressed }) => [
            styles.navBtnSave, 
            { 
              backgroundColor: title.trim() ? colors.primary : colors.card, 
              borderColor: title.trim() ? colors.primary : colors.border,
              opacity: pressed || addLoading || !title.trim() ? 0.6 : 1 
            }
          ]}
        >
          {addLoading ? (
            <ActivityIndicator size="small" color={title.trim() ? '#fff' : colors.mutedForeground} />
          ) : (
            <Text style={{ 
              color: title.trim() ? '#fff' : colors.mutedForeground, 
              fontFamily: 'Inter_600SemiBold', 
              fontSize: 14 
            }}>
              {editTaskId ? 'Save' : 'Create'}
            </Text>
          )}
        </Pressable>
      </View>

      <ScrollView style={styles.body} contentContainerStyle={{ gap: 16, paddingBottom: 60 }}>
        <TextInput
          value={title}
          onChangeText={setTitle}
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
        
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Tags</Text>
          <View style={styles.tagsRow}>
            {tags.map(tag => {
              const isSelected = selectedTagIds.includes(tag.id);
              return (
                <Pressable
                  key={tag.id}
                  onPress={() => toggleTag(tag.id)}
                  style={[styles.tagPill, {
                    backgroundColor: isSelected ? tag.color : colors.card,
                    borderColor: isSelected ? tag.color : colors.border,
                  }]}
                >
                  <Text style={[styles.tagPillText, { 
                    color: isSelected ? '#fff' : tag.color,
                    fontFamily: isSelected ? 'Inter_600SemiBold' : 'Inter_400Regular'
                  }]}>
                    {tag.name}
                  </Text>
                </Pressable>
              );
            })}

            {isCreatingTag ? (
              <TextInput
                autoFocus
                value={newTagName}
                onChangeText={setNewTagName}
                onBlur={handleCreateTag}
                onSubmitEditing={handleCreateTag}
                style={[styles.tagPill, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.primary, minWidth: 80, paddingVertical: 4 }]}
                placeholder="Tag name..."
                placeholderTextColor={colors.mutedForeground}
              />
            ) : (
              <Pressable
                onPress={() => setIsCreatingTag(true)}
                style={[styles.tagPill, { borderStyle: 'dashed', borderColor: colors.mutedForeground, backgroundColor: 'transparent' }]}
              >
                <Text style={[styles.tagPillText, { color: colors.mutedForeground }]}>+ New Tag</Text>
              </Pressable>
            )}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Life Area</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            <Pressable
              onPress={() => setSelectedLifeAreaId(undefined)}
              style={[styles.tagPill, {
                backgroundColor: !selectedLifeAreaId ? colors.card : 'transparent',
                borderColor: !selectedLifeAreaId ? colors.border : 'transparent',
              }]}
            >
              <Text style={[styles.tagPillText, { 
                color: !selectedLifeAreaId ? colors.foreground : colors.mutedForeground,
                fontFamily: !selectedLifeAreaId ? 'Inter_600SemiBold' : 'Inter_400Regular'
              }]}>
                None
              </Text>
            </Pressable>
            {lifeAreas.map(area => {
              const isSelected = selectedLifeAreaId === area.id;
              const areaColor = colors[`${area.id}Color` as keyof typeof colors] as string || colors.primary;
              return (
                <Pressable
                  key={area.id}
                  onPress={() => setSelectedLifeAreaId(area.id)}
                  style={[styles.tagPill, {
                    backgroundColor: isSelected ? areaColor : colors.card,
                    borderColor: isSelected ? areaColor : colors.border,
                  }]}
                >
                  <Text style={[styles.tagPillText, { 
                    color: isSelected ? '#fff' : areaColor,
                    fontFamily: isSelected ? 'Inter_600SemiBold' : 'Inter_400Regular'
                  }]}>
                    {area.name}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Date & Reminder</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <Pressable 
              style={[styles.input, {
                flex: 1,
                backgroundColor: colors.card,
                borderColor: colors.border,
                justifyContent: 'center'
              }]}
              onPress={() => {
                setTempDate(scheduledFor || todayStr);
                setDatePickerVisible(true);
              }}
            >
              <Text style={{ 
                color: scheduledFor ? colors.foreground : colors.mutedForeground,
                fontFamily: 'Inter_400Regular',
                fontSize: 15 
              }}>
                {scheduledFor ? getDisplayDate(scheduledFor) : 'Select a date...'}
              </Text>
            </Pressable>

            <Pressable 
              style={{ width: 115, height: 46, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 12 }}
              onPress={() => {
                if (reminderTime) {
                  const [hh, mm] = reminderTime.split(':');
                  const h = parseInt(hh, 10);
                  setTempAmPm(h >= 12 ? 'PM' : 'AM');
                  setTempHour(String(h % 12 || 12).padStart(2, '0'));
                  setTempMinute(mm);
                } else {
                  setTempHour('12');
                  setTempMinute('00');
                  setTempAmPm('PM');
                }
                setTimePickerVisible(true);
              }}
            >
              <Text style={{ flex: 1, color: reminderTime ? colors.foreground : colors.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 14 }}>
                {displayTime}
              </Text>
              <Ionicons name="notifications-outline" size={16} color={colors.mutedForeground} />
            </Pressable>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Recurrence</Text>
          <View style={styles.priorityRow}>
            {(['none', 'daily', 'weekly', 'monthly'] as RecurrenceRule[]).map(r => (
              <Pressable
                key={r}
                onPress={() => setRecurrence(r)}
                style={[styles.priorityBtn, {
                  backgroundColor: recurrence === r ? colors.primary + '20' : colors.card,
                  borderColor: recurrence === r ? colors.primary : colors.border,
                }]}
              >
                <Text style={[styles.priorityBtnText, {
                  color: recurrence === r ? colors.primary : colors.mutedForeground,
                  fontFamily: recurrence === r ? 'Inter_600SemiBold' : 'Inter_400Regular',
                }]}>
                  {r === 'none' ? 'None' : r.charAt(0).toUpperCase() + r.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Priority</Text>
          <View style={styles.priorityRow}>
            {(['high', 'medium', 'low'] as TaskPriority[]).map(p => (
              <Pressable
                key={p}
                onPress={() => setPriority(p)}
                style={[styles.priorityBtn, {
                  backgroundColor: priority === p ? PRIORITY_BG[p] : colors.card,
                  borderColor: priority === p ? PRIORITY_BORDER[p] : colors.border,
                }]}
              >
                <Text style={[styles.priorityBtnText, {
                  color: priority === p ? PRIORITY_BORDER[p] : colors.mutedForeground,
                  fontFamily: priority === p ? 'Inter_600SemiBold' : 'Inter_400Regular',
                }]}>
                  {p.charAt(0).toUpperCase() + p.slice(1)}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        
        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Estimated Time</Text>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11, paddingHorizontal: 14 }}>
              <TextInput
                value={estimate}
                onChangeText={setEstimate}
                placeholder="25"
                placeholderTextColor={colors.mutedForeground}
                keyboardType="number-pad"
                style={{ flex: 1, height: 46, color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 15 }}
              />
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }}>min</Text>
            </View>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 11 }}>
              <Pressable onPress={() => setSessionCount(Math.max(1, sessionCount - 1))} style={{ padding: 12 }}>
                <Ionicons name="remove" size={20} color={colors.foreground} />
              </Pressable>
              <Text style={{ fontSize: 15, fontFamily: 'Inter_500Medium', color: colors.foreground, minWidth: 26, textAlign: 'center' }}>
                {sessionCount}x
              </Text>
              <Pressable onPress={() => setSessionCount(sessionCount + 1)} style={{ padding: 12 }}>
                <Ionicons name="add" size={20} color={colors.foreground} />
              </Pressable>
            </View>
          </View>
        </View>

        <View style={styles.fieldGroup}>
          <Text style={[styles.fieldLabel, { color: colors.mutedForeground }]}>Notes</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Add context or details..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            style={[styles.notesInput, {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.foreground,
              fontFamily: 'Inter_400Regular',
            }]}
          />
        </View>

      </ScrollView>
      </View>

      {/* Time Picker Modal */}
      <Modal
        visible={isTimePickerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setTimePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setTimePickerVisible(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          
          <View style={[styles.modalContent, { backgroundColor: colors.background, alignItems: 'center' }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Set Reminder Time</Text>
            
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 }}>
              <TextInput 
                value={tempHour}
                onChangeText={t => setTempHour(t.replace(/[^0-9]/g, '').slice(0, 2))}
                keyboardType="number-pad"
                style={[styles.input, { width: 60, height: 60, fontSize: 24, textAlign: 'center', backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
                onBlur={() => {
                  let val = parseInt(tempHour || '12', 10);
                  if (val > 12) val = 12;
                  if (val < 1) val = 1;
                  setTempHour(String(val).padStart(2, '0'));
                }}
              />
              <Text style={{ fontSize: 24, color: colors.foreground, fontFamily: 'Inter_700Bold' }}>:</Text>
              <TextInput 
                value={tempMinute}
                onChangeText={t => setTempMinute(t.replace(/[^0-9]/g, '').slice(0, 2))}
                keyboardType="number-pad"
                style={[styles.input, { width: 60, height: 60, fontSize: 24, textAlign: 'center', backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
                onBlur={() => {
                  let val = parseInt(tempMinute || '0', 10);
                  if (val > 59) val = 59;
                  setTempMinute(String(val).padStart(2, '0'));
                }}
              />
              
              <View style={{ marginLeft: 12, gap: 8 }}>
                <Pressable 
                  onPress={() => setTempAmPm('AM')}
                  style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: tempAmPm === 'AM' ? colors.primary : colors.card, borderWidth: 1, borderColor: tempAmPm === 'AM' ? colors.primary : colors.border }}
                >
                  <Text style={{ color: tempAmPm === 'AM' ? '#fff' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>AM</Text>
                </Pressable>
                <Pressable 
                  onPress={() => setTempAmPm('PM')}
                  style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: tempAmPm === 'PM' ? colors.primary : colors.card, borderWidth: 1, borderColor: tempAmPm === 'PM' ? colors.primary : colors.border }}
                >
                  <Text style={{ color: tempAmPm === 'PM' ? '#fff' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>PM</Text>
                </Pressable>
              </View>
            </View>

            <View style={[styles.modalActions, { width: '100%' }]}>
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
                onPress={() => {
                   setReminderTime('');
                   setTimePickerVisible(false);
                }}
              >
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Clear</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  let h = parseInt(tempHour || '12', 10);
                  if (tempAmPm === 'PM' && h !== 12) h += 12;
                  if (tempAmPm === 'AM' && h === 12) h = 0;
                  const hh = String(h).padStart(2, '0');
                  const mm = String(parseInt(tempMinute || '0', 10)).padStart(2, '0');
                  setReminderTime(`${hh}:${mm}`);
                  setTimePickerVisible(false);
                }}
              >
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Done</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Due Date Modal */}
      <Modal
        visible={isDatePickerVisible}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDatePickerVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <TouchableWithoutFeedback onPress={() => setDatePickerVisible(false)}>
            <View style={StyleSheet.absoluteFill} />
          </TouchableWithoutFeedback>
          
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Due Date</Text>
            <Text style={[styles.modalSubtitle, { color: colors.mutedForeground }]}>
              {getDisplayDate(tempDate)}
            </Text>
            
            <View style={styles.quickSelectRow}>
              <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(todayStr)}>
                <View style={[styles.quickSelectIcon, { backgroundColor: colors.healthColor }]}>
                  <Ionicons name="sunny-outline" size={24} color="#fff" />
                </View>
                <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Today</Text>
              </Pressable>
              
              <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(tomorrowStr)}>
                <View style={[styles.quickSelectIcon, { backgroundColor: colors.craftColor }]}>
                  <Ionicons name="partly-sunny-outline" size={24} color="#fff" />
                </View>
                <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Tomorrow</Text>
              </Pressable>
              
              <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(in7DaysStr)}>
                <View style={[styles.quickSelectIcon, { backgroundColor: '#3498DB' }]}>
                  <Ionicons name="calendar-outline" size={24} color="#fff" />
                </View>
                <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>In 7 Days</Text>
              </Pressable>
              
              <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate('someday')}>
                <View style={[styles.quickSelectIcon, { backgroundColor: '#9B59B6' }]}>
                  <Ionicons name="cube-outline" size={24} color="#fff" />
                </View>
                <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Someday</Text>
              </Pressable>
            </View>

            <View style={{ marginHorizontal: -16 }}>
              <Calendar
                current={tempDate !== 'someday' ? tempDate : todayStr}
                onDayPress={(day: DateData) => setTempDate(day.dateString)}
                markedDates={tempDate && tempDate !== 'someday' ? {
                  [tempDate]: { selected: true, selectedColor: colors.primary, selectedTextColor: '#fff' }
                } : {}}
                theme={{
                  backgroundColor: colors.background,
                  calendarBackground: colors.background,
                  textSectionTitleColor: colors.mutedForeground,
                  selectedDayBackgroundColor: colors.primary,
                  selectedDayTextColor: colors.primaryForeground,
                  todayTextColor: colors.primary,
                  dayTextColor: colors.foreground,
                  textDisabledColor: colors.mutedForeground + '50',
                  monthTextColor: colors.foreground,
                  arrowColor: colors.primary,
                  textDayFontFamily: 'Inter_400Regular',
                  textMonthFontFamily: 'Inter_600SemiBold',
                  textDayHeaderFontFamily: 'Inter_500Medium',
                }}
              />
            </View>

            <View style={[styles.modalActions, { width: '100%' }]}>
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
                onPress={() => setDatePickerVisible(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.primary }]}
                onPress={() => {
                  setScheduledFor(tempDate === 'someday' ? '' : tempDate);
                  setDatePickerVisible(false);
                }}
              >
                <Text style={[styles.modalBtnText, { color: '#fff' }]}>Done</Text>
              </Pressable>
            </View>

          </View>
        </View>
      </Modal>
        </View>

      {Platform.OS === 'web' && (
        <View style={{ width: 320, borderLeftWidth: 1, borderLeftColor: colors.border, backgroundColor: colors.card, padding: 16 }}>
          <TimelineView />
        </View>
      )}

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  navBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  navBtnSave: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: { fontSize: 17 },
  body: { padding: 16 },
  fieldGroup: { gap: 6 },
  fieldLabel: { fontSize: 13, fontFamily: 'Inter_500Medium', letterSpacing: 0.2 },
  titleInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    fontSize: 16,
    minHeight: 80,
    textAlignVertical: 'top',
  },
  input: { height: 46, borderRadius: 11, borderWidth: 1, paddingHorizontal: 14, fontSize: 15 },
  notesInput: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 14,
    fontSize: 14,
    minHeight: 100,
    textAlignVertical: 'top',
  },
  tagsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tagPill: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16, borderWidth: 1 },
  tagPillText: { fontSize: 13 },
  priorityRow: { flexDirection: 'row', gap: 10 },
  priorityBtn: { flex: 1, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  priorityBtnText: { fontSize: 14 },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContent: {
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 24,
  },
  quickSelectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quickSelectBtn: {
    alignItems: 'center',
    flex: 1,
  },
  quickSelectIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickSelectLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  }
});
