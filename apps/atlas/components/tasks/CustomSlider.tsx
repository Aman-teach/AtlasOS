import React from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, { 
  useSharedValue, 
  useAnimatedStyle, 
  withSpring, 
  runOnJS 
} from 'react-native-reanimated';
import { useColors } from '@/hooks/useColors';
import * as Haptics from 'expo-haptics';

interface Props {
  value: number; // 1 to 120
  onChange: (val: number) => void;
  min?: number;
  max?: number;
  label?: string;
  unit?: string;
}

export function CustomSlider({ value, onChange, min = 1, max = 120, label, unit = 'm' }: Props) {
  const colors = useColors();
  const SLIDER_WIDTH = 300;
  const KNOB_SIZE = 28;
  
  const translateX = useSharedValue(((value - min) / (max - min)) * SLIDER_WIDTH);
  const isDragging = useSharedValue(false);

  // When props change from outside (e.g., initial render)
  React.useEffect(() => {
    translateX.value = withSpring(((value - min) / (max - min)) * SLIDER_WIDTH, { damping: 20 });
  }, [value, min, max]);

  const panGesture = Gesture.Pan()
    .onBegin(() => {
      isDragging.value = true;
    })
    .onChange((event) => {
      let newX = translateX.value + event.changeX;
      if (newX < 0) newX = 0;
      if (newX > SLIDER_WIDTH) newX = SLIDER_WIDTH;
      translateX.value = newX;
      
      const rawVal = min + (newX / SLIDER_WIDTH) * (max - min);
      const snappedVal = Math.round(rawVal);
      
      if (snappedVal !== value) {
        runOnJS(Haptics.impactAsync)(Haptics.ImpactFeedbackStyle.Light);
        runOnJS(onChange)(snappedVal);
      }
    })
    .onFinalize(() => {
      isDragging.value = false;
      const rawVal = min + (translateX.value / SLIDER_WIDTH) * (max - min);
      const snappedVal = Math.round(rawVal);
      translateX.value = withSpring(((snappedVal - min) / (max - min)) * SLIDER_WIDTH, { damping: 20 });
    });

  const animatedKnobStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: translateX.value },
      { scale: withSpring(isDragging.value ? 1.2 : 1) }
    ],
  }));

  const animatedFillStyle = useAnimatedStyle(() => ({
    width: translateX.value + KNOB_SIZE / 2,
  }));

  return (
    <View style={styles.container}>
      {label && (
        <View style={styles.labelRow}>
          <Text style={[styles.label, { color: colors.mutedForeground }]}>{label}</Text>
          <Text style={[styles.valueText, { color: colors.foreground }]}>{value}{unit}</Text>
        </View>
      )}
      
      <GestureDetector gesture={panGesture}>
        <View style={[styles.trackContainer, { width: SLIDER_WIDTH + KNOB_SIZE }]}>
          <View style={[styles.track, { backgroundColor: colors.border }]} />
          <Animated.View style={[styles.fill, { backgroundColor: colors.primary }, animatedFillStyle]} />
          <Animated.View style={[
            styles.knob, 
            { backgroundColor: colors.card, borderColor: colors.primary },
            animatedKnobStyle
          ]} />
        </View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 12,
    alignItems: 'center',
    width: '100%',
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    width: 300,
    marginBottom: 16,
    alignItems: 'baseline',
  },
  label: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  valueText: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
  },
  trackContainer: {
    height: 40,
    justifyContent: 'center',
  },
  track: {
    position: 'absolute',
    height: 6,
    width: 300,
    left: 14,
    borderRadius: 3,
  },
  fill: {
    position: 'absolute',
    height: 6,
    left: 14,
    borderRadius: 3,
  },
  knob: {
    position: 'absolute',
    width: 28,
    height: 28,
    borderRadius: 14,
    borderWidth: 2,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.15,
    shadowRadius: 4,
    elevation: 4,
  }
});
