import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';

interface TaskListHeaderProps {
  estimatedMinutes: number;
  incompleteCount: number;
  timeSpentMinutes: number;
  completedCount: number;
}

export function TaskListHeader({ estimatedMinutes, incompleteCount, timeSpentMinutes, completedCount }: TaskListHeaderProps) {
  const colors = useColors();

  const formatTime = (totalMin: number) => {
    if (!totalMin) return '00:00';
    const h = Math.floor(totalMin / 60).toString().padStart(2, '0');
    const m = (totalMin % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  };

  const StatItem = ({ label, value, color }: { label: string, value: string | number, color: string }) => (
    <View style={styles.statItem}>
      <Text style={[styles.statValue, { color }]}>{value}</Text>
      <Text style={[styles.statLabel, { color: colors.mutedForeground }]}>{label}</Text>
    </View>
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <StatItem 
        label="Estimated Time" 
        value={formatTime(estimatedMinutes)} 
        color={colors.destructive} // Matching the reference screenshot red color for stats, or primary
      />
      <StatItem 
        label="Incomplete Tasks" 
        value={incompleteCount} 
        color={colors.destructive} 
      />
      <StatItem 
        label="Time Spent" 
        value={formatTime(timeSpentMinutes)} 
        color={colors.destructive} 
      />
      <StatItem 
        label="Completed Tasks" 
        value={completedCount} 
        color={colors.destructive} 
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    padding: 16,
    gap: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statItem: {
    alignItems: 'center',
    flex: 1,
    minWidth: '40%',
  },
  statValue: {
    fontSize: 24,
    fontFamily: 'Inter_600SemiBold',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  statLabel: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
    textAlign: 'center',
  }
});
