import React, { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, Pressable, TextInput, ActivityIndicator, KeyboardAvoidingView, Platform, Keyboard, ScrollView, Alert, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CalendarIcon, TagIcon, ClockIcon, FlagIcon, InboxIcon, BellIcon, CheckCircleIcon } from 'react-native-heroicons/outline';
import { CalendarIcon as CalendarIconSolid, TagIcon as TagIconSolid, ClockIcon as ClockIconSolid, FlagIcon as FlagIconSolid, InboxIcon as InboxIconSolid, BellIcon as BellIconSolid, CheckCircleIcon as CheckCircleIconSolid } from 'react-native-heroicons/solid';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import type { TaskPriority } from '@/types/atlas';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CustomSlider } from '@/components/tasks/CustomSlider';
import DateTimePicker from '@react-native-community/datetimepicker';
import { BlurView } from 'expo-blur';

function getLocalYMD(d: Date) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

interface Subtask {
  id: string;
  title: string;
  completed: boolean;
}

export default function NewTaskScreen() {
  const { projectId, lifeAreaId, editTaskId } = useLocalSearchParams<{ projectId?: string, lifeAreaId?: string, editTaskId?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 900;
  
  const [title, setTitle] = useState('');
  const [scheduledFor, setScheduledFor] = useState('');
  const [priority, setPriority] = useState<TaskPriority>('medium');
  const [estimate, setEstimate] = useState(25);
  const [sessionCount, setSessionCount] = useState(1);
  const [selectedTagIds, setSelectedTagIds] = useState<string[]>([]);
  const [selectedLifeAreaId, setSelectedLifeAreaId] = useState<string | undefined>(lifeAreaId);
  
  const [reminderTime, setReminderTime] = useState<Date | undefined>(undefined);
  const [showTimePicker, setShowTimePicker] = useState(false);
  const [webHour, setWebHour] = useState(9);
  const [webMin, setWebMin] = useState(0);
  const [webAmPm, setWebAmPm] = useState<'AM' | 'PM'>('AM');
  
  const [subtasks, setSubtasks] = useState<Subtask[]>([]);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  
  const [addLoading, setAddLoading] = useState(false);
  
  const { addTask, updateTask, tasks, tags, lifeAreas } = useAtlas();
  
  const titleInputRef = useRef<TextInput>(null);
  const [activeDrawer, setActiveDrawer] = useState<'none' | 'time' | 'date' | 'tag' | 'priority' | 'area' | 'subtask'>('none');

  const todayStr = getLocalYMD(new Date());
  const tomorrowDate = new Date();
  tomorrowDate.setDate(tomorrowDate.getDate() + 1);
  const tomorrowStr = getLocalYMD(tomorrowDate);

  const getLifeAreaColor = (name: string) => {
    switch (name.toLowerCase()) {
      case 'business': return (colors as any).businessColor || '#F97316';
      case 'craft': return (colors as any).craftColor || '#10B981';
      case 'health': return (colors as any).healthColor || '#EF4444';
      case 'mind': return (colors as any).mindColor || '#0EA5E9';
      case 'learning': return (colors as any).learningColor || '#8B5CF6';
      default: return colors.primary;
    }
  };

  useEffect(() => {
    if (editTaskId) {
      const existingTask = tasks.find(t => t.id === editTaskId);
      if (existingTask) {
        setTitle(existingTask.title);
        setScheduledFor(existingTask.scheduledFor || '');
        setPriority(existingTask.priority || 'medium');
        if (existingTask.estimateMin && existingTask.defaultFocusMin) {
           setEstimate(existingTask.defaultFocusMin);
           setSessionCount(Math.ceil(existingTask.estimateMin / existingTask.defaultFocusMin));
        } else if (existingTask.estimateMin) {
           setEstimate(25);
           setSessionCount(Math.ceil(existingTask.estimateMin / 25));
        }
        setSelectedTagIds(existingTask.tagIds || []);
        setSelectedLifeAreaId(existingTask.lifeAreaId);
        if (existingTask.reminderTime) {
           setReminderTime(new Date(existingTask.reminderTime));
        }
        if (existingTask.subtasksJson) {
           try { setSubtasks(JSON.parse(existingTask.subtasksJson)); } catch (e) {}
        }
      }
    }
    setTimeout(() => {
      titleInputRef.current?.focus();
    }, 100);
  }, [editTaskId]);

  const handleTextChange = (text: string) => {
    let newTitle = text;
    let didParse = false;

    const prioMatch = newTitle.match(/!(high|medium|low)/i);
    if (prioMatch) {
      setPriority(prioMatch[1].toLowerCase() as TaskPriority);
      newTitle = newTitle.replace(prioMatch[0], '');
      didParse = true;
    }

    const estMatch = newTitle.match(/~(\d+)(m|h)/i);
    if (estMatch) {
      let mins = parseInt(estMatch[1], 10);
      if (estMatch[2].toLowerCase() === 'h') mins *= 60;
      if (mins > 0 && mins <= 120) setEstimate(mins);
      newTitle = newTitle.replace(estMatch[0], '');
      didParse = true;
    }

    const dateMatch = newTitle.match(/\b(today|tomorrow)\b/i);
    if (dateMatch) {
      setScheduledFor(dateMatch[1].toLowerCase() === 'today' ? todayStr : tomorrowStr);
      newTitle = newTitle.replace(dateMatch[0], '');
      didParse = true;
    }

    const tagMatch = newTitle.match(/#([a-zA-Z0-9_]+)/);
    if (tagMatch) {
      const tagName = tagMatch[1].toLowerCase();
      const existingTag = tags.find(t => t.name.toLowerCase() === tagName);
      if (existingTag && !selectedTagIds.includes(existingTag.id)) {
        setSelectedTagIds([...selectedTagIds, existingTag.id]);
        newTitle = newTitle.replace(tagMatch[0], '');
        didParse = true;
      }
    }

    setTitle(didParse ? newTitle.replace(/\s+/g, ' ') : text);
  };

  const handleSave = async () => {
    if (!title.trim()) return;
    setAddLoading(true);
    try {
      const taskData = {
        title: title.trim(),
        scheduledFor: scheduledFor.trim() || undefined,
        priority,
        leverageScore: priority === 'high' ? 80 : priority === 'medium' ? 50 : 20,
        estimateMin: estimate * sessionCount,
        defaultFocusMin: estimate,
        sessionCount: sessionCount > 1 ? sessionCount : undefined,
        sessionDurationMin: estimate,
        tagIds: selectedTagIds.length > 0 ? selectedTagIds : undefined,
        projectId,
        lifeAreaId: selectedLifeAreaId,
        reminderTime: reminderTime ? reminderTime.toISOString() : undefined,
        subtasksJson: subtasks.length > 0 ? JSON.stringify(subtasks) : undefined,
      };

      if (editTaskId) {
         await updateTask(editTaskId, taskData);
      } else {
         await addTask({ ...taskData, status: 'todo' });
      }
      router.back();
    } catch (err) {
      const errorMessage = err instanceof Error ? err.message : 'Unknown error';
      Alert.alert('Save Failed', `Could not save task: ${errorMessage}`);
    } finally {
      setAddLoading(false);
    }
  };

  const toggleDrawer = (drawer: typeof activeDrawer) => {
    if (activeDrawer === drawer) {
      setActiveDrawer('none');
      titleInputRef.current?.focus();
    } else {
      setActiveDrawer(drawer);
      Keyboard.dismiss();
    }
  };

  const content = (
    <KeyboardAvoidingView 
      style={[styles.root, { backgroundColor: colors.card }]}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
    >
      <View style={[styles.header, { paddingTop: Math.max(insets.top, 16), borderBottomColor: colors.primary + '20' }]}>
        <Pressable onPress={() => router.back()} style={[styles.navBtn, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Ionicons name="close" size={20} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
          {editTaskId ? 'Edit Task' : 'New Task'}
        </Text>
        <Pressable 
          onPress={handleSave} 
          disabled={addLoading || !title.trim()} 
          style={[styles.navBtnSave, { 
            backgroundColor: title.trim() ? colors.primary : colors.card, 
            borderColor: title.trim() ? colors.primary : colors.border,
            opacity: addLoading || !title.trim() ? 0.6 : 1 
          }]}
        >
          {addLoading ? (
            <ActivityIndicator size="small" color={title.trim() ? '#fff' : colors.mutedForeground} />
          ) : (
            <Text style={{ color: title.trim() ? '#fff' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>
              {editTaskId ? 'Save' : 'Create'}
            </Text>
          )}
        </Pressable>
      </View>

      <View style={styles.inputContainer}>
         <TextInput
           ref={titleInputRef}
           value={title}
           onChangeText={handleTextChange}
           placeholder="What needs to get done?"
           placeholderTextColor={colors.mutedForeground}
           style={[styles.titleInput, { color: colors.foreground }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
           multiline
           autoFocus
         />
         
         <View style={[styles.divider, { backgroundColor: colors.border, marginTop: 24, marginBottom: 16 }]} />
         
         <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0, flexShrink: 0 }} contentContainerStyle={styles.badgesRow}>
            {scheduledFor === todayStr && (
              <View style={[styles.badge, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30', borderWidth: 1 }]}>
                <CalendarIconSolid size={14} color={colors.primary} />
                <Text style={[styles.badgeText, { color: colors.primary }]}>Today</Text>
              </View>
            )}
            {scheduledFor === tomorrowStr && (
              <View style={[styles.badge, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30', borderWidth: 1 }]}>
                <CalendarIconSolid size={14} color={colors.primary} />
                <Text style={[styles.badgeText, { color: colors.primary }]}>Tomorrow</Text>
              </View>
            )}
            {reminderTime && (
              <View style={[styles.badge, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30', borderWidth: 1 }]}>
                <BellIconSolid size={14} color={colors.primary} />
                <Text style={[styles.badgeText, { color: colors.primary }]}>
                  {reminderTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </Text>
              </View>
            )}
            {priority === 'high' && (
              <View style={[styles.badge, { backgroundColor: '#E74C3C15', borderColor: '#E74C3C30', borderWidth: 1 }]}>
                <FlagIconSolid size={14} color="#E74C3C" />
                <Text style={[styles.badgeText, { color: '#E74C3C' }]}>High</Text>
              </View>
            )}
            {priority === 'low' && (
              <View style={[styles.badge, { backgroundColor: '#2ECC7115', borderColor: '#2ECC7130', borderWidth: 1 }]}>
                <FlagIconSolid size={14} color="#2ECC71" />
                <Text style={[styles.badgeText, { color: '#2ECC71' }]}>Low</Text>
              </View>
            )}
            {estimate > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                <ClockIconSolid size={14} color={colors.foreground} />
                <Text style={[styles.badgeText, { color: colors.foreground }]}>{estimate}m × {sessionCount}</Text>
              </View>
            )}
            {subtasks.length > 0 && (
              <View style={[styles.badge, { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }]}>
                <CheckCircleIconSolid size={14} color={colors.foreground} />
                <Text style={[styles.badgeText, { color: colors.foreground }]}>{subtasks.length} steps</Text>
              </View>
            )}
            {selectedLifeAreaId && (
              (() => {
                const area = lifeAreas.find(a => a.id === selectedLifeAreaId);
                if (!area) return null;
                const areaColor = getLifeAreaColor(area.name);
                return (
                  <View key="area" style={[styles.badge, { backgroundColor: areaColor + '15', borderColor: areaColor + '30', borderWidth: 1 }]}>
                    <InboxIconSolid size={14} color={areaColor} />
                    <Text style={[styles.badgeText, { color: areaColor }]}>{area.name}</Text>
                  </View>
                );
              })()
            )}
            {selectedTagIds.map(tid => {
               const t = tags.find(x => x.id === tid);
               if (!t) return null;
               return (
                 <View key={tid} style={[styles.badge, { backgroundColor: t.color + '15', borderColor: t.color + '30', borderWidth: 1 }]}>
                   <TagIconSolid size={14} color={t.color} />
                   <Text style={[styles.badgeText, { color: t.color }]}>{t.name}</Text>
                 </View>
               );
            })}
         </ScrollView>
         
         {subtasks.length > 0 && (
           <View style={{ marginTop: 16, flex: 1 }}>
             <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 24 }}>
               {subtasks.map((st) => (
                 <View key={st.id} style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
                   <Pressable onPress={() => {
                     setSubtasks(subtasks.map(s => s.id === st.id ? { ...s, completed: !s.completed } : s));
                   }} style={{ width: 24, height: 24, borderRadius: 12, borderWidth: 1, borderColor: st.completed ? colors.primary : colors.border, backgroundColor: st.completed ? colors.primary : 'transparent', alignItems: 'center', justifyContent: 'center', marginRight: 12 }}>
                     {st.completed && <Ionicons name="checkmark" size={16} color="#fff" />}
                   </Pressable>
                   <Text style={{ flex: 1, color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 16, textDecorationLine: st.completed ? 'line-through' : 'none', opacity: st.completed ? 0.5 : 1 }}>
                     {st.title}
                   </Text>
                   <Pressable onPress={() => setSubtasks(subtasks.filter(s => s.id !== st.id))} style={{ padding: 4 }}>
                     <Ionicons name="close" size={16} color={colors.mutedForeground} />
                   </Pressable>
                 </View>
               ))}
             </ScrollView>
           </View>
         )}
      </View>

      {/* Drawers */}
      {activeDrawer === 'time' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Focus Settings</Text>
            </View>
            
            <View style={{ marginBottom: 24 }}>
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12, marginBottom: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Minutes per session</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingBottom: 12 }}>
                {[15, 25, 30, 45, 60, 90, 120].map(m => {
                  const isActive = estimate === m;
                  return (
                    <Pressable key={m} onPress={() => setEstimate(m)} style={({ pressed }) => [
                      {
                        width: 72,
                        height: 72,
                        borderRadius: 20,
                        backgroundColor: isActive ? colors.primary : colors.background,
                        borderWidth: isActive ? 0 : 1,
                        borderColor: colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: [{ scale: pressed ? 0.9 : 1 }],
                      }
                    ]}>
                      <Text style={{ color: isActive ? '#fff' : colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 22 }}>{m}</Text>
                      <Text style={{ color: isActive ? 'rgba(255,255,255,0.8)' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 10, marginTop: 2, textTransform: 'uppercase' }}>Min</Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
            
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12, textTransform: 'uppercase', letterSpacing: 1 }}>Total Sessions</Text>
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 16 }}>{sessionCount} <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>× {estimate}m</Text></Text>
              </View>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => {
                  const isActive = s <= sessionCount;
                  const isCurrent = s === sessionCount;
                  return (
                    <Pressable key={s} onPress={() => setSessionCount(s)} style={({ pressed }) => [
                      {
                        flex: 1,
                        height: 48,
                        borderRadius: 12,
                        backgroundColor: isActive ? colors.primary : colors.background,
                        borderWidth: isActive ? 0 : 1,
                        borderColor: colors.border,
                        alignItems: 'center',
                        justifyContent: 'center',
                        transform: [{ scale: pressed ? 0.85 : 1 }],
                      }
                    ]}>
                      {isCurrent && (
                        <Text style={{ color: '#fff', fontFamily: 'Inter_700Bold', fontSize: 16 }}>{s}</Text>
                      )}
                    </Pressable>
                  );
                })}
              </View>
            </View>
         </View>
      )}

      {activeDrawer === 'date' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Schedule & Reminder</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12, marginBottom: 16 }}>
              <Pressable onPress={() => setScheduledFor(todayStr)} style={({ pressed }) => [styles.drawerBtn, { flex: 1, backgroundColor: scheduledFor === todayStr ? colors.primary : colors.background, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
                 <Text style={{ color: scheduledFor === todayStr ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Today</Text>
              </Pressable>
              <Pressable onPress={() => setScheduledFor(tomorrowStr)} style={({ pressed }) => [styles.drawerBtn, { flex: 1, backgroundColor: scheduledFor === tomorrowStr ? colors.primary : colors.background, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
                 <Text style={{ color: scheduledFor === tomorrowStr ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Tomorrow</Text>
              </Pressable>
              <Pressable onPress={() => setScheduledFor('')} style={({ pressed }) => [styles.drawerBtn, { flex: 1, backgroundColor: !scheduledFor ? colors.primary : colors.background, transform: [{ scale: pressed ? 0.98 : 1 }] }]}>
                 <Text style={{ color: !scheduledFor ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Someday</Text>
              </Pressable>
            </View>
            
            <View style={[styles.divider, { backgroundColor: colors.border }]} />
            
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 }}>
               <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium' }}>Time Reminder</Text>
               <Pressable 
                  onPress={() => setShowTimePicker(true)}
                  style={[styles.timeBtn, { backgroundColor: colors.background, borderColor: colors.border }]}
               >
                  <BellIcon size={16} color={colors.foreground} />
                  <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold' }}>
                    {reminderTime ? reminderTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : 'Add Time'}
                  </Text>
               </Pressable>
            </View>
            {showTimePicker && Platform.OS !== 'web' && (
               <DateTimePicker
                 value={reminderTime || new Date()}
                 mode="time"
                 display="default"
                 onChange={(event, selectedDate) => {
                   setShowTimePicker(false);
                   if (selectedDate) setReminderTime(selectedDate);
                 }}
               />
            )}
            {showTimePicker && Platform.OS === 'web' && (
                 <View style={{ marginTop: 16, gap: 16 }}>
                   {/* Hours */}
                   <View>
                     <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Hour</Text>
                     <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                       {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map(h => (
                         <Pressable key={h} onPress={() => setWebHour(h)}
                           style={{
                             width: 44, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                             backgroundColor: webHour === h ? colors.primary : colors.background,
                             borderWidth: 1, borderColor: webHour === h ? colors.primary : colors.border,
                           }}>
                           <Text style={{ color: webHour === h ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>{h}</Text>
                         </Pressable>
                       ))}
                     </View>
                   </View>
                   {/* Minutes */}
                   <View>
                     <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 12, marginBottom: 8, textTransform: 'uppercase', letterSpacing: 1 }}>Minute</Text>
                     <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                       {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map(m => (
                         <Pressable key={m} onPress={() => setWebMin(m)}
                           style={{
                             width: 44, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                             backgroundColor: webMin === m ? colors.primary : colors.background,
                             borderWidth: 1, borderColor: webMin === m ? colors.primary : colors.border,
                           }}>
                           <Text style={{ color: webMin === m ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>{String(m).padStart(2, '0')}</Text>
                         </Pressable>
                       ))}
                     </View>
                   </View>
                   {/* AM/PM + Set */}
                   <View style={{ flexDirection: 'row', gap: 10, alignItems: 'center' }}>
                     <Pressable onPress={() => setWebAmPm('AM')}
                       style={{
                         flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                         backgroundColor: webAmPm === 'AM' ? colors.primary : colors.background,
                         borderWidth: 1, borderColor: webAmPm === 'AM' ? colors.primary : colors.border,
                       }}>
                       <Text style={{ color: webAmPm === 'AM' ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>AM</Text>
                     </Pressable>
                     <Pressable onPress={() => setWebAmPm('PM')}
                       style={{
                         flex: 1, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                         backgroundColor: webAmPm === 'PM' ? colors.primary : colors.background,
                         borderWidth: 1, borderColor: webAmPm === 'PM' ? colors.primary : colors.border,
                       }}>
                       <Text style={{ color: webAmPm === 'PM' ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>PM</Text>
                     </Pressable>
                     <Pressable onPress={() => {
                       let h24 = webHour % 12;
                       if (webAmPm === 'PM') h24 += 12;
                       const d = new Date();
                       d.setHours(h24, webMin, 0, 0);
                       setReminderTime(d);
                       setShowTimePicker(false);
                     }}
                       style={{
                         flex: 1.5, height: 40, borderRadius: 10, alignItems: 'center', justifyContent: 'center',
                         backgroundColor: colors.primary,
                       }}>
                       <Text style={{ color: '#fff', fontFamily: 'Inter_700Bold', fontSize: 14 }}>Set {webHour}:{String(webMin).padStart(2, '0')} {webAmPm}</Text>
                     </Pressable>
                   </View>
                 </View>
            )}
         </View>
      )}

      {activeDrawer === 'priority' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Priority</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 12 }}>
              {(['high', 'medium', 'low'] as TaskPriority[]).map(p => {
                const isActive = priority === p;
                let pColor = colors.foreground;
                let bgActive = colors.primary;
                if (p === 'high') { pColor = '#E74C3C'; bgActive = '#E74C3C'; }
                if (p === 'medium') { pColor = '#F39C12'; bgActive = '#F39C12'; }
                if (p === 'low') { pColor = '#2ECC71'; bgActive = '#2ECC71'; }
                
                return (
                  <Pressable key={p} onPress={() => setPriority(p)} style={({ pressed }) => [
                    { 
                      flex: 1, 
                      height: 80,
                      borderRadius: 16,
                      backgroundColor: isActive ? bgActive : colors.background,
                      borderWidth: isActive ? 0 : 1,
                      borderColor: colors.border,
                      alignItems: 'center', 
                      justifyContent: 'center',
                      transform: [{ scale: pressed ? 0.95 : 1 }],
                      gap: 6
                    }
                  ]}>
                     <FlagIconSolid size={24} color={isActive ? '#fff' : pColor} />
                     <Text style={{ color: isActive ? '#fff' : pColor, fontFamily: 'Inter_700Bold', textTransform: 'capitalize' }}>{p}</Text>
                  </Pressable>
                );
              })}
            </View>
         </View>
      )}

      {activeDrawer === 'tag' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Tags</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {tags.map(t => {
                const isActive = selectedTagIds.includes(t.id);
                return (
                  <Pressable key={t.id} onPress={() => {
                    if (isActive) setSelectedTagIds(selectedTagIds.filter(id => id !== t.id));
                    else setSelectedTagIds([...selectedTagIds, t.id]);
                  }} style={({ pressed }) => [
                    { 
                      paddingHorizontal: 16, 
                      paddingVertical: 10,
                      borderRadius: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: isActive ? t.color : colors.background, 
                      borderWidth: isActive ? 0 : 1,
                      borderColor: colors.border,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    }
                  ]}>
                     <TagIconSolid size={16} color={isActive ? '#fff' : t.color} />
                     <Text style={{ color: isActive ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>{t.name}</Text>
                  </Pressable>
                );
              })}
            </View>
         </View>
      )}

      {activeDrawer === 'area' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Life Area</Text>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
              {lifeAreas.map(a => {
                const areaColor = getLifeAreaColor(a.name);
                const isActive = selectedLifeAreaId === a.id;
                return (
                  <Pressable key={a.id} onPress={() => {
                    setSelectedLifeAreaId(isActive ? undefined : a.id);
                  }} style={({ pressed }) => [
                    { 
                      paddingHorizontal: 16, 
                      paddingVertical: 10,
                      borderRadius: 12,
                      flexDirection: 'row',
                      alignItems: 'center',
                      gap: 6,
                      backgroundColor: isActive ? areaColor : colors.background, 
                      borderWidth: isActive ? 0 : 1,
                      borderColor: colors.border,
                      transform: [{ scale: pressed ? 0.94 : 1 }],
                    }
                  ]}>
                     <InboxIconSolid size={16} color={isActive ? '#fff' : areaColor} />
                     <Text style={{ color: isActive ? '#fff' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>{a.name}</Text>
                  </Pressable>
                );
              })}
            </View>
         </View>
      )}

      {activeDrawer === 'subtask' && (
         <View style={[styles.drawer, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: insets.bottom + 16, height: 350 }]}>
            <View style={styles.drawerHeader}>
              <Text style={[styles.drawerTitle, { color: colors.foreground }]}>Subtasks</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 8, marginBottom: 16 }}>
              <TextInput 
                value={newSubtaskTitle}
                onChangeText={setNewSubtaskTitle}
                placeholder="Add a step..."
                placeholderTextColor={colors.mutedForeground}
                style={[styles.subtaskInput, { color: colors.foreground, borderColor: colors.border }, Platform.OS === 'web' && { outlineStyle: 'none' } as any]}
                onSubmitEditing={() => {
                  if (newSubtaskTitle.trim()) {
                    setSubtasks([...subtasks, { id: Date.now().toString(), title: newSubtaskTitle.trim(), completed: false }]);
                    setNewSubtaskTitle('');
                  }
                }}
              />
              <Pressable 
                onPress={() => {
                  if (newSubtaskTitle.trim()) {
                    setSubtasks([...subtasks, { id: Date.now().toString(), title: newSubtaskTitle.trim(), completed: false }]);
                    setNewSubtaskTitle('');
                  }
                }}
                style={[styles.subtaskAddBtn, { backgroundColor: colors.primary }]}
              >
                <Ionicons name="add" size={20} color="#fff" />
              </Pressable>
            </View>
            <ScrollView showsVerticalScrollIndicator={false}>
              {subtasks.map((st) => (
                <View key={st.id} style={[styles.subtaskItem, { borderBottomColor: colors.border }]}>
                  <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', flex: 1 }}>• {st.title}</Text>
                  <Pressable onPress={() => setSubtasks(subtasks.filter(s => s.id !== st.id))} style={{ padding: 4 }}>
                    <Ionicons name="close" size={16} color={colors.mutedForeground} />
                  </Pressable>
                </View>
              ))}
            </ScrollView>
         </View>
      )}

      {/* Command Bar */}
      <View style={[styles.commandBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: activeDrawer === 'none' ? insets.bottom + 12 : 12 }]}>
         <Pressable onPress={() => toggleDrawer('date')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'date' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'date' ? <CalendarIconSolid size={24} color={colors.primary} /> : <CalendarIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
         <Pressable onPress={() => toggleDrawer('time')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'time' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'time' ? <ClockIconSolid size={24} color={colors.primary} /> : <ClockIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
         <Pressable onPress={() => toggleDrawer('priority')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'priority' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'priority' ? <FlagIconSolid size={24} color={colors.primary} /> : <FlagIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
         <Pressable onPress={() => toggleDrawer('tag')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'tag' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'tag' ? <TagIconSolid size={24} color={colors.primary} /> : <TagIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
         <Pressable onPress={() => toggleDrawer('area')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'area' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'area' ? <InboxIconSolid size={24} color={colors.primary} /> : <InboxIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
         <Pressable onPress={() => toggleDrawer('subtask')} style={({ pressed }) => [styles.commandBtn, activeDrawer === 'subtask' && { backgroundColor: colors.primary + '15' }, { transform: [{ scale: pressed ? 0.9 : 1 }] }]}>
           {activeDrawer === 'subtask' ? <CheckCircleIconSolid size={24} color={colors.primary} /> : <CheckCircleIcon size={24} color={colors.mutedForeground} />}
         </Pressable>
      </View>
    </KeyboardAvoidingView>
  );

  if (Platform.OS === 'web' && isWide) {
    return (
      <BlurView intensity={20} tint="dark" style={styles.modalBackdrop}>
        <View style={styles.modalCenterContainer}>
          <View style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]}>
             {content}
          </View>
        </View>
      </BlurView>
    );
  }

  return content;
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
  navBtn: { width: 36, height: 36, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  navBtnSave: { height: 36, paddingHorizontal: 16, borderRadius: 18, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 17 },
  inputContainer: { flex: 1, padding: 24, paddingTop: 32 },
  titleInput: { fontSize: 24, fontFamily: 'Inter_600SemiBold', minHeight: 40, textAlignVertical: 'top' },
  badgesRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start', flexWrap: 'wrap' },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, paddingVertical: 6, borderRadius: 16, alignSelf: 'flex-start', marginBottom: 8 },
  badgeText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  commandBar: { flexDirection: 'row', justifyContent: 'space-around', alignItems: 'center', paddingVertical: 8, borderTopWidth: 1 },
  commandBtn: { padding: 12, borderRadius: 12 },
  drawer: { padding: 24, borderTopWidth: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, shadowColor: '#000', shadowOffset: { width: 0, height: -4 }, shadowOpacity: 0.05, shadowRadius: 12, elevation: 10 },
  drawerHeader: { marginBottom: 20 },
  drawerTitle: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  drawerBtn: { paddingVertical: 12, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, opacity: 0.5, marginVertical: 8 },
  timeBtn: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 10, borderRadius: 10, borderWidth: 1 },
  subtaskInput: { flex: 1, borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, height: 44, fontFamily: 'Inter_500Medium' },
  subtaskAddBtn: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  subtaskItem: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCenterContainer: {
    width: '100%',
    maxWidth: 700,
    height: '90%',
  },
  modalContent: {
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.15,
    shadowRadius: 40,
    elevation: 10,
    overflow: 'hidden',
    flex: 1,
  },
});
