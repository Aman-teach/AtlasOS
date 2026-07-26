import React, { useState, useEffect, createElement } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Pressable, Platform, Alert, KeyboardAvoidingView, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import DateTimePicker from '@react-native-community/datetimepicker';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { projects, updateProject, tasks, completeTask, addTask, lifeAreas, goals, focusSessions } = useAtlas();

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  
  const project = projects.find(p => p.id === id);
  const projectTasks = tasks.filter(t => t.projectId === id);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCustomPicker, setShowCustomPicker] = useState(false);

  useEffect(() => {
    if (project) {
      setTitle(project.title);
      setDescription(project.description || '');
      setDueDate(project.dueDate || '');
    }
  }, [project]);

  if (!project) return null;

  const parentGoal = goals.find(g => g.id === project.goalId);
  const lifeArea = lifeAreas.find(la => la.id === project.lifeAreaId);
  const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;

  const handleSave = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    updateProject(id, { 
       title: title.trim(), 
       description: description.trim(), 
       dueDate: dueDate.trim() || undefined 
    });
  };

  // Remove handleAddTask to use global modal

  const progress = projectTasks.length > 0 
    ? Math.round((projectTasks.filter(t => t.status === 'done').length / projectTasks.length) * 100) 
    : 0;

  const projectFocusSessions = focusSessions.filter(fs => projectTasks.some(t => t.id === fs.taskId));
  const totalMinutesInvested = projectFocusSessions.reduce((acc, curr) => acc + (curr.actualMin || curr.plannedMin || 0), 0);
  const hoursInvested = Math.floor(totalMinutesInvested / 60);
  const remainingMinutes = totalMinutesInvested % 60;
  const timeString = hoursInvested > 0 ? `${hoursInvested}h ${remainingMinutes}m` : `${remainingMinutes}m`;

  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 750;

  const content = (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: (Platform.OS === 'web' && isWide) ? 24 : topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Project</Text>
        <Pressable onPress={handleSave} hitSlop={10} style={{ marginLeft: 'auto' }}>
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Save</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        
        {/* Title and Complete Checkbox */}
        <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 16, marginBottom: 16 }}>
          <Pressable 
            style={{ 
              marginTop: 6,
              width: 32, 
              height: 32, 
              borderRadius: 16, 
              borderWidth: 2, 
              borderColor: colors.border, 
              alignItems: 'center', 
              justifyContent: 'center',
              backgroundColor: colors.card,
            }}
            onPress={() => {
              Alert.alert(
                "Complete Project", 
                "Are you sure you want to mark this project as completed?", 
                [
                  { text: "Cancel", style: "cancel" },
                  { text: "Complete", style: "default", onPress: () => {
                    import('expo-haptics').then(Haptics => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success));
                    updateProject(id, { status: 'completed', completedAt: new Date().toISOString() });
                    router.back();
                  }}
                ]
              );
            }}
            hitSlop={10}
          >
            <View style={{ width: 16, height: 16, borderRadius: 8, backgroundColor: 'transparent' }} />
          </Pressable>
          <TextInput 
            value={title}
            onChangeText={setTitle}
            style={[styles.titleInput, { color: colors.foreground, flex: 1, marginBottom: 0 }]}
            placeholder="Project Title"
            placeholderTextColor={colors.mutedForeground}
            multiline
            onBlur={handleSave}
          />
        </View>

        {/* Metadata Badges */}
        <View style={styles.badgesRow}>
          {lifeArea && (
            <View style={[styles.badge, { backgroundColor: laColor + '20' }]}>
              <Ionicons name="leaf" size={12} color={laColor} />
              <Text style={[styles.badgeText, { color: laColor }]}>{lifeArea.name}</Text>
            </View>
          )}
          {parentGoal && (
            <View style={[styles.badge, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, flexShrink: 1, maxWidth: '80%' }]}>
              <Ionicons name="flag" size={12} color={colors.foreground} />
              <Text style={[styles.badgeText, { color: colors.foreground, flexShrink: 1 }]} numberOfLines={1} ellipsizeMode="tail">{parentGoal.title}</Text>
            </View>
          )}
        </View>

        {/* Status & Time Tracking */}
        <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24, flexWrap: 'wrap' }}>
          {/* Status Tags */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }}>
            {['planning', 'in_progress', 'blocked', 'on_hold'].map(s => {
              const isSelected = project.status === s || (project.status === 'active' && s === 'in_progress');
              const statusColor = s === 'blocked' ? '#EF4444' : s === 'on_hold' ? '#F59E0B' : s === 'planning' ? '#8B5CF6' : colors.primary;
              return (
                <Pressable
                  key={s}
                  onPress={() => updateProject(id, { status: s as any })}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
                    borderRadius: 12,
                    backgroundColor: isSelected ? statusColor : colors.card,
                    borderWidth: 1,
                    borderColor: isSelected ? statusColor : colors.border,
                    marginRight: 8,
                  }}
                >
                  <Text style={{ 
                    fontSize: 13, 
                    fontFamily: 'Inter_600SemiBold', 
                    color: isSelected ? '#fff' : colors.mutedForeground,
                    textTransform: 'capitalize' 
                  }}>
                    {s.replace('_', ' ')}
                  </Text>
                </Pressable>
              )
            })}
          </ScrollView>

          {/* Time Tracking Widget */}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.card, borderRadius: 12, borderWidth: 1, borderColor: colors.border }}>
            <Ionicons name="time-outline" size={16} color={colors.mutedForeground} />
            <Text style={{ fontSize: 13, fontFamily: 'Inter_600SemiBold', color: colors.foreground }}>
              {projectFocusSessions.length} sessions
            </Text>
            <Text style={{ fontSize: 13, fontFamily: 'Inter_500Medium', color: colors.mutedForeground }}>
              ({timeString})
            </Text>
          </View>
        </View>

        {/* Progress Bar */}
        <View style={styles.progressContainer}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressLabel, { color: colors.foreground }]}>Progress</Text>
            <Text style={[styles.progressPercent, { color: colors.mutedForeground }]}>{progress}%</Text>
          </View>
          <View style={[styles.progressBar, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { width: `${progress}%`, backgroundColor: laColor }]} />
          </View>
        </View>

        {/* Description & Due Date */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Pressable style={styles.fieldRow} onPress={() => setShowCustomPicker(!showCustomPicker)}>
            <Ionicons name="calendar-outline" size={20} color={colors.mutedForeground} style={{ width: 24 }} />
            <Text style={[styles.fieldInput, { color: dueDate ? colors.foreground : colors.mutedForeground, marginTop: 2 }]}>
              {dueDate ? dueDate : "Set Due Date (YYYY-MM-DD)"}
            </Text>
          </Pressable>

          {showCustomPicker && (
            <View style={{ paddingHorizontal: 16, paddingBottom: 16 }}>
              <CustomDatePicker 
                value={dueDate}
                colors={colors}
                onChange={(val) => {
                  setDueDate(val);
                  updateProject(id, { dueDate: val });
                }}
                onClose={() => setShowCustomPicker(false)}
              />
            </View>
          )}
          
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={[styles.fieldRow, { alignItems: 'flex-start' }]}>
            <Ionicons name="document-text-outline" size={20} color={colors.mutedForeground} style={{ width: 24, paddingTop: Platform.OS === 'ios' ? 4 : 8 }} />
            <TextInput 
              value={description}
              onChangeText={setDescription}
              placeholder="Add project description or notes..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.fieldInput, { color: colors.foreground, minHeight: 80, textAlignVertical: 'top', paddingTop: Platform.OS === 'ios' ? 4 : 8 }]}
              multiline
              onBlur={handleSave}
            />
          </View>
        </View>

        {showDatePicker && (
          <DateTimePicker
            value={dueDate ? new Date(dueDate) : new Date()}
            mode="date"
            display="default"
            onChange={(event, selectedDate) => {
              setShowDatePicker(false);
              if (event.type === 'set' && selectedDate) {
                const ymd = selectedDate.toISOString().split('T')[0];
                setDueDate(ymd);
                updateProject(id, { dueDate: ymd });
              }
            }}
          />
        )}

        {/* Tasks Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Tasks</Text>
          
          <Pressable 
            style={[styles.taskInputCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => {
              router.push({
                pathname: '/new-task',
                params: { projectId: id, lifeAreaId: project.lifeAreaId }
              });
            }}
          >
             <Ionicons name="add-circle-outline" size={20} color={colors.mutedForeground} />
             <Text style={[styles.taskInput, { color: colors.mutedForeground }]}>
                Add new task...
             </Text>
          </Pressable>

          <View style={styles.taskList}>
            {projectTasks.map(task => (
              <View key={task.id} style={[styles.taskRow, { borderColor: colors.border, backgroundColor: colors.card }]}>
                <Pressable onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  completeTask(task.id);
                }} style={styles.taskCheck}>
                  <Ionicons 
                    name={task.status === 'done' ? "checkmark-circle" : "ellipse-outline"} 
                    size={24} 
                    color={task.status === 'done' ? colors.primary : colors.mutedForeground} 
                  />
                </Pressable>
                <Text style={[styles.taskTitle, { color: task.status === 'done' ? colors.mutedForeground : colors.foreground }, task.status === 'done' && { textDecorationLine: 'line-through' }]}>
                  {task.title}
                </Text>
              </View>
            ))}
          </View>
        </View>
        


      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {Platform.OS === 'web' && isWide ? (
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} />
          <View style={{ flex: 1, alignItems: 'center', paddingTop: 60, paddingBottom: 60 }} pointerEvents="box-none">
            <View style={{ 
              width: 750, 
              flex: 1,
              backgroundColor: colors.background, 
              borderRadius: 24, 
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: colors.border,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 20 },
              shadowOpacity: 0.15,
              shadowRadius: 40,
              elevation: 10
            }}>
              {content}
            </View>
          </View>
        </BlurView>
      ) : content}
    </KeyboardAvoidingView>
  );
}

function getAreaColor(name: string, colors: any) {
  const map: Record<string, string> = {
    Business: colors.businessColor,
    Craft: colors.craftColor,
    Health: colors.healthColor,
    Mind: colors.mindColor,
    Learning: colors.learningColor,
  };
  return map[name] ?? colors.primary;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 17, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 },
  titleInput: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 16,
  },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  badgeText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  progressContainer: { marginBottom: 24, gap: 8 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 15, fontFamily: 'Inter_600SemiBold' },
  progressPercent: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  progressBar: { height: 8, borderRadius: 4, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 4 },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 24,
  },
  fieldRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 12 },
  fieldInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    // @ts-ignore web only
    outlineStyle: 'none',
  },
  section: { gap: 12 },
  sectionTitle: { fontSize: 20, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  taskInputCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 12,
  },
  taskInput: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
    // @ts-ignore web only
    outlineStyle: 'none',
  },
  taskList: { gap: 8 },
  taskRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  taskCheck: { padding: 4, margin: -4 },
  taskTitle: {
    flex: 1,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  completeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 32,
    paddingVertical: 14,
    borderRadius: 12,
    borderWidth: 1,
  },
  completeBtnText: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
  },
});

function CustomDatePicker({ 
  value, 
  onChange, 
  onClose,
  colors 
}: { 
  value: string | undefined, 
  onChange: (date: string) => void,
  onClose: () => void,
  colors: any 
}) {
  const [currentDate, setCurrentDate] = useState(() => {
    if (!value) return new Date();
    const [y, m, d] = value.split('-');
    if (y && m && d) return new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
    return new Date();
  });

  const year = currentDate.getFullYear();
  const month = currentDate.getMonth(); 
  
  const firstDayOfMonth = new Date(year, month, 1).getDay(); 
  const daysInMonth = new Date(year, month + 1, 0).getDate(); 
  
  const handlePrev = () => setCurrentDate(new Date(year, month - 1, 1));
  const handleNext = () => setCurrentDate(new Date(year, month + 1, 1));
  
  const days = [];
  for (let i = 0; i < firstDayOfMonth; i++) days.push(null);
  for (let i = 1; i <= daysInMonth; i++) days.push(i);

  const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
  
  return (
    <View style={{ backgroundColor: colors.background, borderRadius: 16, padding: 16, marginTop: 8, borderWidth: 1, borderColor: colors.border }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
        <Pressable onPress={handlePrev} style={{ padding: 8 }} hitSlop={10}>
          <Ionicons name="chevron-back" size={20} color={colors.foreground} />
        </Pressable>
        <Text style={{ fontSize: 16, fontFamily: 'Inter_600SemiBold', color: colors.foreground }}>
          {monthNames[month]} {year}
        </Text>
        <Pressable onPress={handleNext} style={{ padding: 8 }} hitSlop={10}>
          <Ionicons name="chevron-forward" size={20} color={colors.foreground} />
        </Pressable>
      </View>
      
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
          <View key={d} style={{ width: '14.28%', alignItems: 'center', marginBottom: 8 }}>
            <Text style={{ fontSize: 12, fontFamily: 'Inter_500Medium', color: colors.mutedForeground }}>{d}</Text>
          </View>
        ))}
        {days.map((d, idx) => {
          if (!d) return <View key={`empty-${idx}`} style={{ width: '14.28%', aspectRatio: 1 }} />;
          
          const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
          const isSelected = value === dateStr;
          
          const todayDate = new Date();
          const isToday = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}` === dateStr;
          
          return (
            <Pressable 
              key={idx}
              onPress={() => {
                onChange(dateStr);
                onClose();
              }}
              style={{ 
                width: '14.28%', 
                aspectRatio: 1, 
                alignItems: 'center', 
                justifyContent: 'center',
              }}
            >
              <View style={{
                width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center',
                backgroundColor: isSelected ? colors.primary : isToday ? colors.primary + '20' : 'transparent',
              }}>
                <Text style={{ 
                  fontSize: 14, 
                  fontFamily: isSelected || isToday ? 'Inter_600SemiBold' : 'Inter_400Regular',
                  color: isSelected ? '#fff' : isToday ? colors.primary : colors.foreground 
                }}>{d}</Text>
              </View>
            </Pressable>
          )
        })}
      </View>
    </View>
  );
}
