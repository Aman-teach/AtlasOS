import React, { useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, TextInput, Modal, Platform, KeyboardAvoidingView, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { useDynamicMomentum } from '@/hooks/useDynamicMomentum';
import { Calendar } from 'react-native-calendars';
import { LinearGradient } from 'expo-linear-gradient';
import { TaskCard } from '@/components/tasks/TaskCard';
import type { Goal, Project, Task, LifeAreaName } from '@/types/atlas';
import * as Haptics from 'expo-haptics';

export default function LifeAreaDetailScreen() {
  const { id } = useLocalSearchParams();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { goals, projects, tasks, addGoal, addProject, completeTask, deleteTask, addTask, completeProject, completeGoal, updateGoal, deleteGoal, tags } = useAtlas();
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

  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 750;

  const content = (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <LinearGradient 
        colors={[areaColor + '20', colors.background]} 
        style={{ paddingTop: (Platform.OS === 'web' && isWide) ? 24 : insets.top + 16, paddingBottom: 24, paddingHorizontal: 20 }}
      >
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={15}>
          <Ionicons name="arrow-back" size={26} color={colors.foreground} />
        </Pressable>
        
        <View style={{ marginTop: 24, flexDirection: 'row', alignItems: 'center', gap: 16 }}>
           <View style={[styles.iconWrap, { backgroundColor: areaColor + '15', borderColor: areaColor + '30', borderWidth: 1 }]}>
             <Ionicons name="briefcase" size={32} color={areaColor} />
           </View>
           <View style={{ flex: 1 }}>
             <Text style={{ color: colors.foreground, fontSize: 34, fontFamily: 'Inter_700Bold', letterSpacing: -0.5 }}>{area.name}</Text>
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 }}>
               <View style={{ backgroundColor: areaColor + '20', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12 }}>
                 <Text style={{ color: areaColor, fontSize: 13, fontFamily: 'Inter_600SemiBold' }}>Level {area.level || 1}</Text>
               </View>
               <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: 'Inter_500Medium' }}>{area.xp || 0} XP</Text>
             </View>
           </View>
        </View>

        <View style={{ marginTop: 32 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
            <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: 'Inter_600SemiBold' }}>Momentum</Text>
            <Text style={{ color: areaColor, fontSize: 15, fontFamily: 'Inter_700Bold' }}>{area.dynamicMomentum}%</Text>
          </View>
          <View style={{ height: 10, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden' }}>
            <View style={{ height: '100%', width: `${area.dynamicMomentum}%`, backgroundColor: areaColor, borderRadius: 5 }} />
          </View>
        </View>
      </LinearGradient>

      <ScrollView 
        contentContainerStyle={{ paddingBottom: insets.bottom + 60, paddingHorizontal: 20 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Goals Section */}
        <View style={styles.sectionHeader}>
           <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Active Goals</Text>
           <Pressable onPress={() => setGoalModalVisible(true)} style={[styles.addBtn, { backgroundColor: areaColor }]}>
              <Ionicons name="add" size={16} color="#FFF" />
              <Text style={{ color: '#FFF', fontSize: 13, fontFamily: 'Inter_600SemiBold' }}>New Goal</Text>
           </Pressable>
        </View>

        <View style={{ gap: 16, marginTop: 16 }}>
          {areaGoals.length === 0 ? (
            <View style={[styles.emptyState, { borderColor: colors.border, backgroundColor: colors.card }]}>
               <Ionicons name="flag-outline" size={32} color={colors.mutedForeground} style={{ marginBottom: 12 }} />
               <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_600SemiBold' }}>No goals yet</Text>
               <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 4 }}>Set your first goal to start building momentum.</Text>
            </View>
          ) : (
            areaGoals.map(goal => (
              <GoalCard 
                key={goal.id} 
                goal={goal} 
                areaColor={areaColor} 
                onAddProject={() => {
                  setSelectedGoalId(goal.id);
                  setProjectModalVisible(true);
                }} 
                onAddTaskToProject={(projectId) => {
                  router.push({ pathname: '/new-task', params: { projectId, lifeAreaId: area.id } });
                }} 
                onDeleteGoal={() => {
                  setGoalToDelete(goal);
                  setDeleteGoalModalVisible(true);
                }} 
              />
            ))
          )}
        </View>

        {/* Loose Tasks */}
        {looseTasks.length > 0 && (
          <>
            <View style={[styles.sectionHeader, { marginTop: 40, marginBottom: 16 }]}>
               <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Tasks (No Project)</Text>
            </View>
            <View style={{ gap: 8 }}>
              {looseTasks.map(t => {
                const taskTags = tags.filter(tag => t.tagIds?.includes(tag.id));
                return (
                  <TaskCard
                    key={t.id}
                    task={t}
                    tags={taskTags}
                    onComplete={() => {
                      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                      completeTask(t.id);
                    }}
                    onPress={() => router.push(`/task/${t.id}`)}
                    onFocus={() => router.push({ pathname: '/focus/[id]', params: { id: t.id, autoStart: '1' } })}
                    onDelete={() => deleteTask(t.id)}
                  />
                );
              })}
            </View>
          </>
        )}

        {/* Done Section */}
        {(completedGoals.length > 0 || completedProjects.length > 0) && (
          <View style={{ marginTop: 40 }}>
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 20 }}>
               <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
               <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 1 }}>Archive</Text>
               <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
             </View>
             
             <View style={{ gap: 12 }}>
                {completedGoals.map(g => (
                  <View key={g.id} style={[styles.archiveCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                    <Ionicons name="checkmark-circle" size={22} color={areaColor} style={{ opacity: 0.8 }} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.mutedForeground, fontSize: 15, fontFamily: 'Inter_500Medium', textDecorationLine: 'line-through' }}>{g.title}</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 2 }}>Goal</Text>
                    </View>
                  </View>
                ))}
                {completedProjects.map(p => (
                  <View key={p.id} style={[styles.archiveCard, { backgroundColor: colors.card, borderColor: colors.border, opacity: 0.8 }]}>
                    <Ionicons name="checkmark-circle-outline" size={22} color={colors.mutedForeground} />
                    <View style={{ flex: 1 }}>
                      <Text style={{ color: colors.mutedForeground, fontSize: 15, fontFamily: 'Inter_400Regular', textDecorationLine: 'line-through' }}>{p.title}</Text>
                      <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 2 }}>Project</Text>
                    </View>
                  </View>
                ))}
             </View>
          </View>
        )}

      </ScrollView>

      {/* Goal Modal */}
      <Modal visible={goalModalVisible} animationType="fade" transparent>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalOverlay} onPress={() => setGoalModalVisible(false)}>
            <Pressable style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Goal</Text>
                <Pressable onPress={() => setGoalModalVisible(false)} hitSlop={15}>
                  <Ionicons name="close" size={24} color={colors.mutedForeground} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={[styles.modalLabel, { color: colors.foreground }]}>Goal Title</Text>
                <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]} placeholder="e.g. Hit $10k MRR" placeholderTextColor={colors.mutedForeground} value={goalTitle} onChangeText={setGoalTitle} />
                
                <View style={{ flexDirection: 'row', marginTop: 24, gap: 12 }}>
                  <Pressable onPress={() => setGoalType('boolean')} style={[styles.typeBtn, { borderColor: colors.border }, goalType === 'boolean' && { backgroundColor: areaColor, borderColor: areaColor }]}>
                    <Ionicons name="checkbox-outline" size={20} color={goalType === 'boolean' ? '#FFF' : colors.mutedForeground} style={{ marginBottom: 4 }} />
                    <Text style={{ color: goalType === 'boolean' ? '#FFF' : colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Simple</Text>
                  </Pressable>
                  <Pressable onPress={() => setGoalType('numeric')} style={[styles.typeBtn, { borderColor: colors.border }, goalType === 'numeric' && { backgroundColor: areaColor, borderColor: areaColor }]}>
                    <Ionicons name="bar-chart-outline" size={20} color={goalType === 'numeric' ? '#FFF' : colors.mutedForeground} style={{ marginBottom: 4 }} />
                    <Text style={{ color: goalType === 'numeric' ? '#FFF' : colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Numerical</Text>
                  </Pressable>
                </View>

                {goalType === 'numeric' && (
                  <View style={{ flexDirection: 'row', gap: 12, marginTop: 20 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalLabel, { color: colors.foreground }]}>Current</Text>
                      <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 12 }]} keyboardType="numeric" value={goalNumericCurrent} onChangeText={setGoalNumericCurrent} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalLabel, { color: colors.foreground }]}>Target</Text>
                      <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 12 }]} keyboardType="numeric" value={goalNumericTarget} onChangeText={setGoalNumericTarget} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.modalLabel, { color: colors.foreground }]}>Unit</Text>
                      <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, paddingVertical: 12 }]} placeholder="kg, $" placeholderTextColor={colors.mutedForeground} value={goalNumericUnit} onChangeText={setGoalNumericUnit} />
                    </View>
                  </View>
                )}
                
                <Text style={[styles.modalLabel, { color: colors.foreground, marginTop: 24 }]}>Target Date</Text>
                <Pressable 
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, justifyContent: 'center' }]}
                  onPress={() => setShowDatePicker(!showDatePicker)}
                >
                  <Text style={{ color: goalTargetDate ? colors.foreground : colors.mutedForeground, fontSize: 16 }}>
                    {goalTargetDate || 'Select Date'}
                  </Text>
                </Pressable>
                
                {showDatePicker ? (
                  <View style={{ marginTop: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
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
                        selectedDayBackgroundColor: areaColor,
                        selectedDayTextColor: '#FFF',
                        todayTextColor: areaColor,
                        dayTextColor: colors.foreground,
                        textDisabledColor: colors.mutedForeground + '50',
                        monthTextColor: colors.foreground,
                        arrowColor: colors.foreground,
                      }}
                    />
                  </View>
                ) : null}

                <Text style={[styles.modalLabel, { color: colors.foreground, marginTop: 24 }]}>Why? (Motivation)</Text>
                <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 100, textAlignVertical: 'top' }]} placeholder="Why is this important?" placeholderTextColor={colors.mutedForeground} multiline value={goalWhy} onChangeText={setGoalWhy} />

                <Pressable onPress={handleCreateGoal} style={[styles.submitBtn, { backgroundColor: areaColor }]}>
                  <Text style={{ color: '#FFF', fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Create Goal</Text>
                </Pressable>
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Project Modal */}
      <Modal visible={projectModalVisible} animationType="fade" transparent>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <Pressable style={styles.modalOverlay} onPress={() => setProjectModalVisible(false)}>
            <Pressable style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]} onPress={(e) => e.stopPropagation()}>
              <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                <Text style={[styles.modalTitle, { color: colors.foreground }]}>Create Project</Text>
                <Pressable onPress={() => setProjectModalVisible(false)} hitSlop={15}>
                  <Ionicons name="close" size={24} color={colors.mutedForeground} />
                </Pressable>
              </View>
              <ScrollView contentContainerStyle={styles.modalBody} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <Text style={[styles.modalLabel, { color: colors.foreground }]}>Project Title</Text>
                <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]} placeholder="e.g. Launch Marketing Campaign" placeholderTextColor={colors.mutedForeground} value={projTitle} onChangeText={setProjTitle} />

                <Text style={[styles.modalLabel, { color: colors.foreground, marginTop: 24 }]}>Due Date</Text>
                <Pressable 
                  style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, justifyContent: 'center' }]}
                  onPress={() => setShowProjDatePicker(!showProjDatePicker)}
                >
                  <Text style={{ color: projDueDate ? colors.foreground : colors.mutedForeground, fontSize: 16 }}>
                    {projDueDate || 'Select Deadline'}
                  </Text>
                </Pressable>
                
                {showProjDatePicker ? (
                  <View style={{ marginTop: 12, borderRadius: 16, overflow: 'hidden', borderWidth: 1, borderColor: colors.border }}>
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

                <Text style={[styles.modalLabel, { color: colors.foreground, marginTop: 24 }]}>Description</Text>
                <TextInput style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border, height: 100, textAlignVertical: 'top' }]} placeholder="Project scope..." placeholderTextColor={colors.mutedForeground} multiline value={projDesc} onChangeText={setProjDesc} />

                <Pressable onPress={handleCreateProject} style={[styles.submitBtn, { backgroundColor: colors.primary }]}>
                  <Text style={{ color: '#000', fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Create Project</Text>
                </Pressable>
              </ScrollView>
            </Pressable>
          </Pressable>
        </KeyboardAvoidingView>
      </Modal>

      {/* Delete Goal Modal */}
      <Modal visible={deleteGoalModalVisible} animationType="fade" transparent>
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center' }}>
          <View style={{ width: '85%', backgroundColor: colors.card, borderRadius: 24, padding: 24, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 20, elevation: 10 }}>
             <View style={{ alignItems: 'center', marginBottom: 20 }}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: '#FF3B3015', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }}>
                   <Ionicons name="trash-outline" size={28} color="#FF3B30" />
                </View>
                <Text style={{ color: colors.foreground, fontSize: 22, fontFamily: 'Inter_600SemiBold', textAlign: 'center' }}>Delete Goal</Text>
             </View>
             <Text style={{ color: colors.mutedForeground, fontSize: 15, textAlign: 'center', marginBottom: 32, lineHeight: 22 }}>
               Are you sure you want to delete "{goalToDelete?.title}"? This action cannot be undone and will also delete any projects linked to this goal.
             </Text>
             <View style={{ flexDirection: 'row', gap: 12 }}>
                <Pressable onPress={() => { setDeleteGoalModalVisible(false); setGoalToDelete(null); }} style={{ flex: 1, padding: 16, borderRadius: 12, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, alignItems: 'center' }}>
                   <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Cancel</Text>
                </Pressable>
                <Pressable onPress={async () => {
                   if (goalToDelete) {
                      await deleteGoal(goalToDelete.id);
                      setDeleteGoalModalVisible(false);
                      setGoalToDelete(null);
                   }
                }} style={{ flex: 1, padding: 16, borderRadius: 12, backgroundColor: '#FF3B30', alignItems: 'center', shadowColor: '#FF3B30', shadowOpacity: 0.3, shadowRadius: 8 }}>
                   <Text style={{ color: '#FFF', fontFamily: 'Inter_600SemiBold', fontSize: 16 }}>Delete</Text>
                </Pressable>
             </View>
          </View>
        </View>
      </Modal>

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

// Child Components
function GoalCard({ goal, areaColor, onAddProject, onAddTaskToProject, onDeleteGoal }: { goal: Goal, areaColor: string, onAddProject: () => void, onAddTaskToProject: (id: string) => void, onDeleteGoal: () => void }) {
  const colors = useColors();
  const { projects, completeGoal, updateGoal } = useAtlas();
  const [updateVal, setUpdateVal] = useState(goal.numericCurrent?.toString() || '0');
  
  React.useEffect(() => {
    setUpdateVal(goal.numericCurrent?.toString() || '0');
  }, [goal.numericCurrent]);
  
  const goalProjects = projects.filter(p => p.goalId === goal.id && p.status !== 'completed');
  
  const isNumeric = goal.type === 'numeric';
  const progress = isNumeric && goal.numericTarget ? Math.min(100, Math.max(0, ((goal.numericCurrent || 0) / goal.numericTarget) * 100)) : 0;

  const handleUpdateNumeric = async () => {
    const val = Number(updateVal);
    if (isNaN(val)) return;
    if (goal.numericTarget && val >= goal.numericTarget) {
       await updateGoal(goal.id, { numericCurrent: val });
       await completeGoal(goal.id);
    } else {
       await updateGoal(goal.id, { numericCurrent: val });
    }
  };

  return (
    <View style={[styles.goalCard, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: '#000', shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.05, shadowRadius: 16, elevation: 4 }]}>
       <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
         <View style={{ flex: 1, paddingRight: 12 }}>
           <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_400Regular', lineHeight: 22 }}>{goal.title}</Text>
           {goal.targetDate && (
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 6 }}>
               <Ionicons name="calendar-outline" size={14} color={colors.mutedForeground} />
               <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: 'Inter_500Medium' }}>{new Date(goal.targetDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}</Text>
             </View>
           )}
         </View>
         <View style={{ flexDirection: 'row', gap: 6 }}>
           {!isNumeric && (
             <Pressable onPress={() => completeGoal(goal.id)} style={[styles.iconBtn, { backgroundColor: areaColor + '15' }]} hitSlop={10}>
               <Ionicons name="checkmark" size={18} color={areaColor} />
             </Pressable>
           )}
           <Pressable onPress={onDeleteGoal} style={[styles.iconBtn, { backgroundColor: '#FF3B3010' }]} hitSlop={10}>
             <Ionicons name="trash-outline" size={16} color="#FF3B30" />
           </Pressable>
         </View>
       </View>
       
       {isNumeric && (
         <View style={{ marginTop: 16, backgroundColor: colors.background, padding: 12, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
           <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 12 }}>
             <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 }}>Progress</Text>
             <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_700Bold' }}>
               {goal.numericCurrent || 0} <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium' }}>/ {goal.numericTarget} {goal.numericUnit}</Text>
             </Text>
           </View>
           <View style={{ height: 10, backgroundColor: colors.border, borderRadius: 5, overflow: 'hidden' }}>
             <View style={{ height: '100%', width: `${progress}%`, backgroundColor: areaColor, borderRadius: 5 }} />
           </View>
           <View style={{ flexDirection: 'row', marginTop: 16, gap: 12 }}>
             <TextInput 
                style={[styles.pillInput, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]} 
                keyboardType="numeric" 
                value={updateVal} 
                onChangeText={setUpdateVal} 
                selectTextOnFocus
             />
             <Pressable 
                onPress={handleUpdateNumeric} 
                style={[styles.pillBtn, { backgroundColor: areaColor, shadowColor: areaColor, shadowOpacity: 0.3, shadowRadius: 8, elevation: 2 }]}
             >
               <Text style={{ color: '#FFF', fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>Update</Text>
             </Pressable>
           </View>
         </View>
       )}
       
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
    <View style={[styles.projectCard, { backgroundColor: colors.background, borderColor: colors.border }]}>
       <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
         <View style={{ flex: 1, paddingRight: 12 }}>
           <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_600SemiBold' }}>{project.title}</Text>
           {project.dueDate && (
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 4 }}>
               <Ionicons name="time-outline" size={12} color={colors.mutedForeground} />
               <Text style={{ color: colors.mutedForeground, fontSize: 12, fontFamily: 'Inter_500Medium' }}>{new Date(project.dueDate).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}</Text>
             </View>
           )}
         </View>
         <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
           <Pressable onPress={handleCompleteProject} style={[styles.iconBtn, { backgroundColor: projectTasks.length > 0 ? colors.background : areaColor + '15', borderWidth: projectTasks.length > 0 ? 1 : 0, borderColor: colors.border }]} hitSlop={10}>
             <Ionicons name="checkmark-done" size={16} color={projectTasks.length > 0 ? colors.mutedForeground : areaColor} />
           </Pressable>
           <Pressable onPress={onAddTask} style={[styles.iconBtn, { backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border }]} hitSlop={10}>
             <Ionicons name="add" size={16} color={colors.foreground} />
           </Pressable>
         </View>
       </View>
       
       {projectTasks.length > 0 && (
         <View style={{ marginTop: 16, gap: 10 }}>
           {projectTasks.map(t => (
             <Pressable key={t.id} onPress={() => completeTask(t.id)} style={[styles.projectTaskRow, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={[styles.checkbox, { borderColor: colors.border }]}>
                  <Ionicons name="checkmark" size={14} color="transparent" />
                </View>
                <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_500Medium', flex: 1 }} numberOfLines={1}>{t.title}</Text>
             </Pressable>
           ))}
         </View>
       )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backBtn: { width: 44, height: 44, justifyContent: 'center', alignItems: 'flex-start' },
  iconWrap: { width: 64, height: 64, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16 },
  sectionTitle: { fontSize: 22, fontFamily: 'Inter_700Bold', letterSpacing: -0.5 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 2 },
  goalCard: { padding: 16, borderRadius: 20, borderWidth: 1 },
  iconBtn: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pillInput: { flex: 1, borderRadius: 16, borderWidth: 1, paddingHorizontal: 12, paddingVertical: 10, fontSize: 14, fontFamily: 'Inter_500Medium' },
  pillBtn: { borderRadius: 16, paddingHorizontal: 16, paddingVertical: 10, justifyContent: 'center', alignItems: 'center' },
  projectCard: { padding: 12, borderRadius: 16, borderWidth: 1 },
  projectTaskRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 12, borderWidth: 1 },
  checkbox: { width: 22, height: 22, borderRadius: 6, borderWidth: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: 'transparent' },
  archiveCard: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 16, borderWidth: 1 },
  emptyState: { padding: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 24, borderWidth: 1, borderStyle: 'dashed' },
  
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { width: '100%', maxWidth: 600, maxHeight: '90%', borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.15, shadowRadius: 40, elevation: 10 },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 24, paddingVertical: 20, borderBottomWidth: 1 },
  modalTitle: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  modalBody: { padding: 24 },
  modalLabel: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  input: { borderWidth: 1, borderRadius: 12, padding: 16, fontSize: 16, fontFamily: 'Inter_500Medium' },
  submitBtn: { padding: 18, borderRadius: 16, alignItems: 'center', marginTop: 32, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.2, shadowRadius: 8, elevation: 4 },
  typeBtn: { flex: 1, padding: 16, borderRadius: 12, borderWidth: 1, alignItems: 'center' },
});
