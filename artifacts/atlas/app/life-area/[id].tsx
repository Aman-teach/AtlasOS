import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, TextInput, Modal, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { useDynamicMomentum } from '@/hooks/useDynamicMomentum';
import { Calendar } from 'react-native-calendars';
import type { Goal, Project, Task, LifeAreaName } from '@/types/atlas';

export default function LifeAreaDetailScreen() {
  const { id } = useLocalSearchParams();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { goals, projects, tasks, addGoal, addProject, completeTask, addTask, completeProject, completeGoal, updateGoal, deleteGoal } = useAtlas();
  const dynamicAreas = useDynamicMomentum();
  
  const area = dynamicAreas.find(a => a.id === id);
  const areaGoals = goals.filter(g => g.lifeAreaId === id && g.status !== 'completed');
  const completedGoals = goals.filter(g => g.lifeAreaId === id && g.status === 'completed');
  
  const activeProjects = projects.filter(p => p.lifeAreaId === id && p.status !== 'completed');
  const completedProjects = projects.filter(p => p.lifeAreaId === id && p.status === 'completed');

  const looseTasks = tasks.filter(t => t.lifeAreaId === id && !t.projectId && t.status !== 'done');
  
  // Modals state
  const [goalModalVisible, setGoalModalVisible] = useState(false);
  const [projectModalVisible, setProjectModalVisible] = useState(false);
  const [deleteGoalModalVisible, setDeleteGoalModalVisible] = useState(false);
  const [selectedGoalId, setSelectedGoalId] = useState<string | null>(null);
  const [goalToDelete, setGoalToDelete] = useState<Goal | null>(null);

  // Goal Form State
  const [goalTitle, setGoalTitle] = useState('');
  const [goalWhy, setGoalWhy] = useState('');
  const [goalTargetDate, setGoalTargetDate] = useState('');
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [goalType, setGoalType] = useState<'boolean' | 'numeric'>('boolean');
  const [goalNumericCurrent, setGoalNumericCurrent] = useState('0');
  const [goalNumericTarget, setGoalNumericTarget] = useState('100');
  const [goalNumericUnit, setGoalNumericUnit] = useState('');

  // Project Form State
  const [projTitle, setProjTitle] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDueDate, setProjDueDate] = useState('');
  const [showProjDatePicker, setShowProjDatePicker] = useState(false);

  if (!area) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
         <Pressable onPress={() => router.back()} style={{ padding: 16 }}>
            <Ionicons name="arrow-back" size={24} color={colors.foreground} />
         </Pressable>
         <Text style={{ color: colors.foreground, padding: 16 }}>Life Area not found.</Text>
      </View>
    );
  }

  // Helper to color
  const colorMap: Record<string, string> = {
    Business: colors.businessColor,
    Craft: colors.craftColor,
    Health: colors.healthColor,
    Mind: colors.mindColor,
    Learning: colors.learningColor,
  };
  const areaColor = colorMap[area.name] || colors.primary;

  const handleCreateGoal = async () => {
    if (!goalTitle.trim()) return;
    await addGoal({
      lifeAreaId: area.id,
      title: goalTitle,
      why: goalWhy,
      targetDate: goalTargetDate,
      status: 'active',
      type: goalType,
      numericCurrent: goalType === 'numeric' ? Number(goalNumericCurrent) : undefined,
      numericTarget: goalType === 'numeric' ? Number(goalNumericTarget) : undefined,
      numericUnit: goalType === 'numeric' ? goalNumericUnit : undefined,
    });
    setGoalModalVisible(false);
    setGoalTitle(''); setGoalWhy(''); setGoalTargetDate('');
    setGoalType('boolean'); setGoalNumericCurrent('0'); setGoalNumericTarget('100'); setGoalNumericUnit('');
  };

  const handleCreateProject = async () => {
    if (!projTitle.trim() || !selectedGoalId) return;
    await addProject({
      goalId: selectedGoalId,
      lifeAreaId: area.id,
      title: projTitle,
      description: projDesc,
      dueDate: projDueDate,
      status: 'active'
    });
    setProjectModalVisible(false);
    setProjTitle(''); setProjDesc(''); setProjDueDate(''); setSelectedGoalId(null);
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40, paddingHorizontal: 16 }}>
        {/* Header */}
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.mutedForeground} />
        </Pressable>
        
        <View style={{ marginTop: 16, marginBottom: 32 }}>
           <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
             <View style={[styles.iconWrap, { backgroundColor: areaColor + '18' }]}>
               <Ionicons name="briefcase-outline" size={24} color={areaColor} />
             </View>
             <View>
               <Text style={{ color: colors.foreground, fontSize: 32, fontFamily: 'Inter_700Bold' }}>{area.name}</Text>
               <Text style={{ color: areaColor, fontSize: 13, fontFamily: 'Inter_600SemiBold', marginTop: 2 }}>Level {area.level || 1}  •  {area.xp || 0} XP</Text>
             </View>
           </View>
           <Text style={{ color: colors.mutedForeground, marginTop: 12, fontSize: 15 }}>
             Momentum: {area.dynamicMomentum}%
           </Text>
        </View>

        {/* Goals Section */}
        <View style={styles.sectionHeader}>
           <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Goals</Text>
           <Pressable onPress={() => setGoalModalVisible(true)} style={[styles.addBtn, { backgroundColor: areaColor + '20' }]}>
              <Ionicons name="add" size={16} color={areaColor} />
              <Text style={{ color: areaColor, fontSize: 13, fontFamily: 'Inter_600SemiBold' }}>New Goal</Text>
           </Pressable>
        </View>

        <View style={{ gap: 16, marginTop: 16 }}>
          {areaGoals.length === 0 ? (
            <Text style={{ color: colors.mutedForeground }}>No goals defined for this area yet.</Text>
          ) : (
            areaGoals.map(goal => (
              <GoalCard key={goal.id} goal={goal} areaColor={areaColor} onAddProject={() => {
                setSelectedGoalId(goal.id);
                setProjectModalVisible(true);
              }} onAddTaskToProject={(projectId) => {
                router.push({ pathname: '/(tabs)/tasks/new', params: { projectId, lifeAreaId: area.id } });
              }} onDeleteGoal={() => {
                setGoalToDelete(goal);
                setDeleteGoalModalVisible(true);
              }} />
            ))
          )}
        </View>

        {/* Loose Tasks */}
        {looseTasks.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 40, marginBottom: 16 }]}>
               <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Loose Tasks</Text>
            </View>
            <View style={{ gap: 12 }}>
              {looseTasks.map(t => (
                <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, backgroundColor: colors.card, padding: 12, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.border }}>
                  <Pressable onPress={() => completeTask(t.id)} style={[styles.checkbox, { borderColor: colors.border }]}>
                    <Ionicons name="checkmark" size={16} color="transparent" />
                  </Pressable>
                  <Text style={{ color: colors.foreground, fontSize: 15 }}>{t.title}</Text>
                </View>
              ))}
            </View>
          </>
        )}
        {/* Done Section */}
        {(completedGoals.length > 0 || completedProjects.length > 0) && (
          <View style={{ marginTop: 40, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 32 }}>
             <Text style={[styles.sectionTitle, { color: colors.mutedForeground, marginBottom: 16 }]}>Completed</Text>
             <View style={{ gap: 12, opacity: 0.7 }}>
                {completedGoals.map(g => (
                  <View key={g.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Ionicons name="checkmark-circle" size={20} color={colors.craftColor} />
                    <Text style={{ color: colors.mutedForeground, fontSize: 15, textDecorationLine: 'line-through' }}>{g.title}</Text>
                  </View>
                ))}
                {completedProjects.map(p => (
                  <View key={p.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginLeft: completedGoals.length > 0 ? 12 : 0 }}>
                    <Ionicons name="checkmark" size={20} color={colors.mutedForeground} />
                    <Text style={{ color: colors.mutedForeground, fontSize: 14, textDecorationLine: 'line-through' }}>{p.title}</Text>
                  </View>
                ))}
             </View>
          </View>
        )}

      </ScrollView>

      {/* Goal Modal */}
      <Modal visible={goalModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalRoot, { backgroundColor: colors.background, paddingTop: insets.top + 20 }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Goal</Text>
            <Pressable onPress={() => setGoalModalVisible(false)}>
              <Ionicons name="close" size={24} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.modalBody}>
            <Text style={{ color: colors.foreground, marginBottom: 8, fontFamily: 'Inter_500Medium' }}>Goal Title</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]} placeholder="e.g. Hit $10k MRR" placeholderTextColor={colors.mutedForeground} value={goalTitle} onChangeText={setGoalTitle} />
            
            <View style={{ flexDirection: 'row', marginTop: 16, gap: 8 }}>
              <Pressable onPress={() => setGoalType('boolean')} style={[styles.typeBtn, { borderColor: colors.border }, goalType === 'boolean' && { backgroundColor: areaColor, borderColor: areaColor }]}>
                <Text style={{ color: goalType === 'boolean' ? '#000' : colors.foreground, fontFamily: 'Inter_500Medium' }}>Simple</Text>
              </Pressable>
              <Pressable onPress={() => setGoalType('numeric')} style={[styles.typeBtn, { borderColor: colors.border }, goalType === 'numeric' && { backgroundColor: areaColor, borderColor: areaColor }]}>
                <Text style={{ color: goalType === 'numeric' ? '#000' : colors.foreground, fontFamily: 'Inter_500Medium' }}>Numerical</Text>
              </Pressable>
            </View>

            {goalType === 'numeric' && (
              <View style={{ flexDirection: 'row', gap: 12, marginTop: 16 }}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, marginBottom: 8, fontFamily: 'Inter_500Medium', fontSize: 13 }}>Current</Text>
                  <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 10 }]} keyboardType="numeric" value={goalNumericCurrent} onChangeText={setGoalNumericCurrent} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, marginBottom: 8, fontFamily: 'Inter_500Medium', fontSize: 13 }}>Target</Text>
                  <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 10 }]} keyboardType="numeric" value={goalNumericTarget} onChangeText={setGoalNumericTarget} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.foreground, marginBottom: 8, fontFamily: 'Inter_500Medium', fontSize: 13 }}>Unit</Text>
                  <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 10 }]} placeholder="kg, $" placeholderTextColor={colors.mutedForeground} value={goalNumericUnit} onChangeText={setGoalNumericUnit} />
                </View>
              </View>
            )}
            
            <Text style={{ color: colors.foreground, marginBottom: 8, marginTop: 16, fontFamily: 'Inter_500Medium' }}>Target Date</Text>
            <Pressable 
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, justifyContent: 'center' }]}
              onPress={() => setShowDatePicker(true)}
            >
              <Text style={{ color: goalTargetDate ? colors.foreground : colors.mutedForeground, fontSize: 16 }}>
                {goalTargetDate || 'Select Date'}
              </Text>
            </Pressable>
            
            {showDatePicker ? (
              <View style={{ marginTop: 8, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <Calendar
                  current={goalTargetDate || new Date().toISOString().split('T')[0]}
                  onDayPress={(day: any) => {
                    setGoalTargetDate(day.dateString);
                    setShowDatePicker(false);
                  }}
                  theme={{
                    backgroundColor: colors.card,
                    calendarBackground: colors.card,
                    textSectionTitleColor: colors.mutedForeground,
                    selectedDayBackgroundColor: colors.primary,
                    selectedDayTextColor: '#000',
                    todayTextColor: colors.primary,
                    dayTextColor: colors.foreground,
                    textDisabledColor: colors.mutedForeground + '50',
                    monthTextColor: colors.foreground,
                    arrowColor: colors.foreground,
                  }}
                />
              </View>
            ) : null}

            <Text style={{ color: colors.foreground, marginBottom: 8, marginTop: 16, fontFamily: 'Inter_500Medium' }}>Why? (Motivation)</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 80 }]} placeholder="Why is this important?" placeholderTextColor={colors.mutedForeground} multiline value={goalWhy} onChangeText={setGoalWhy} />

            <Pressable onPress={handleCreateGoal} style={[styles.submitBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#000', fontFamily: 'Inter_600SemiBold' }}>Create Goal</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Project Modal */}
      <Modal visible={projectModalVisible} animationType="slide" presentationStyle="pageSheet">
        <View style={[styles.modalRoot, { backgroundColor: colors.background, paddingTop: insets.top + 20 }]}>
          <View style={styles.modalHeader}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Project</Text>
            <Pressable onPress={() => setProjectModalVisible(false)}>
              <Ionicons name="close" size={24} color={colors.mutedForeground} />
            </Pressable>
          </View>
          <View style={styles.modalBody}>
            <Text style={{ color: colors.foreground, marginBottom: 8, fontFamily: 'Inter_500Medium' }}>Project Title</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]} placeholder="e.g. Launch Marketing Campaign" placeholderTextColor={colors.mutedForeground} value={projTitle} onChangeText={setProjTitle} />

            <Text style={{ color: colors.foreground, marginBottom: 8, marginTop: 16, fontFamily: 'Inter_500Medium' }}>Due Date</Text>
            <Pressable 
              style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, justifyContent: 'center' }]}
              onPress={() => setShowProjDatePicker(true)}
            >
              <Text style={{ color: projDueDate ? colors.foreground : colors.mutedForeground, fontSize: 16 }}>
                {projDueDate || 'Select Deadline'}
              </Text>
            </Pressable>
            
            {showProjDatePicker ? (
              <View style={{ marginTop: 8, borderRadius: 12, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
                <Calendar
                  current={projDueDate || new Date().toISOString().split('T')[0]}
                  onDayPress={(day: any) => {
                    setProjDueDate(day.dateString);
                    setShowProjDatePicker(false);
                  }}
                  theme={{
                    backgroundColor: colors.card,
                    calendarBackground: colors.card,
                    textSectionTitleColor: colors.mutedForeground,
                    selectedDayBackgroundColor: colors.primary,
                    selectedDayTextColor: '#000',
                    todayTextColor: colors.primary,
                    dayTextColor: colors.foreground,
                    textDisabledColor: colors.mutedForeground + '50',
                    monthTextColor: colors.foreground,
                    arrowColor: colors.foreground,
                  }}
                />
              </View>
            ) : null}

            <Text style={{ color: colors.foreground, marginBottom: 8, marginTop: 16, fontFamily: 'Inter_500Medium' }}>Description</Text>
            <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 80 }]} placeholder="Project scope..." placeholderTextColor={colors.mutedForeground} multiline value={projDesc} onChangeText={setProjDesc} />

            <Pressable onPress={handleCreateProject} style={[styles.submitBtn, { backgroundColor: colors.primary }]}>
              <Text style={{ color: '#000', fontFamily: 'Inter_600SemiBold' }}>Create Project</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      {/* Delete Goal Modal */}
      <Modal visible={deleteGoalModalVisible} animationType="fade" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '85%', backgroundColor: colors.card, borderRadius: 16, padding: 24, borderWidth: 1, borderColor: colors.border }}>
             <View style={{ alignItems: 'center', marginBottom: 16 }}>
                <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.primary + '15', alignItems: 'center', justifyContent: 'center', marginBottom: 12 }}>
                   <Ionicons name="trash-outline" size={24} color={colors.primary} />
                </View>
                <Text style={{ color: colors.foreground, fontSize: 20, fontFamily: 'Inter_600SemiBold', textAlign: 'center' }}>Delete Goal</Text>
             </View>
             <Text style={{ color: colors.mutedForeground, fontSize: 15, textAlign: 'center', marginBottom: 24, lineHeight: 22 }}>
               Are you sure you want to delete "{goalToDelete?.title}"? This action cannot be undone and will also delete any projects linked to this goal.
             </Text>
             <View style={{ flexDirection: 'row', gap: 12 }}>
                <Pressable onPress={() => { setDeleteGoalModalVisible(false); setGoalToDelete(null); }} style={{ flex: 1, padding: 14, borderRadius: 8, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
                   <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={async () => {
                   if (goalToDelete) {
                      await deleteGoal(goalToDelete.id);
                      setDeleteGoalModalVisible(false);
                      setGoalToDelete(null);
                   }
                }} style={{ flex: 1, padding: 14, borderRadius: 8, backgroundColor: colors.primary, alignItems: 'center' }}>
                   <Text style={{ color: '#000', fontFamily: 'Inter_600SemiBold' }}>Delete</Text>
                </Pressable>
             </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

// Child Components
function GoalCard({ goal, areaColor, onAddProject, onAddTaskToProject, onDeleteGoal }: { goal: Goal, areaColor: string, onAddProject: () => void, onAddTaskToProject: (id: string) => void, onDeleteGoal: () => void }) {
  const colors = useColors();
  const { projects, completeGoal, updateGoal } = useAtlas();
  const [updateVal, setUpdateVal] = useState(goal.numericCurrent?.toString() || '0');
  
  const goalProjects = projects.filter(p => p.goalId === goal.id && p.status !== 'completed');
  
  const isNumeric = goal.type === 'numeric';
  const progress = isNumeric && goal.numericTarget ? Math.min(100, Math.max(0, ((goal.numericCurrent || 0) / goal.numericTarget) * 100)) : 0;

  const handleUpdateNumeric = async () => {
    const val = Number(updateVal);
    if (isNaN(val)) return;
    if (goal.numericTarget && val >= goal.numericTarget) {
       await completeGoal(goal.id);
    } else {
       await updateGoal(goal.id, { numericCurrent: val });
    }
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
       <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
         <View style={{ flex: 1, paddingRight: 12 }}>
           <Text style={{ color: colors.foreground, fontSize: 18, fontFamily: 'Inter_600SemiBold' }}>{goal.title}</Text>
           {goal.targetDate && (
             <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 4 }}>Target: {goal.targetDate}</Text>
           )}
         </View>
         <View style={{ flexDirection: 'row', gap: 8 }}>
           {!isNumeric && (
             <Pressable onPress={() => completeGoal(goal.id)} style={[styles.completeBtn, { borderColor: areaColor }]}>
               <Ionicons name="checkmark" size={16} color={areaColor} />
             </Pressable>
           )}
           <Pressable onPress={onAddProject} style={{ padding: 4 }}>
             <Ionicons name="add-circle-outline" size={20} color={colors.mutedForeground} />
           </Pressable>
           <Pressable onPress={onDeleteGoal} style={{ padding: 4 }}>
             <Ionicons name="trash-outline" size={20} color={colors.mutedForeground} />
           </Pressable>
         </View>
       </View>
       
       {isNumeric && (
         <View style={{ marginTop: 16, backgroundColor: colors.background, padding: 12, borderRadius: 8 }}>
           <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
             <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Progress</Text>
             <Text style={{ color: colors.foreground, fontSize: 13, fontFamily: 'Inter_600SemiBold' }}>
               {goal.numericCurrent || 0} / {goal.numericTarget} {goal.numericUnit}
             </Text>
           </View>
           <View style={{ height: 6, backgroundColor: colors.border, borderRadius: 3, overflow: 'hidden' }}>
             <View style={{ height: '100%', width: `${progress}%`, backgroundColor: areaColor }} />
           </View>
           <View style={{ flexDirection: 'row', marginTop: 12, gap: 8 }}>
             <TextInput style={[styles.input, { flex: 1, padding: 8, fontSize: 14, backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]} keyboardType="numeric" value={updateVal} onChangeText={setUpdateVal} />
             <Pressable onPress={handleUpdateNumeric} style={{ backgroundColor: areaColor + '20', paddingHorizontal: 12, justifyContent: 'center', borderRadius: 6 }}>
               <Text style={{ color: areaColor, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Update</Text>
             </Pressable>
           </View>
         </View>
       )}
       
       <View style={{ marginTop: 16, gap: 12 }}>
         {goalProjects.length === 0 ? (
           <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>No projects for this goal.</Text>
         ) : (
           goalProjects.map(proj => (
             <ProjectCard key={proj.id} project={proj} areaColor={areaColor} onAddTask={() => onAddTaskToProject(proj.id)} />
           ))
         )}
       </View>
    </View>
  );
}

function ProjectCard({ project, areaColor, onAddTask }: { project: Project, areaColor: string, onAddTask: () => void }) {
  const colors = useColors();
  const { tasks, completeTask, completeProject } = useAtlas();
  
  const projectTasks = tasks.filter(t => t.projectId === project.id && t.status !== 'done');
  
  const handleCompleteProject = () => {
    if (projectTasks.length > 0) {
      alert("You cannot complete this project because it still has active tasks. Finish or delete them first.");
      return;
    }
    completeProject(project.id);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.border, padding: 12 }]}>
       <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
         <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: 'Inter_600SemiBold' }}>{project.title}</Text>
         <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
           {project.dueDate && (
             <Text style={{ color: colors.mutedForeground, fontSize: 11 }}>Due: {project.dueDate}</Text>
           )}
           <Pressable onPress={handleCompleteProject} style={[styles.completeBtn, { padding: 4, opacity: projectTasks.length > 0 ? 0.3 : 1 }]}>
             <Ionicons name="checkmark-done" size={18} color={areaColor} />
           </Pressable>
           <Pressable onPress={onAddTask} style={{ padding: 4, marginRight: -4 }}>
             <Ionicons name="add-circle-outline" size={18} color={colors.mutedForeground} />
           </Pressable>
         </View>
       </View>
       <View style={{ marginTop: 12, gap: 10 }}>
         {projectTasks.length === 0 ? (
           <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>No active tasks.</Text>
         ) : (
           projectTasks.map(t => (
             <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                <Pressable onPress={() => completeTask(t.id)} style={[styles.checkbox, { borderColor: colors.border }]}>
                  <Ionicons name="checkmark" size={16} color="transparent" />
                </Pressable>
                <Text style={{ color: colors.foreground, fontSize: 14 }}>{t.title}</Text>
             </View>
           ))
         )}
       </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backBtn: { width: 40, height: 40, justifyContent: 'center' },
  iconWrap: { width: 48, height: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  sectionTitle: { fontSize: 20, fontFamily: 'Inter_600SemiBold' },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  card: { padding: 16, borderRadius: 12, borderWidth: StyleSheet.hairlineWidth },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  modalRoot: { flex: 1 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingBottom: 16, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#333' },
  modalTitle: { fontSize: 20, fontFamily: 'Inter_600SemiBold' },
  modalBody: { padding: 20 },
  input: { borderWidth: 1, borderRadius: 8, padding: 12, fontSize: 16, fontFamily: 'Inter_400Regular' },
  submitBtn: { padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 32 },
  typeBtn: { flex: 1, padding: 10, borderRadius: 8, borderWidth: 1, alignItems: 'center' },
  completeBtn: { width: 28, height: 28, borderRadius: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
