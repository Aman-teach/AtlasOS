import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TextInput, ScrollView, Pressable, Platform, Alert } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';

export default function ProjectDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { projects, updateProject, tasks, completeTask, addTask, lifeAreas, goals } = useAtlas();

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  
  const project = projects.find(p => p.id === id);
  const projectTasks = tasks.filter(t => t.projectId === id);
  
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');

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

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Project</Text>
        <Pressable onPress={handleSave} hitSlop={10} style={{ marginLeft: 'auto' }}>
          <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Save</Text>
        </Pressable>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        
        {/* Title */}
        <TextInput 
          value={title}
          onChangeText={setTitle}
          style={[styles.titleInput, { color: colors.foreground }]}
          placeholder="Project Title"
          placeholderTextColor={colors.mutedForeground}
          multiline
          onBlur={handleSave}
        />

        {/* Metadata Badges */}
        <View style={styles.badgesRow}>
          {lifeArea && (
            <View style={[styles.badge, { backgroundColor: laColor + '20' }]}>
              <Ionicons name="leaf" size={12} color={laColor} />
              <Text style={[styles.badgeText, { color: laColor }]}>{lifeArea.name}</Text>
            </View>
          )}
          {parentGoal && (
            <View style={[styles.badge, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
              <Ionicons name="flag" size={12} color={colors.foreground} />
              <Text style={[styles.badgeText, { color: colors.foreground }]} numberOfLines={1}>{parentGoal.title}</Text>
            </View>
          )}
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
          <View style={styles.fieldRow}>
            <Ionicons name="calendar-outline" size={20} color={colors.mutedForeground} style={{ width: 24 }} />
            <TextInput 
              value={dueDate}
              onChangeText={setDueDate}
              placeholder="Due Date (YYYY-MM-DD)"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.fieldInput, { color: colors.foreground }]}
              onBlur={handleSave}
            />
          </View>
          <View style={[styles.divider, { backgroundColor: colors.border }]} />
          <View style={[styles.fieldRow, { alignItems: 'flex-start' }]}>
            <Ionicons name="document-text-outline" size={20} color={colors.mutedForeground} style={{ width: 24, marginTop: 2 }} />
            <TextInput 
              value={description}
              onChangeText={setDescription}
              placeholder="Add project description or notes..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.fieldInput, { color: colors.foreground, minHeight: 80 }]}
              multiline
              onBlur={handleSave}
            />
          </View>
        </View>

        {/* Tasks Section */}
        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Tasks</Text>
          
          <Pressable 
            style={[styles.taskInputCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => {
              router.push({
                pathname: '/(tabs)/tasks/new',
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
  headerTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 },
  titleInput: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    marginBottom: 16,
  },
  badgesRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: 24,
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
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  progressContainer: { marginBottom: 24, gap: 8 },
  progressHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  progressLabel: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  progressPercent: { fontSize: 14, fontFamily: 'Inter_500Medium' },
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
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
  },
  section: { gap: 12 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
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
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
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
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
});
