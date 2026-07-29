import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { Habit } from '@/types/atlas';
import { useColors } from '@/hooks/useColors';
import { Check, Flame, XCircle, TrendingUp, Ban } from 'lucide-react-native';

interface HabitRowProps {
  habit: Habit;
  logStatus?: string;
  currentStreak: number;
  onToggle: () => void;
  onPress: () => void;
}

export const HabitRow = React.memo(function HabitRow({ habit, logStatus, currentStreak, onToggle, onPress }: HabitRowProps) {
  const colors = useColors();

  const colorStr = habit.Color && habit.Color.length > 2 ? habit.Color : colors.primary;
  const isQuit = habit.habitType === 'quit';
  
  const isMissed = logStatus === 'missed';
  const isCompleted = logStatus === 'completed';
  const isLogged = isMissed || isCompleted;
  
  const cardBgColor = isLogged 
    ? (isMissed ? (colors.destructive || '#FF3B30') + '15' : colorStr + '15') 
    : colors.card;
    
  const cardBorderColor = isLogged 
    ? (isMissed ? (colors.destructive || '#FF3B30') + '40' : colorStr + '40') 
    : colors.foreground + '10';

  return (
    <Pressable 
      onPress={onPress}
      style={[
        styles.container, 
        { 
          backgroundColor: cardBgColor,
          borderColor: cardBorderColor,
          borderLeftColor: colorStr,
          shadowColor: colorStr,
        }
      ]}
    >
      <View style={[styles.iconWrap, { backgroundColor: isLogged ? 'transparent' : colorStr + '15' }]}>
        {isQuit ? <Ban size={20} color={colorStr} /> : <TrendingUp size={20} color={colorStr} />}
      </View>
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[styles.title, { color: colors.foreground }]} numberOfLines={1}>{habit.habitName}</Text>
          {currentStreak > 0 && (
            <View style={[styles.streakBadge, { backgroundColor: isQuit ? colors.destructive + '20' : colors.primary + '20' }]}>
              <Flame size={12} color={isQuit ? colors.destructive : colors.primary} />
              <Text style={[styles.streakText, { color: isQuit ? colors.destructive : colors.primary }]}>{currentStreak}</Text>
            </View>
          )}
        </View>
        {habit.frequency && (
          <Text style={[styles.subtitle, { color: colors.mutedForeground, marginTop: 4 }]}>
            {isQuit ? 'Quit: ' : 'Build: '}{habit.frequency}
          </Text>
        )}
      </View>

      <Pressable 
        onPress={onToggle}
        hitSlop={12}
        style={[
        styles.circle, 
        { 
          borderColor: isLogged ? (isMissed ? (colors.destructive || '#FF3B30') : colorStr) : colors.mutedForeground + '50',
          backgroundColor: isLogged ? (isMissed ? (colors.destructive || '#FF3B30') : colorStr) : 'transparent'
        }
      ]}>
        {isLogged && (isMissed ? <XCircle size={14} color="#FFF" /> : <Check size={14} color="#FFF" strokeWidth={3} />)}
      </Pressable>
    </Pressable>
  );
});

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderLeftWidth: 5,
    marginBottom: 10,
    gap: 14,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    flexShrink: 1,
  },
  subtitle: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    marginTop: 2,
    textTransform: 'capitalize'
  },
  circle: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 8,
    gap: 4,
  },
  streakText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  }
});
