import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Alert, Modal, TouchableWithoutFeedback } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';

export default function PlanScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { goals, projects, addGoal, addProject, addTask, lifeAreas, deleteGoal, deleteProject } = useAtlas();

  const [itemToDelete, setItemToDelete] = useState<{type: 'goal'|'project', id: string, name: string} | null>(null);
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalLifeAreaId, setNewGoalLifeAreaId] = useState<string>(lifeAreas[0]?.id || '');
  const [newProjectTitle, setNewProjectTitle] = useState<{ [goalId: string]: string }>({});
  const [newTaskTitle, setNewTaskTitle] = useState<{ [projectId: string]: string }>({});

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  
  const activeGoals = goals.filter(g => g.status === 'active');
  const activeProjects = projects.filter(p => p.status === 'active');

  const handleAddGoal = async () => {
    if (!newGoalTitle.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await addGoal({
      title: newGoalTitle.trim(),
      lifeAreaId: newGoalLifeAreaId || lifeAreas[0]?.id, // Use selected life area
      status: 'active',
      type: 'boolean'
    });
    setNewGoalTitle('');
  };

  const handleAddProject = async (goalId: string) => {
    const title = newProjectTitle[goalId];
    if (!title?.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const goal = goals.find(g => g.id === goalId);
    await addProject({
      title: title.trim(),
      goalId,
      lifeAreaId: goal?.lifeAreaId,
      status: 'active'
    });
    setNewProjectTitle(prev => ({ ...prev, [goalId]: '' }));
  };

  // Removed handleAddTask to use global task modal

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Planning Ritual</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100 }} showsVerticalScrollIndicator={false}>
        <Text style={[styles.subText, { color: colors.mutedForeground }]}>
          Break down your macro goals into actionable projects and tasks for this week.
        </Text>

        {activeGoals.map(goal => {
          const goalProjects = activeProjects.filter(p => p.goalId === goal.id);
          const lifeArea = lifeAreas.find(la => la.id === goal.lifeAreaId);
          const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;
          
          return (
            <View key={goal.id} style={[styles.goalSection, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.goalHeader}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                  <Ionicons name="flag" size={18} color={laColor} />
                  <Text style={[styles.goalTitle, { color: colors.foreground }]}>{goal.title}</Text>
                  {lifeArea && (
                     <View style={[styles.laTag, { backgroundColor: laColor + '20' }]}>
                        <Text style={[styles.laTagText, { color: laColor }]}>{lifeArea.name}</Text>
                     </View>
                  )}
                </View>
                <Pressable onPress={() => {
                  setItemToDelete({ type: 'goal', id: goal.id, name: goal.title });
                }} hitSlop={10}>
                  <Ionicons name="trash-outline" size={16} color={colors.mutedForeground} />
                </Pressable>
              </View>

              <View style={styles.projectsList}>
                {goalProjects.map(project => (
                  <View key={project.id} style={[styles.projectSection, { borderLeftColor: colors.border }]}>
                    <View style={styles.projectHeader}>
                      <Pressable 
                        onPress={() => router.push(`/project/${project.id}`)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}
                      >
                        <Ionicons name="folder-open" size={16} color={colors.businessColor} />
                        <Text style={[styles.projectTitle, { color: colors.foreground }]}>{project.title}</Text>
                      </Pressable>
                      <Pressable onPress={() => {
                        setItemToDelete({ type: 'project', id: project.id, name: project.title });
                      }} hitSlop={10} style={{ padding: 4 }}>
                        <Ionicons name="close-circle-outline" size={16} color={colors.mutedForeground} />
                      </Pressable>
                    </View>

                    <Pressable 
                       style={styles.taskInputRow}
                       onPress={() => {
                         router.push({
                           pathname: '/(tabs)/tasks/new',
                           params: { projectId: project.id, lifeAreaId: project.lifeAreaId }
                         });
                       }}
                    >
                      <Ionicons name="add-circle-outline" size={20} color={colors.mutedForeground} />
                      <Text style={[styles.taskInput, { color: colors.mutedForeground, marginTop: 4 }]}>
                        Add a task for today...
                      </Text>
                    </Pressable>
                  </View>
                ))}

                <View style={[styles.addProjectRow, { borderLeftColor: colors.border }]}>
                  <TextInput 
                    placeholder="New Project..."
                    placeholderTextColor={colors.mutedForeground}
                    style={[styles.projectInput, { color: colors.foreground }]}
                    value={newProjectTitle[goal.id] || ''}
                    onChangeText={(txt) => setNewProjectTitle(prev => ({ ...prev, [goal.id]: txt }))}
                    onSubmitEditing={() => handleAddProject(goal.id)}
                    returnKeyType="done"
                  />
                </View>
              </View>
            </View>
          );
        })}

        <View style={[styles.addGoalCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
           <TextInput 
              placeholder="Define a new Macro Goal..."
              placeholderTextColor={colors.mutedForeground}
              style={[styles.goalInput, { color: colors.foreground }]}
              value={newGoalTitle}
              onChangeText={setNewGoalTitle}
              onSubmitEditing={handleAddGoal}
              returnKeyType="done"
           />
           <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 12, marginHorizontal: -4 }}>
             {lifeAreas.map(la => {
               const color = getAreaColor(la.name, colors);
               const isSelected = newGoalLifeAreaId === la.id;
               return (
                 <Pressable 
                   key={la.id} 
                   onPress={() => setNewGoalLifeAreaId(la.id)}
                   style={[styles.laSelectChip, isSelected && { backgroundColor: color }, !isSelected && { borderColor: colors.border, borderWidth: 1 }]}
                 >
                   <Text style={[styles.laSelectText, { color: isSelected ? '#fff' : colors.mutedForeground }]}>{la.name}</Text>
                 </Pressable>
               )
             })}
           </ScrollView>
        </View>

      </ScrollView>

      {/* Delete Confirmation Modal */}
      <Modal visible={!!itemToDelete} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setItemToDelete(null)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.modalIconBox, { backgroundColor: colors.destructive + '15' }]}>
                  <Ionicons name="warning" size={24} color={colors.destructive} />
                </View>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Delete {itemToDelete?.type === 'goal' ? 'Goal' : 'Project'}</Text>
                <Text style={[styles.modalText, { color: colors.mutedForeground }]}>
                  Are you sure you want to delete "{itemToDelete?.name}"? 
                  {itemToDelete?.type === 'goal' 
                    ? ' This will permanently delete all projects and tasks under it.' 
                    : ' This will permanently delete all tasks under it.'}
                </Text>
                <View style={styles.modalActions}>
                  <Pressable onPress={() => setItemToDelete(null)} style={[styles.modalBtn, { backgroundColor: colors.border }]}>
                    <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
                  </Pressable>
                  <Pressable onPress={() => {
                    if (itemToDelete?.type === 'goal') deleteGoal(itemToDelete.id);
                    if (itemToDelete?.type === 'project') deleteProject(itemToDelete.id);
                    setItemToDelete(null);
                  }} style={[styles.modalBtn, { backgroundColor: colors.destructive }]}>
                    <Text style={[styles.modalBtnText, { color: '#fff' }]}>Delete</Text>
                  </Pressable>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>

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
  headerTitle: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  subText: { fontSize: 14, fontFamily: 'Inter_400Regular', marginBottom: 24, lineHeight: 22 },
  goalSection: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
    marginBottom: 20,
    gap: 16,
  },
  goalHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  goalTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold' },
  projectsList: { paddingLeft: 8, gap: 16 },
  projectSection: {
    paddingLeft: 16,
    borderLeftWidth: 2,
    gap: 12,
  },
  projectHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  projectTitle: { fontSize: 16, fontFamily: 'Inter_500Medium' },
  taskInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingLeft: 8,
  },
  taskInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 8,
  },
  addProjectRow: {
    paddingLeft: 16,
    borderLeftWidth: 2,
    marginTop: 4,
  },
  projectInput: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    paddingVertical: 8,
  },
  addGoalCard: {
    borderRadius: 16,
    borderWidth: 1,
    borderStyle: 'dashed',
    padding: 16,
    marginTop: 8,
  },
  goalInput: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  laSelectChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    marginHorizontal: 4,
  },
  laSelectText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  laTag: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    marginLeft: 6,
  },
  laTagText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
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
    maxWidth: 400,
    borderRadius: 20,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
    gap: 12,
  },
  modalIconBox: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
  },
  modalText: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 16,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  }
});
