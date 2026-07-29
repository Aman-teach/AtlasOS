import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, StyleSheet, Platform } from 'react-native';
import { router } from 'expo-router';
import { useAtlas } from '@/context/AtlasContext';
import { useColors } from '@/hooks/useColors';
import Animated, { FadeInDown, FadeOutDown, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { Play, Pause } from 'lucide-react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export function ActiveTimerWidget() {
  const { globalTimer, tasks, pauseGlobalTimer, resumeGlobalTimer } = useAtlas();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const [displaySeconds, setDisplaySeconds] = useState(globalTimer.remainingSeconds);

  useEffect(() => {
    if (globalTimer.state === 'running' && globalTimer.lastStartedAt) {
      const interval = setInterval(() => {
        const elapsed = Math.floor((Date.now() - new Date(globalTimer.lastStartedAt!).getTime()) / 1000);
        setDisplaySeconds(Math.max(0, globalTimer.remainingSeconds - elapsed));
      }, 1000);
      return () => clearInterval(interval);
    } else {
      setDisplaySeconds(globalTimer.remainingSeconds);
    }
  }, [globalTimer]);

  if (globalTimer.state === 'idle') return null;

  const activeTask = tasks.find(t => t.id === globalTimer.activeTaskId);
  const title = activeTask?.title || 'Focus Session';

  const mins = Math.floor(displaySeconds / 60).toString().padStart(2, '0');
  const secs = (displaySeconds % 60).toString().padStart(2, '0');
  const isWeb = Platform.OS === 'web';
  const bottomPad = isWeb ? 34 : insets.bottom;

  return (
    <Animated.View
      entering={SlideInDown.springify()}
      exiting={SlideOutDown}
      style={[styles.container, { bottom: 65 + bottomPad, backgroundColor: colors.card, borderColor: colors.border }]}
    >
      <Pressable 
        style={styles.pressable}
        onPress={() => {
           if (globalTimer.activeTaskId) {
             router.push({ pathname: '/focus/[id]', params: { id: globalTimer.activeTaskId } });
           }
        }}
      >
        <View style={styles.left}>
          <View style={[styles.dot, { backgroundColor: globalTimer.state === 'running' ? colors.primary : colors.destructive }]} />
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>
            {title}
          </Text>
        </View>
        
        <View style={styles.right}>
          <Text style={[styles.time, { color: colors.foreground }]}>
            {mins}:{secs}
          </Text>
          <Pressable 
             onPress={(e) => {
               e.stopPropagation();
               if (globalTimer.state === 'running') pauseGlobalTimer();
               else resumeGlobalTimer();
             }}
             style={[styles.btn, { backgroundColor: colors.primary + '20' }]}
             hitSlop={10}
          >
             {globalTimer.state === 'running' ? (
                <Pause size={14} color={colors.primary} strokeWidth={3} />
             ) : (
                <Play size={14} color={colors.primary} strokeWidth={3} style={{ marginLeft: 2 }} />
             )}
          </Pressable>
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 8,
    overflow: 'hidden',
    zIndex: 9999,
  },
  pressable: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 12,
    paddingHorizontal: 16,
  },
  left: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flex: 1,
    paddingRight: 12,
  },
  dot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  title: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    flexShrink: 1,
  },
  right: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  time: {
    fontFamily: 'Inter_700Bold',
    fontSize: 15,
    fontVariant: ['tabular-nums'],
  },
  btn: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
