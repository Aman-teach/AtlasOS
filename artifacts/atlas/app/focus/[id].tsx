import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, useWindowDimensions, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
export default function FocusScreen() {
  const { id, autoStart } = useLocalSearchParams<{ id: string; autoStart?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  
  const { 
    tasks, 
    lifeAreas,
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
  const sessionDuration = task?.sessionDurationMin || task?.estimateMin || 25;
  const defaultSeconds = sessionDuration * 60;

  const [displaySeconds, setDisplaySeconds] = useState(defaultSeconds);
  const [showStopModal, setShowStopModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [completedSessions, setCompletedSessions] = useState(0);
  const didAutoStart = useRef(false);
  const tickSound = useRef<Audio.Sound | null>(null);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const lastTickRef = useRef(displaySeconds);

  useEffect(() => {
    let isMounted = true;
    async function loadSound() {
      try {
        const { sound } = await Audio.Sound.createAsync(
          require('../../assets/tick.wav')
        );
        if (isMounted) tickSound.current = sound;
      } catch (err) {
        console.log('Failed to load tick sound', err);
      }
    }
    loadSound();
    return () => {
      isMounted = false;
      if (tickSound.current) {
        tickSound.current.unloadAsync();
      }
    };
  }, []);

  useEffect(() => {
    if (soundEnabled && isThisTaskActive && globalTimer.state === 'running') {
      if (lastTickRef.current !== displaySeconds) {
        lastTickRef.current = displaySeconds;
        tickSound.current?.replayAsync();
      }
    } else {
      lastTickRef.current = displaySeconds;
    }
  }, [displaySeconds, soundEnabled, isThisTaskActive, globalTimer.state]);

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

  const handleStart = async () => {
    if (!task) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    if (globalTimer.activeTaskId && globalTimer.activeTaskId !== id) {
       alert("Please stop your current focus session first.");
       return;
    }
    await startGlobalTimer(task.id, sessionDuration);
  };


  useEffect(() => {
    if (!task || autoStart !== '1' || didAutoStart.current) return;
    if (globalTimer.activeTaskId && globalTimer.activeTaskId !== id) return;
    if (isThisTaskActive && globalTimer.state === 'running') return;

    didAutoStart.current = true;
    startGlobalTimer(task.id, sessionDuration);
  }, [autoStart, globalTimer.activeTaskId, globalTimer.state, id, isThisTaskActive, startGlobalTimer, task, sessionDuration]);
  const handlePause = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    pauseGlobalTimer();
  };

  const handleResume = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    resumeGlobalTimer();
  };

  const reset = async () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (isThisTaskActive) {
      await stopGlobalTimer(0);
    }
    setDisplaySeconds(defaultSeconds);
  };

  // Web specific features
  const bcRef = useRef<any>(null);
  useEffect(() => {
    if (Platform.OS === 'web') {
      bcRef.current = new BroadcastChannel('atlas_timer');
    }
    return () => bcRef.current?.close();
  }, []);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    const m = Math.floor(displaySeconds / 60);
    const s = displaySeconds % 60;
    const timeStr = `${m}:${s.toString().padStart(2, '0')}`;
    
    if (globalTimer.state === 'running' || globalTimer.state === 'paused') {
      document.title = `${timeStr} - Atlas`;
    } else {
      document.title = 'Atlas';
    }

    if (bcRef.current) {
      bcRef.current.postMessage({ 
        type: 'TICK', 
        state: globalTimer.state, 
        seconds: displaySeconds, 
        taskTitle: task?.title || 'Focus',
        lifeAreaId: task?.lifeAreaId 
      });
    }
  }, [displaySeconds, globalTimer.state, task]);

  const popOutTimer = () => {
    if (Platform.OS === 'web') {
      window.open('/mini-timer', 'MiniTimer', 'width=350,height=200,menubar=no,toolbar=no,location=no,status=no,titlebar=no');
    }
  };

  const handleComplete = async () => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    const elapsedSeconds = globalTimer.plannedSeconds - displaySeconds;
    const actualMin = Math.round(elapsedSeconds / 60);
    await stopGlobalTimer(actualMin);
    
    if (globalTimer.mode === 'focus') {
      setCompletedSessions(prev => prev + 1);
      setShowSuccessModal(true);
    } else {
      setDisplaySeconds(defaultSeconds);
    }
  };

  const handleStartNextSession = async () => {
    if (!task) return;
    setShowSuccessModal(false);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    await startGlobalTimer(task.id, sessionDuration);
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
  const timerFontSize = Math.min(220, Math.max(180, height * 0.26));
  const timerLineHeight = timerFontSize;

  const showStart = !isThisTaskActive || globalTimer.state === 'idle';
  const showPause = isThisTaskActive && globalTimer.state === 'running';
  const showContinueStop = isThisTaskActive && globalTimer.state === 'paused';
  const timerStatus = showPause ? 'Focus session running' : showContinueStop ? 'Session paused' : 'Timer ready';

  const lifeArea = lifeAreas.find(la => la.id === task?.lifeAreaId);
  const lifeAreaColor = lifeArea ? colors[`${lifeArea.id}Color` as keyof typeof colors] as string : colors.primary;

  const targetSessions = task.sessionCount || 1;
  const planned = globalTimer.state === 'idle' ? defaultSeconds : globalTimer.plannedSeconds;
  const progressRatio = Math.max(0, Math.min(1, displaySeconds / (planned || 1)));

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      
      {/* Draining Background Fill */}
      <View style={[
        styles.drainingFill, 
        { 
          backgroundColor: lifeAreaColor,
          opacity: 0.15,
          height: height * progressRatio 
        }
      ]} />

      <View style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 104 }]}>
        
        <View style={[styles.topHeader, { borderBottomColor: colors.border }]}>
           <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
             <Pressable onPress={() => router.back()} hitSlop={20}>
               <Ionicons name="chevron-down" size={32} color={colors.foreground} />
             </Pressable>
             <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
               {Platform.OS === 'web' && (
                 <Pressable onPress={popOutTimer} hitSlop={20} style={{ opacity: 0.8 }}>
                   <Ionicons name="expand" size={24} color={colors.foreground} />
                 </Pressable>
               )}
               <Pressable onPress={() => {
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                 setSoundEnabled(!soundEnabled);
               }} hitSlop={20}>
                 <Ionicons name={soundEnabled ? 'volume-high' : 'volume-mute'} size={28} color={soundEnabled ? lifeAreaColor : colors.mutedForeground} />
               </Pressable>
             </View>
           </View>

           <View style={[styles.taskBox, { borderColor: colors.border }]}>
             <View style={[styles.taskBoxLine, { backgroundColor: lifeAreaColor }]} />
             
             <View style={styles.taskBoxContent}>
               <View>
                 <Text style={[styles.currentTaskLabel, { color: colors.mutedForeground }]}>CURRENT TASK</Text>
                 <Text style={[styles.taskTitle, { color: colors.foreground }]} numberOfLines={2}>
                   {task.title}
                 </Text>
               </View>
               
               <View style={[styles.pomodoroBadge, { borderColor: colors.border, backgroundColor: colors.card }]}>
                 <Text style={[styles.pomodoroBadgeText, { color: colors.foreground }]}>
                   POMODORO {completedSessions}/{targetSessions}
                 </Text>
               </View>
             </View>
           </View>
        </View>

        <View style={styles.timerContainer}>
          <Text style={[styles.timerStatus, { color: lifeAreaColor }]}>
            {timerStatus}
          </Text>
          {Platform.OS === 'web' ? (
             <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.95, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
               {mins}<Text style={{ opacity: 0.6 }}>:{secs}</Text>
             </Text>
          ) : (
            <>
             <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.95, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
               {mins}
             </Text>
             <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.6, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
               {secs}
             </Text>
            </>
          )}
        </View>

        <View style={[styles.bottomControls, { paddingBottom: insets.bottom + 14 }]}>
          {showStart && (
             <Pressable 
               style={[styles.actionBtn, { flex: 1 }]} 
               onPress={handleStart}
             >
               <Ionicons name="play" size={24} color={lifeAreaColor} />
               <Text style={[styles.actionBtnText, { color: lifeAreaColor }]}>START</Text>
             </Pressable>
          )}

          {showPause && (
            <View style={styles.rowControls}>
              <Pressable style={[styles.actionBtn, { flex: 1 }]} onPress={handlePause}>
                <Ionicons name="pause" size={24} color={colors.foreground} />
                <Text style={[styles.actionBtnText, { color: colors.foreground }]}>PAUSE</Text>
              </Pressable>
              
              <Pressable style={[styles.actionBtn, { flex: 1 }]} onPress={reset}>
                <Ionicons name="refresh" size={24} color={colors.destructive} />
                <Text style={[styles.actionBtnText, { color: colors.destructive }]}>RESET</Text>
              </Pressable>
            </View>
          )}

          {showContinueStop && (
            <View style={styles.rowControls}>
              <Pressable style={[styles.actionBtn, { flex: 1 }]} onPress={handleComplete}>
                <Ionicons name="square" size={24} color={colors.foreground} />
                <Text style={[styles.actionBtnText, { color: colors.foreground }]}>FINISH</Text>
              </Pressable>
              
              <Pressable style={[styles.actionBtn, { flex: 1 }]} onPress={handleResume}>
                <Ionicons name="play" size={24} color={lifeAreaColor} />
                <Text style={[styles.actionBtnText, { color: lifeAreaColor }]}>RESUME</Text>
              </Pressable>
            </View>
          )}
        </View>

      </View>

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
                <Text style={[styles.verticalBtnText, { color: colors.mutedForeground, fontSize: 14 }]}>Done for Now</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { 
    flex: 1,
    position: 'relative',
  },
  drainingFill: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    width: '100%',
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'flex-start',
  },
  topHeader: {
    width: '100%',
    borderBottomWidth: 1,
    paddingBottom: 24,
  },
  taskBox: {
    flexDirection: 'row',
    borderWidth: 1,
    padding: 16,
    borderRadius: 0,
  },
  taskBoxLine: {
    width: 4,
    height: '100%',
    marginRight: 12,
  },
  taskBoxContent: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  currentTaskLabel: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
    marginBottom: 4,
  },
  taskTitle: {
    fontSize: 18,
    fontFamily: 'Inter_500Medium',
    maxWidth: 180,
  },
  pomodoroBadge: {
    borderWidth: 1,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 4,
  },
  pomodoroBadgeText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1,
  },
  timerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 8,
  },
  timerStatus: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
    textTransform: 'uppercase',
    marginBottom: 12,
  },
  timerTextHuge: {
    fontFamily: 'InstrumentSerif_400Regular',
    fontVariant: ['tabular-nums'],
    letterSpacing: 0,
    includeFontPadding: false,
  },
  bottomControls: {
    position: 'absolute',
    left: 24,
    right: 24,
    bottom: 0,
    flexShrink: 0,
  },
  rowControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  actionBtn: {
    flexDirection: 'row',
    height: 64,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 4,
    gap: 12,
  },
  actionBtnOutline: {
    backgroundColor: 'transparent',
    borderWidth: 1,
  },
  actionBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 2,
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

