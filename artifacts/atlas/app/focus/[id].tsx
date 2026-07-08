import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, Alert, Animated } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';

export default function FocusScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const { 
    tasks, 
    globalTimer, 
    startGlobalTimer, 
    startGlobalBreak,
    pauseGlobalTimer, 
    resumeGlobalTimer, 
    stopGlobalTimer,
    completeTask
  } = useAtlas();

  const task = tasks.find(t => t.id === id);
  const isThisTaskActive = globalTimer.activeTaskId === id;
  const defaultSeconds = (task?.estimateMin || 25) * 60;

  const [displaySeconds, setDisplaySeconds] = useState(defaultSeconds);
  const [showStopModal, setShowStopModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);

  // Animation values
  const pulseAnim = useRef(new Animated.Value(0)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  // Sync with global timer
  useEffect(() => {
    if (!isThisTaskActive) {
      setDisplaySeconds(defaultSeconds);
      return;
    }

    if (globalTimer.state === 'paused') {
      setDisplaySeconds(globalTimer.remainingSeconds);
      return;
    }

    if (globalTimer.state === 'running' && globalTimer.lastStartedAt) {
      const interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - new Date(globalTimer.lastStartedAt!).getTime()) / 1000);
        const remaining = Math.max(0, globalTimer.remainingSeconds - elapsed);
        setDisplaySeconds(remaining);

        if (remaining <= 0) {
          clearInterval(interval);
          handleComplete();
        }
      }, 500);

      const elapsed = Math.floor((Date.now() - new Date(globalTimer.lastStartedAt).getTime()) / 1000);
      setDisplaySeconds(Math.max(0, globalTimer.remainingSeconds - elapsed));

      return () => clearInterval(interval);
    }
  }, [globalTimer, isThisTaskActive, defaultSeconds]);

  // Pulse animation when running
  useEffect(() => {
    if (isThisTaskActive && globalTimer.state === 'running') {
      Animated.loop(
        Animated.parallel([
          Animated.sequence([
            Animated.timing(pulseAnim, { toValue: 1, duration: 1500, useNativeDriver: true }),
            Animated.timing(pulseAnim, { toValue: 0, duration: 0, useNativeDriver: true }),
          ]),
          Animated.sequence([
            Animated.timing(scaleAnim, { toValue: 1.2, duration: 1500, useNativeDriver: true }),
            Animated.timing(scaleAnim, { toValue: 1, duration: 0, useNativeDriver: true }),
          ])
        ])
      ).start();
    } else {
      pulseAnim.setValue(0);
      scaleAnim.setValue(1);
    }
  }, [isThisTaskActive, globalTimer.state, pulseAnim, scaleAnim]);

  const handleStart = async () => {
    if (!task) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (globalTimer.activeTaskId && globalTimer.activeTaskId !== id) {
       Alert.alert("Another session is running", "Please stop your current focus session first.");
       return;
    }
    await startGlobalTimer(task.id, task.estimateMin || 25);
  };

  const handlePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pauseGlobalTimer();
  };

  const handleResume = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resumeGlobalTimer();
  };

  const handleComplete = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const actualMin = Math.round(globalTimer.plannedSeconds / 60);
    await stopGlobalTimer(actualMin);
    
    if (globalTimer.mode === 'focus') {
      setCompletedSessions(prev => prev + 1);
      setShowSuccessModal(true);
    } else {
      // If a break completes, just show a notification or reset
      setDisplaySeconds(defaultSeconds);
    }
  };

  const handleStartNextSession = async () => {
    if (!task) return;
    setShowSuccessModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await startGlobalTimer(task.id, task.estimateMin || 25);
  };

  const handleStartBreak = () => {
    if (!task) return;
    setShowSuccessModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    const breakMin = completedSessions > 0 && completedSessions % 3 === 0 ? 15 : 5;
    startGlobalBreak(task.id, breakMin);
  };

  const handleMarkDone = async () => {
    if (!task) return;
    setShowSuccessModal(false);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    await completeTask(task.id);
    router.back();
  };

  const confirmStop = async () => {
    setShowStopModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    
    const planned = globalTimer.plannedSeconds;
    const remaining = displaySeconds;
    const elapsedSeconds = planned - remaining;
    const actualMin = Math.round(elapsedSeconds / 60);

    await stopGlobalTimer(actualMin);
    router.back();
  };

  if (!task) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top }]}>
        <Text style={{ color: colors.foreground }}>Task not found.</Text>
      </View>
    );
  }

  const mins = Math.floor(displaySeconds / 60).toString().padStart(2, '0');
  const secs = (displaySeconds % 60).toString().padStart(2, '0');

  const showStart = !isThisTaskActive || globalTimer.state === 'idle';
  const showPause = isThisTaskActive && globalTimer.state === 'running';
  const showContinueStop = isThisTaskActive && globalTimer.state === 'paused';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      
      {/* Top Header Section */}
      <View style={[styles.header, { paddingTop: insets.top + 10 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="chevron-down" size={28} color={colors.foreground} />
        </Pressable>
        <View style={styles.headerLabelContainer}>
          <View style={[
            styles.headerBadge, 
            { backgroundColor: globalTimer.mode === 'break' ? colors.healthColor + '15' : colors.primary + '15' }
          ]}>
            <Text style={[
              styles.headerBadgeText, 
              { color: globalTimer.mode === 'break' ? colors.healthColor : colors.primary }
            ]}>
              {globalTimer.mode === 'break' ? 'BREAK TIMER' : 'FOCUS TIMER'}
            </Text>
          </View>
        </View>
        <View style={{ width: 36 }} /> {/* Balance for back button */}
      </View>

      <View style={styles.content}>
        
        {/* Task Info Pushed Up */}
        <View style={styles.taskInfoContainer}>
          <Text style={[styles.taskTitle, { color: colors.foreground }]} numberOfLines={3}>
            {task.title}
          </Text>
          {!!task.accumulatedFocusMin && (
            <Text style={[styles.focusedTimeText, { color: colors.mutedForeground }]}>
              Already focused for <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>{task.accumulatedFocusMin}m</Text>
            </Text>
          )}
        </View>

        {/* Huge Premium Timer */}
        <View style={styles.timerWrapper}>
          {/* Animated Pulse Ring */}
          <Animated.View 
            style={[
              styles.pulseRing, 
              { 
                borderColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary, 
                opacity: pulseAnim.interpolate({
                  inputRange: [0, 0.5, 1],
                  outputRange: [0.6, 0, 0]
                }),
                transform: [{ scale: scaleAnim }]
              }
            ]} 
          />
          
          <View style={[styles.timerCircle, { 
            backgroundColor: colors.background, 
            shadowColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary, 
            elevation: isThisTaskActive && globalTimer.state === 'running' ? 20 : 0 
          }]}>
            <Text style={[styles.timerText, { color: globalTimer.mode === 'break' ? colors.healthColor : colors.foreground }]}>
              {mins}:{secs}
            </Text>
          </View>
        </View>

        {/* Circular Action Buttons */}
        <View style={styles.controlsWrapper}>
          {showStart && (
            <View style={styles.actionColumn}>
              <Pressable 
                style={[styles.bigPlayBtn, { backgroundColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary, shadowColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary }]} 
                onPress={handleStart}
              >
                <Ionicons name="play" size={40} color="#fff" style={{ marginLeft: 6 }} />
              </Pressable>
              <Text style={[styles.actionLabel, { color: colors.foreground }]}>Start Focus</Text>
            </View>
          )}

          {showPause && (
            <View style={styles.actionColumn}>
              <Pressable style={[styles.bigPauseBtn, { backgroundColor: colors.card, borderColor: colors.border }]} onPress={handlePause}>
                <Ionicons name="pause" size={32} color={colors.foreground} />
              </Pressable>
              <Text style={[styles.actionLabel, { color: colors.foreground }]}>Pause</Text>
            </View>
          )}

          {showContinueStop && (
            <View style={styles.rowControls}>
              <View style={styles.actionColumn}>
                <Pressable style={[styles.equalBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]} onPress={() => setShowStopModal(true)}>
                  <Ionicons name="stop" size={32} color={colors.destructive} />
                </Pressable>
                <Text style={[styles.actionLabel, { color: colors.destructive }]}>Stop</Text>
              </View>
              
              <View style={styles.actionColumn}>
                <Pressable 
                  style={[styles.equalBtn, { backgroundColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary, shadowColor: globalTimer.mode === 'break' ? colors.healthColor : colors.primary, shadowOffset: { width: 0, height: 8 }, shadowOpacity: 0.3, shadowRadius: 16, elevation: 8 }]} 
                  onPress={handleResume}
                >
                  <Ionicons name="play" size={36} color="#fff" style={{ marginLeft: 4 }} />
                </Pressable>
                <Text style={[styles.actionLabel, { color: colors.foreground }]}>Resume</Text>
              </View>
            </View>
          )}
        </View>
      </View>

      {/* Stop Modal */}
      <Modal visible={showStopModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalIcon, { backgroundColor: colors.destructive + '15' }]}>
              <Ionicons name="stop-circle" size={32} color={colors.destructive} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Stop Focus Session?</Text>
            <Text style={[styles.modalMessage, { color: colors.mutedForeground }]}>
              Your progress ({Math.round((globalTimer.plannedSeconds - displaySeconds)/60)}m) will be saved.
            </Text>
            
            <View style={styles.modalActions}>
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]} 
                onPress={() => setShowStopModal(false)}
              >
                <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
              </Pressable>
              <Pressable 
                style={[styles.modalBtn, { backgroundColor: colors.destructive }]} 
                onPress={confirmStop}
              >
                <Text style={[styles.modalBtnText, { color: colors.destructiveForeground }]}>Stop</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

      {/* Success Modal */}
      <Modal visible={showSuccessModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={[styles.modalIcon, { backgroundColor: colors.primary + '15' }]}>
              <Ionicons name="trophy-outline" size={32} color={colors.primary} />
            </View>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Session Complete!</Text>
            <Text style={[styles.modalMessage, { color: colors.mutedForeground }]}>
              You have completed {completedSessions} session(s) today.
            </Text>
            
            <View style={styles.verticalActions}>
              <Pressable 
                style={[styles.verticalBtn, { backgroundColor: colors.primary }]} 
                onPress={handleStartNextSession}
              >
                <Text style={[styles.verticalBtnText, { color: colors.primaryForeground }]}>Start Next Session ({task.estimateMin || 25}m)</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.verticalBtn, { backgroundColor: colors.healthColor + '20' }]} 
                onPress={handleStartBreak}
              >
                <Text style={[styles.verticalBtnText, { color: colors.healthColor }]}>Take a Break ({(completedSessions > 0 && completedSessions % 3 === 0) ? 15 : 5}m)</Text>
              </Pressable>
              
              <Pressable 
                style={[styles.verticalBtn, { backgroundColor: colors.background, borderColor: colors.border, borderWidth: 1 }]} 
                onPress={handleMarkDone}
              >
                <Ionicons name="checkmark-circle-outline" size={20} color={colors.foreground} style={{ marginRight: 8 }} />
                <Text style={[styles.verticalBtnText, { color: colors.foreground }]}>Mark Task as Done</Text>
              </Pressable>

              <Pressable 
                style={[styles.verticalBtn, { backgroundColor: 'transparent', marginTop: 8 }]} 
                onPress={() => { setShowSuccessModal(false); router.back(); }}
              >
                <Text style={[styles.verticalBtnText, { color: colors.mutedForeground, fontSize: 14 }]}>Done for Now (Stay Incomplete)</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { 
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16, 
    paddingBottom: 10,
  },
  backBtn: { padding: 4 },
  headerLabelContainer: { flex: 1, alignItems: 'center' },
  headerBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 16,
  },
  headerBadgeText: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'space-between', // Spreads elements out perfectly
    paddingHorizontal: 24,
    paddingBottom: 60,
    paddingTop: 20,
  },
  taskInfoContainer: {
    alignItems: 'center',
    width: '100%',
    paddingHorizontal: 16,
  },
  taskTitle: {
    fontSize: 24,
    fontFamily: 'Inter_600SemiBold',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 32,
  },
  focusedTimeText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
  },
  timerWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 20,
  },
  pulseRing: {
    position: 'absolute',
    width: 280,
    height: 280,
    borderRadius: 140,
    borderWidth: 2,
  },
  timerCircle: {
    width: 280,
    height: 280,
    borderRadius: 140,
    alignItems: 'center',
    justifyContent: 'center',
    // We add a very subtle inner shadow effect by setting elevation or shadow
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  timerText: {
    fontSize: 84,
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -3,
  },
  controlsWrapper: {
    alignItems: 'center',
    justifyContent: 'center',
    height: 140,
  },
  actionColumn: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  actionLabel: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  bigPlayBtn: {
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 8,
  },
  bigPauseBtn: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  equalBtn: {
    width: 88,
    height: 88,
    borderRadius: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 40,
  },
  // Modal styles remain mostly the same
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContent: {
    width: '100%',
    borderRadius: 24,
    borderWidth: 1,
    padding: 24,
    alignItems: 'center',
  },
  modalIcon: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 20,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 12,
    textAlign: 'center',
  },
  modalMessage: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 24,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  verticalActions: {
    width: '100%',
    gap: 12,
  },
  verticalBtn: {
    width: '100%',
    flexDirection: 'row',
    height: 54,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verticalBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  }
});
