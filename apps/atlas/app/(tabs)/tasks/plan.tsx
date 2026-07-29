import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, TextInput, Platform, Modal, TouchableWithoutFeedback, KeyboardAvoidingView } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FolderOpen, Plus, MoreHorizontal, Trash2, LayoutGrid, Circle, CheckCircle2, Target, Briefcase, ArrowLeft } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import { UI, Fonts } from '@/constants/theme';
import { AnimatedPressable } from '@/components/AnimatedPressable';

export default function ProjectsDashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { goals, projects, tasks, addGoal, addProject, deleteGoal, deleteProject, lifeAreas } = useAtlas();

  const [itemToDelete, setItemToDelete] = useState<{type: 'goal'|'project', id: string, name: string} | null>(null);
  
  const [newGoalTitle, setNewGoalTitle] = useState('');
  const [newGoalLifeAreaId, setNewGoalLifeAreaId] = useState<string>(lifeAreas[0]?.id || '');
  const [newProjectTitle, setNewProjectTitle] = useState<{ [goalId: string]: string }>({});
  const [focusedGoalId, setFocusedGoalId] = useState<string | null>(null);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  
  const activeGoals = goals.filter(g => g.status === 'active');
  const activeProjects = projects.filter(p => 
    p.status === 'active' || 
    p.status === 'in_progress' || 
    p.status === 'planning' || 
    p.status === 'blocked' || 
    p.status === 'on_hold'
  );
  const completedProjects = projects.filter(p => p.status === 'completed');

  const handleAddGoal = async () => {
    if (!newGoalTitle.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    await addGoal({
      title: newGoalTitle.trim(),
      lifeAreaId: newGoalLifeAreaId || lifeAreas[0]?.id,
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

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{ padding: 24, paddingBottom: 120, alignItems: 'center' }} showsVerticalScrollIndicator={false}>
          
          <View style={{ width: '100%', maxWidth: 1000, gap: 48 }}>

          {/* Massive Page Header */}
          <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: Platform.OS === 'web' ? 0 : topPad }}>
            <Pressable onPress={() => router.back()} style={[styles.backBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]} hitSlop={10}>
              <ArrowLeft size={20} color={colors.foreground} />
            </Pressable>
            <View style={{ flex: 1, alignItems: 'center', marginRight: 44 }}>
              <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 32, textAlign: 'center', letterSpacing: -0.5 }}>
                Projects
              </Text>
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 16, marginTop: 4 }}>
                Manage your initiatives and tasks
              </Text>
            </View>
          </View>
          
          {/* Define a new Macro Goal */}
          <View style={[styles.newGoalContainer, { borderColor: colors.border }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }}>
              <Target size={24} color={colors.foreground} />
              <Text style={[styles.newGoalLabel, { color: colors.foreground }]}>Define a Macro Goal</Text>
            </View>
            <TextInput 
              placeholder="What's your overarching goal?"
              placeholderTextColor={colors.mutedForeground}
              style={[styles.newGoalInput, { color: colors.foreground, backgroundColor: colors.background, borderColor: colors.border }]}
              value={newGoalTitle}
              onChangeText={setNewGoalTitle}
              onSubmitEditing={handleAddGoal}
              returnKeyType="done"
            />
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 16, marginHorizontal: -4 }}>
              {lifeAreas.map(la => {
                const color = getAreaColor(la.name, colors);
                const isSelected = newGoalLifeAreaId === la.id;
                return (
                  <Pressable 
                    key={la.id} 
                    onPress={() => setNewGoalLifeAreaId(la.id)}
                    style={[
                      styles.laSelectChip, 
                      isSelected ? { backgroundColor: color, shadowColor: color, shadowOpacity: 0.4, shadowRadius: 8, shadowOffset: { width: 0, height: 4 }, elevation: 4 } 
                      : { backgroundColor: color + '15' }
                    ]}
                  >
                    <Text style={[styles.laSelectText, { color: isSelected ? '#fff' : color }]}>{la.name}</Text>
                  </Pressable>
                )
              })}
            </ScrollView>
          </View>

          {activeGoals.map(goal => {
            const goalProjects = activeProjects.filter(p => p.goalId === goal.id);
            const lifeArea = lifeAreas.find(la => la.id === goal.lifeAreaId);
            const laColor = lifeArea ? getAreaColor(lifeArea.name, colors) : colors.primary;
            
            return (
              <View key={goal.id} style={[styles.swimlane, { backgroundColor: colors.card, borderColor: colors.border }]}>
                
                {/* Macro Goal Header */}
                <View style={[styles.swimlaneHeader]}>
                  <View style={{ flex: 1 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
                      <View style={{ backgroundColor: laColor + '15', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                        <Target size={12} color={laColor} />
                        <Text style={[styles.swimlaneLabel, { color: laColor }]}>MACRO GOAL</Text>
                      </View>
                    </View>
                    <Text style={[styles.swimlaneTitle, { color: colors.foreground }]}>{goal.title}</Text>
                  </View>
                  <Pressable onPress={() => setItemToDelete({ type: 'goal', id: goal.id, name: goal.title })} hitSlop={10} style={{ padding: 8, marginTop: 12 }}>
                    <MoreHorizontal size={20} color={colors.mutedForeground} />
                  </Pressable>
                </View>

                {/* Projects Grid */}
                <View style={styles.projectsContainer}>
                  {goalProjects.map(project => {
                    const projectTasks = tasks.filter(t => t.projectId === project.id && t.status !== 'done');
                    
                    return (
                        <AnimatedPressable 
                          key={project.id}
                          onPress={() => router.push(`/project/${project.id}`)}
                          style={[styles.projectCard, { backgroundColor: laColor + '15', borderColor: laColor + '40' }]}
                          scaleTo={0.98}
                        >
                        <View style={styles.projectHeader}>
                          <View style={{ flexDirection: 'row', gap: 12, alignItems: 'flex-start', flex: 1 }}>
                            <FolderOpen size={20} color={laColor} style={{ marginTop: 2 }} />
                            <View style={{ flex: 1 }}>
                              <Text style={[styles.projectTitle, { color: colors.foreground }]}>{project.title}</Text>
                              {project.dueDate && (
                                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
                                  <Text style={[styles.projectDueDate, { color: laColor }]}>Due {new Date(project.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
                                </View>
                              )}
                            </View>
                          </View>
                          <Pressable onPress={() => setItemToDelete({ type: 'project', id: project.id, name: project.title })} hitSlop={15} style={{ paddingLeft: 12 }}>
                            <Trash2 size={16} color={colors.mutedForeground} />
                          </Pressable>
                        </View>

                        {/* Task Progress Pill */}
                        {projectTasks.length > 0 && (
                          <View style={{ marginTop: 16, flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12, alignSelf: 'flex-start', borderWidth: 1, borderColor: laColor + '40' }}>
                            <Circle size={10} color={laColor} />
                            <Text style={{ fontSize: 13, fontFamily: Fonts.Body.semiBold, color: colors.foreground }}>{projectTasks.length} active task{projectTasks.length === 1 ? '' : 's'}</Text>
                          </View>
                        )}

                        <Pressable 
                          style={({ pressed }) => [styles.addTaskBtn, pressed && { opacity: 0.7 }]}
                          onPress={() => router.push({ pathname: '/new-task', params: { projectId: project.id, lifeAreaId: project.lifeAreaId } })}
                        >
                          <Plus size={16} color={laColor} />
                          <Text style={[styles.addTaskText, { color: laColor }]}>Add task</Text>
                        </Pressable>
                      </AnimatedPressable>
                    );
                  })}

                  {/* Add Project Bento Card */}
                  <View style={[styles.addProjectInputBox, { 
                    borderColor: focusedGoalId === goal.id ? colors.primary : colors.border, 
                    backgroundColor: focusedGoalId === goal.id ? colors.primary + '05' : 'transparent',
                    borderStyle: focusedGoalId === goal.id ? 'solid' : 'dashed',
                  }]}>
                    <Plus size={20} color={focusedGoalId === goal.id ? colors.primary : colors.mutedForeground} />
                    <TextInput 
                      placeholder="Add new project..."
                      placeholderTextColor={colors.mutedForeground}
                      style={[styles.addProjectInput, { color: colors.foreground }]}
                      value={newProjectTitle[goal.id] || ''}
                      onChangeText={(txt) => setNewProjectTitle(prev => ({ ...prev, [goal.id]: txt }))}
                      onSubmitEditing={() => handleAddProject(goal.id)}
                      onFocus={() => setFocusedGoalId(goal.id)}
                      onBlur={() => setFocusedGoalId(null)}
                      returnKeyType="done"
                    />
                  </View>
                </View>

              </View>
            );
          })}
          
          </View>

        </ScrollView>
      </KeyboardAvoidingView>

      {/* Delete Modal */}
      <Modal visible={!!itemToDelete} transparent animationType="fade">
        <TouchableWithoutFeedback onPress={() => setItemToDelete(null)}>
          <View style={styles.modalOverlay}>
            <TouchableWithoutFeedback>
              <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.modalIconBox, { backgroundColor: colors.destructive + '15' }]}>
                  <Trash2 size={24} color={colors.destructive} />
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
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: 'center',
    alignItems: 'center',
  },
  
  swimlane: {
    borderRadius: 32,
    padding: 32,
    borderWidth: 1,
    marginBottom: 8,
  },
  swimlaneHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    marginBottom: 20,
  },
  swimlaneLabel: { fontSize: 12, fontFamily: Fonts.Heading.bold, letterSpacing: 1 },
  swimlaneTitle: { fontSize: 22, fontFamily: Fonts.Heading.semiBold, lineHeight: 30, paddingRight: 16 },
  
  projectsContainer: {
    gap: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  projectCard: {
    padding: 20,
    borderRadius: 24,
    borderWidth: 1,
    width: 320,
    flex: 1,
    minWidth: 320,
    maxWidth: 400,
  },
  projectHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
  },
  projectTitle: {
    fontSize: 16,
    fontFamily: Fonts.Heading.semiBold,
    lineHeight: 22,
  },
  projectDueDate: {
    fontSize: 13,
    fontFamily: Fonts.Heading.medium,
  },
  
  taskPreviewContainer: {
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#00000015',
    gap: 10,
  },
  taskPreviewRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  taskPreviewText: {
    fontSize: 13,
    fontFamily: Fonts.Body.regular,
    flex: 1,
  },
  taskMoreText: {
    fontSize: 12,
    fontFamily: Fonts.Body.medium,
    marginTop: 4,
    marginLeft: 20,
  },
  
  addTaskBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 16,
    paddingVertical: 8,
    alignSelf: 'flex-start',
  },
  addTaskText: {
    fontSize: 14,
    fontFamily: Fonts.Heading.medium,
  },
  
  addProjectInputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 20,
    paddingVertical: 16,
    borderRadius: 20,
    borderWidth: 1,
    borderStyle: 'dashed',
    width: 320,
    flex: 1,
    minWidth: 320,
    maxWidth: 400,
  },
  addProjectInput: {
    flex: 1,
    fontSize: 15,
    fontFamily: Fonts.Body.regular,
    // @ts-ignore web only
    outlineStyle: 'none',
  },
  
  newGoalContainer: {
    marginBottom: 8,
    paddingBottom: 24,
    borderBottomWidth: 1,
  },
  newGoalLabel: {
    fontSize: 22,
    fontFamily: Fonts.Heading.bold,
  },
  newGoalInput: {
    height: 64,
    borderRadius: 16,
    borderWidth: 1,
    paddingHorizontal: 20,
    fontSize: 18,
    fontFamily: Fonts.Body.regular,
    // @ts-ignore web only
    outlineStyle: 'none',
  },
  laSelectChip: {
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 24,
    marginHorizontal: 6,
  },
  laSelectText: {
    fontSize: 15,
    fontFamily: Fonts.Heading.semiBold,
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
    fontFamily: Fonts.Heading.bold,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 15,
    fontFamily: Fonts.Body.regular,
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
    fontFamily: Fonts.Heading.semiBold,
  }
});
