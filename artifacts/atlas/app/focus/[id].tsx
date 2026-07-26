import React, { useState, useEffect, useRef } from 'react';
import { View, Text, Pressable, StyleSheet, Modal, useWindowDimensions, Platform } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import Svg, { Path } from 'react-native-svg';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withTiming, Easing } from 'react-native-reanimated';

function LiquidFill({ width, height, progressRatio, color }: { width: number; height: number; progressRatio: number; color: string }) {
  const waveAnim1 = useSharedValue(0);
  const waveAnim2 = useSharedValue(0);

  useEffect(() => {
    waveAnim1.value = withRepeat(withTiming(1, { duration: 3000, easing: Easing.linear }), -1, false);
    waveAnim2.value = withRepeat(withTiming(1, { duration: 4500, easing: Easing.linear }), -1, false);
  }, []);

  const animatedStyle1 = useAnimatedStyle(() => ({
    transform: [{ translateX: -width * waveAnim1.value }]
  }));
  const animatedStyle2 = useAnimatedStyle(() => ({
    transform: [{ translateX: -width + (width * waveAnim2.value) }]
  }));

  const W = width;
  const H = 30; // wave amplitude
  const fillHeight = height * progressRatio;

  if (fillHeight <= 0) return null;

  const svgHeight = fillHeight + H + 20;

  // Seamless 2-period sine wave SVG path
  const path = `M0,${H/2} Q${W/4},0 ${W/2},${H/2} T${W},${H/2} T${W*1.5},${H/2} T${W*2},${H/2} L${W*2},${svgHeight} L0,${svgHeight} Z`;

  return (
    <View style={{ position: 'absolute', bottom: 0, left: 0, right: 0, height: fillHeight + H, overflow: 'hidden' }}>
      <Animated.View style={[{ position: 'absolute', top: 0, width: width * 2, height: svgHeight }, animatedStyle2]}>
        <Svg width={width * 2} height={svgHeight}>
          <Path d={path} fill={color} opacity={0.2} />
        </Svg>
      </Animated.View>

      <Animated.View style={[{ position: 'absolute', top: 12, width: width * 2, height: svgHeight }, animatedStyle1]}>
        <Svg width={width * 2} height={svgHeight}>
          <Path d={path} fill={color} opacity={0.35} />
        </Svg>
      </Animated.View>
    </View>
  );
}

export default function FocusScreen() {
  const { id, autoStart } = useLocalSearchParams<{ id: string; autoStart?: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  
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
  const timerFontSize = Math.min(260, Math.max(90, width * 0.28));
  const timerLineHeight = timerFontSize * 1.1;

  const showStart = !isThisTaskActive || globalTimer.state === 'idle';
  const showPause = isThisTaskActive && globalTimer.state === 'running';
  const showContinueStop = isThisTaskActive && globalTimer.state === 'paused';
  const timerStatus = showPause ? 'Focus session running' : showContinueStop ? 'Session paused' : 'Timer ready';

  const lifeArea = lifeAreas.find(la => la.id === task?.lifeAreaId);
  const lifeAreaColor = lifeArea ? colors[`${lifeArea.id}Color` as keyof typeof colors] as string : colors.primary;

  const targetSessions = task.sessionCount || 1;
  const planned = globalTimer.state === 'idle' ? defaultSeconds : globalTimer.plannedSeconds;
  
  let progressRatio = 0;
  if (globalTimer.mode === 'break') {
    // Break: starts full, drains to 0
    progressRatio = Math.max(0, Math.min(1, displaySeconds / (planned || 1)));
  } else {
    // Focus: starts at 0, fills to 1
    progressRatio = Math.max(0, Math.min(1, 1 - (displaySeconds / (planned || 1))));
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      
      {/* Dynamic Liquid Wave Fill */}
      <LiquidFill 
        width={width} 
        height={height} 
        progressRatio={progressRatio} 
        color={colors.primary} 
      />

      <View style={[styles.content, { paddingTop: insets.top + 20, paddingBottom: insets.bottom + 20 }]}>
        
        <View style={styles.topHeader}>
           <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
             <Pressable onPress={() => router.back()} style={({ pressed }) => [{ flexDirection: 'row', alignItems: 'center', gap: 6, padding: 8, paddingHorizontal: 16, backgroundColor: colors.card, borderRadius: 24, borderWidth: 1, borderColor: colors.border }, pressed && { opacity: 0.7 }]}>
               <Ionicons name="chevron-down" size={16} color={colors.foreground} />
               <Text style={{ fontFamily: 'Inter_500Medium', fontSize: 13, color: colors.foreground }}>Back to Atlas</Text>
             </Pressable>

             <View style={{ flexDirection: 'row', gap: 20, alignItems: 'center' }}>
               {Platform.OS === 'web' && (
                 <Pressable onPress={popOutTimer} hitSlop={20} style={{ opacity: 0.6 }}>
                   <Ionicons name="expand" size={24} color={colors.foreground} />
                 </Pressable>
               )}
               <Pressable onPress={() => {
                 Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                 setSoundEnabled(!soundEnabled);
               }} hitSlop={20}>
                 <Ionicons name={soundEnabled ? 'volume-high' : 'volume-mute'} size={24} color={soundEnabled ? lifeAreaColor : colors.mutedForeground} />
               </Pressable>
             </View>
           </View>
        </View>

        <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', paddingBottom: 40 }}>
           {/* Task Pill */}
           <View style={[styles.taskPill, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
             <Text style={[styles.taskPillText, { color: colors.foreground }]} numberOfLines={1}>{task.title}</Text>
           </View>

           {/* Timer */}
           <View style={{ marginVertical: 32, alignItems: 'center' }}>
             {Platform.OS === 'web' ? (
                <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.95, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
                  {mins}<Text style={{ opacity: 0.6 }}>:{secs}</Text>
                </Text>
             ) : (
                <View style={{ flexDirection: 'row', alignItems: 'baseline' }}>
                  <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.95, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
                    {mins}:
                  </Text>
                  <Text style={[styles.timerTextHuge, { color: colors.foreground, opacity: 0.6, fontSize: timerFontSize, lineHeight: timerLineHeight }]}> 
                    {secs}
                  </Text>
                </View>
             )}
           </View>

           {/* Session Badge */}
           <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 56 }}>
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_700Bold', fontSize: 13, letterSpacing: 1.5 }}>FOCUS</Text>
              <Ionicons name="disc" size={16} color={colors.mutedForeground} />
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_700Bold', fontSize: 13, letterSpacing: 1.5 }}>{completedSessions}/{targetSessions}</Text>
           </View>

           {/* Controls */}
           <View style={{ flexDirection: 'row', gap: 24, alignItems: 'center' }}>
              {showStart && (
                <Pressable onPress={handleStart} style={[styles.circleBtn, { borderColor: colors.border, borderWidth: 1 }]}>
                  <Ionicons name="play" size={36} color={colors.foreground} style={{ marginLeft: 6 }} />
                </Pressable>
              )}
              {showPause && (
                <>
                  <Pressable onPress={handlePause} style={[styles.circleBtn, { borderColor: colors.border, borderWidth: 1 }]}>
                    <Ionicons name="pause" size={36} color={colors.foreground} />
                  </Pressable>
                  <Pressable onPress={reset} style={[styles.circleBtnSmall, { borderColor: colors.border, borderWidth: 1 }]}>
                    <Ionicons name="refresh" size={26} color={colors.destructive} />
                  </Pressable>
                </>
              )}
              {showContinueStop && (
                <>
                  <Pressable onPress={handleResume} style={[styles.circleBtn, { borderColor: colors.border, borderWidth: 1 }]}>
                    <Ionicons name="play" size={36} color={colors.foreground} style={{ marginLeft: 6 }} />
                  </Pressable>
                  <Pressable onPress={handleComplete} style={[styles.circleBtnSmall, { borderColor: colors.border, borderWidth: 1 }]}>
                    <Ionicons name="square" size={24} color={colors.foreground} />
                  </Pressable>
                </>
              )}
           </View>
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
    paddingBottom: 24,
  },
  taskPill: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 30,
    gap: 10,
  },
  taskPillText: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
    maxWidth: 320,
  },
  timerTextHuge: {
    fontFamily: 'Inter_700Bold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -2,
    includeFontPadding: false,
  },
  circleBtn: {
    width: 80,
    height: 80,
    borderRadius: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  circleBtnSmall: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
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

