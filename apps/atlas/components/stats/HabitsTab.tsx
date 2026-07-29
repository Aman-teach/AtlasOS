import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatWidget } from './StatWidget';
import { Award, Flame } from 'lucide-react-native';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

interface HabitsTabProps {
  colors: any;
  habitStatsSummary: any;
  isDesktop?: boolean;
}

function HabitRow({ h, colors, isDesktop }: { h: any; colors: any; isDesktop?: boolean }) {
  return (
    <View style={{ padding: isDesktop ? 20 : 16, borderRadius: 14, backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, gap: 10 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontSize: 16, fontFamily: Fonts.Body.semiBold, color: colors.foreground }}>{h.name}</Text>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4 }}>
            <Flame size={12} color={colors.healthColor} />
            <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{h.currentStreak}d streak · best {h.longestStreak}d</Text>
          </View>
        </View>
        <View style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, backgroundColor: h.completionRate >= 80 ? colors.primary + '15' : h.completionRate >= 50 ? colors.businessColor + '15' : colors.border }}>
          <Text style={{ color: h.completionRate >= 80 ? colors.primary : h.completionRate >= 50 ? colors.businessColor : colors.mutedForeground, fontSize: 15, fontFamily: Fonts.Body.bold }}>{h.completionRate}%</Text>
        </View>
      </View>
      {/* Progress bar */}
      <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.border + '60', overflow: 'hidden' }}>
        <LinearGradient
          colors={h.completionRate >= 80 ? [colors.primary, colors.primary + '70'] : h.completionRate >= 50 ? [colors.businessColor, colors.businessColor + '70'] : [colors.mutedForeground, colors.mutedForeground + '60']}
          style={{ height: '100%', width: `${h.completionRate}%`, borderRadius: 3 }}
          start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}
        />
      </View>
      {/* 7-day bubbles */}
      <View style={{ flexDirection: 'row', gap: 6 }}>
        {h.last7DaysMap.map((day: any) => {
          const isDone = day.status === 'completed' || day.status === 'done';
          const isMissed = day.status === 'missed';
          const dayL = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
          return (
            <View key={day.date} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
              <View style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: isDone ? colors.primary : isMissed ? colors.destructive + '18' : colors.border + '40', borderWidth: isDone ? 0 : 1.5, borderColor: isMissed ? colors.destructive + '60' : colors.border, alignItems: 'center', justifyContent: 'center' }}>
                {isDone && <Text style={{ fontSize: 11, color: '#fff', fontFamily: Fonts.Body.bold }}>✓</Text>}
                {isMissed && <Text style={{ fontSize: 12, color: colors.destructive, fontFamily: Fonts.Body.bold }}>×</Text>}
              </View>
              <Text style={{ fontSize: 11, color: isDone ? colors.primary : colors.mutedForeground, fontFamily: isDone ? Fonts.Body.semiBold : Fonts.Body.regular }}>{dayL}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export const HabitsTab = ({ colors, habitStatsSummary, isDesktop }: HabitsTabProps) => {
  const habits = habitStatsSummary.list;

  if (isDesktop) {
    return (
      <View style={{ gap: 20 }}>
        {/* KPI row */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {[
            { label: 'Overall Consistency', value: `${habitStatsSummary.consistency}%`, sub: 'logs completed', color: colors.primary, icon: Award },
            { label: 'Peak Streak', value: `${habitStatsSummary.bestStreak}d`, sub: 'all-time record', color: colors.healthColor, icon: Flame },
            { label: 'Active Habits', value: `${habits.length}`, sub: 'tracked routines', color: colors.craftColor, icon: Flame },
            { label: 'Avg Completion', value: habits.length > 0 ? `${Math.round(habits.reduce((s: number, h: any) => s + h.completionRate, 0) / habits.length)}%` : '0%', sub: 'per habit', color: colors.mindColor, icon: Award },
          ].map(item => (
            <View key={item.label} style={{ flex: 1, padding: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', gap: 4 }}>
              <LinearGradient colors={[item.color + '12', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
              <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: item.color + '18', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
                <item.icon size={17} color={item.color} strokeWidth={2.5} />
              </View>
              <Text style={{ fontSize: 34, fontFamily: Fonts.Heading.bold, color: colors.foreground, letterSpacing: -0.5 }}>{item.value}</Text>
              <Text style={{ fontSize: 13, color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: Fonts.Body.medium, marginTop: 4 }}>{item.label}</Text>
              <Text style={{ fontSize: 13, color: item.color, fontFamily: Fonts.Body.semiBold, marginTop: 4 }}>{item.sub}</Text>
            </View>
          ))}
        </View>

        {/* Habits grid — 2 columns */}
        <View style={{ padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 20 }}>Routine Tracker</Text>
          {habits.length === 0 ? (
            <Text style={{ color: colors.mutedForeground, textAlign: 'center', padding: 40, fontSize: 15 }}>No habits set up yet. Add habits on the Home dashboard.</Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
              {habits.map((h: any) => (
                <View key={h.id} style={{ width: 'calc(50% - 7px)' as any, minWidth: 280 }}>
                  <HabitRow h={h} colors={colors} isDesktop={isDesktop} />
                </View>
              ))}
            </View>
          )}
        </View>
      </View>
    );
  }

  // Mobile
  return (
    <View style={{ gap: 14 }}>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <StatWidget title="Consistency" value={`${habitStatsSummary.consistency}%`} subText="Logs completed" icon={Award} color={colors.primary} colors={colors} />
        <StatWidget title="Peak Streak" value={`${habitStatsSummary.bestStreak}d`} subText="All-time record" icon={Flame} color={colors.healthColor} colors={colors} />
      </View>
      <View style={{ padding: 20, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, gap: 14 }}>
        <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground }}>Routine Tracker</Text>
        {habits.length === 0 ? (
          <Text style={{ color: colors.mutedForeground, textAlign: 'center', padding: 24 }}>No habits yet.</Text>
        ) : (
          habits.map((h: any) => <HabitRow key={h.id} h={h} colors={colors} />)
        )}
      </View>
    </View>
  );
};
