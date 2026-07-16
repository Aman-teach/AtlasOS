import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatWidget } from './StatWidget';
import { Award, Flame } from 'lucide-react-native';
import { Fonts } from '@/constants/theme';

interface HabitsTabProps {
  colors: any;
  habitStatsSummary: any;
}

export const HabitsTab = ({ colors, habitStatsSummary }: HabitsTabProps) => {
  return (
    <View style={styles.tabContent}>
      <View style={styles.gridRow}>
        <StatWidget title="Overall Consistency" value={`${habitStatsSummary.consistency}%`} subText="Logs completed" icon={Award} color={colors.primary} colors={colors} />
        <StatWidget title="Peak Habit Streak" value={`${habitStatsSummary.bestStreak}d`} subText="All-time high" icon={Flame} color={colors.healthColor} colors={colors} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Routines Tracking</Text>
        
        {habitStatsSummary.list.length === 0 ? (
          <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', padding: 20 }}>
            No habits set up yet. Add habits on the Home dashboard to track consistency.
          </Text>
        ) : (
          habitStatsSummary.list.map((h: any, idx: number) => (
            <View key={h.id} style={[styles.habitBlockItem, idx > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border, paddingTop: 16, marginTop: 16 }]}>
              
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <View>
                  <Text style={[styles.habitName, { color: colors.foreground }]}>{h.name}</Text>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 2 }}>
                    <Flame size={12} color={colors.healthColor} />
                    <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>Streak: {h.currentStreak}d (Best: {h.longestStreak}d)</Text>
                  </View>
                </View>
                <View style={[styles.badge, { backgroundColor: h.completionRate >= 80 ? colors.primary + '18' : colors.businessColor + '18' }]}>
                  <Text style={{ color: h.completionRate >= 80 ? colors.primary : colors.businessColor, fontSize: 11, fontFamily: Fonts.Body.semiBold }}>
                    {h.completionRate}%
                  </Text>
                </View>
              </View>

              <View style={styles.weekBubblesRow}>
                {h.last7DaysMap.map((day: any) => {
                  const isDone = day.status === 'completed' || day.status === 'done';
                  const isMissed = day.status === 'missed';
                  const dayLabel = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
                  return (
                    <View key={day.date} style={{ alignItems: 'center', gap: 4 }}>
                      <Text style={{ fontSize: 9, color: colors.mutedForeground }}>{dayLabel}</Text>
                      <View style={[
                        styles.habitBubbleDot,
                        {
                          borderColor: isDone ? colors.primary : isMissed ? colors.healthColor : colors.border,
                          backgroundColor: isDone ? colors.primary : isMissed ? colors.healthColor + '20' : 'transparent',
                          borderWidth: isDone ? 0 : 1
                        }
                      ]}>
                        {isDone && <Text style={{ fontSize: 7, color: colors.primaryForeground, fontFamily: Fonts.Body.bold }}>✓</Text>}
                        {isMissed && <Text style={{ fontSize: 8, color: colors.healthColor, fontFamily: Fonts.Body.bold }}>×</Text>}
                      </View>
                    </View>
                  );
                })}
              </View>
            </View>
          ))
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: {
    gap: 16,
  },
  gridRow: {
    flexDirection: 'row',
    gap: 12,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: Fonts.Heading.semiBold,
    letterSpacing: 0.2,
  },
  habitBlockItem: {
    gap: 12,
  },
  habitName: {
    fontSize: 14,
    fontFamily: Fonts.Body.semiBold,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  weekBubblesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 6,
    paddingHorizontal: 4,
  },
  habitBubbleDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  }
});
