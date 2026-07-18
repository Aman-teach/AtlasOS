import React, { useEffect } from 'react';
import { View, StyleSheet, Text } from 'react-native';
import { Image } from 'expo-image';
import Animated, { useSharedValue, useAnimatedStyle, withRepeat, withSequence, withTiming, Easing, FadeIn } from 'react-native-reanimated';
import { Fonts } from '@/constants/theme';
import { useColors } from '@/hooks/useColors';

export type MascotState = 'idle' | 'thinking' | 'sleeping' | 'focus' | 'celebrate';

interface Props {
  state?: MascotState;
  message?: string;
  size?: number;
}

const MASCOT_IMAGES = {
  idle: require('@/assets/images/mascot_idle.png'),
  thinking: require('@/assets/images/mascot_thinking.png'),
  sleeping: require('@/assets/images/mascot_sleeping.png'),
  focus: require('@/assets/images/mascot_focus.png'),
  celebrate: require('@/assets/images/mascot_celebrate.png'),
};

export function Mascot({ state = 'idle', message, size = 180 }: Props) {
  const colors = useColors();
  const floatY = useSharedValue(0);

  useEffect(() => {
    // Gentle floating animation
    floatY.value = withRepeat(
      withSequence(
        withTiming(-10, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 2000, easing: Easing.inOut(Easing.ease) })
      ),
      -1,
      true
    );
  }, []);

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: floatY.value }]
  }));

  return (
    <Animated.View entering={FadeIn.duration(800)} style={styles.container}>
      <Animated.View style={animatedStyle}>
        <Image
          source={MASCOT_IMAGES[state]}
          style={{ width: size, height: size }}
          contentFit="contain"
          transition={500}
        />
      </Animated.View>
      {message && (
        <Text style={[styles.message, { color: colors.mutedForeground }]}>
          {message}
        </Text>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 20,
    gap: 16,
  },
  message: {
    fontFamily: Fonts.Body.medium,
    fontSize: Fonts.Size.body,
    textAlign: 'center',
    opacity: 0.8,
  }
});
