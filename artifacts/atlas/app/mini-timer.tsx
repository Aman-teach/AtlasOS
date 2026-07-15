import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';
import { Fonts } from '@/constants/theme';

export default function MiniTimerScreen() {
  const colors = useColors();
  const [seconds, setSeconds] = useState(0);
  const [state, setState] = useState('idle');
  const [task, setTask] = useState('Focus Timer');

  useEffect(() => {
    // Only works on web
    if (typeof window === 'undefined') return;

    const bc = new BroadcastChannel('atlas_timer');
    bc.onmessage = (e) => {
      if (e.data.type === 'TICK') {
        setSeconds(e.data.seconds);
        setState(e.data.state);
        if (e.data.taskTitle) setTask(e.data.taskTitle);
      }
    };
    return () => bc.close();
  }, []);

  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  const timeStr = `${m}:${s.toString().padStart(2, '0')}`;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Text style={[styles.task, { color: colors.mutedForeground, fontFamily: Fonts.Body.medium }]} numberOfLines={1}>
        {task}
      </Text>
      <Text style={[styles.time, { color: state === 'running' ? '#10B981' : colors.foreground, fontFamily: Fonts.Heading.bold }]}>
        {timeStr}
      </Text>
      <Text style={[styles.status, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>
        {state === 'running' ? 'Running' : state === 'paused' ? 'Paused' : 'Waiting for timer...'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 16,
  },
  task: {
    fontSize: 14,
    marginBottom: 8,
    opacity: 0.8,
  },
  time: {
    fontSize: 72,
    lineHeight: 80,
  },
  status: {
    fontSize: 13,
    marginTop: 12,
    opacity: 0.5,
  }
});
