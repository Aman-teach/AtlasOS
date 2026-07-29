import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatWidget } from './StatWidget';
import { CheckSquare, AlertCircle, TrendingUp, Layers } from 'lucide-react-native';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle } from 'react-native-svg';

interface TasksTabProps {
  colors: any;
  taskStats: any;
  isDesktop?: boolean;
}

function RingGauge({ pct, size, color, colors }: { pct: number; size: number; color: string; colors: any }) {
  const r = (size - 20) / 2;
  const circ = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute' }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={colors.border} strokeWidth={10} fill="transparent" />
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={10} fill="transparent"
          strokeDasharray={`${circ} ${circ}`}
          strokeDashoffset={circ * (1 - Math.min(pct / 100, 1))}
          strokeLinecap="round" transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </Svg>
      <View style={{ alignItems: 'center' }}>
        <Text style={{ fontSize: size * 0.25, fontFamily: Fonts.Heading.bold, color: colors.foreground, letterSpacing: -1 }}>{pct}%</Text>
        <Text style={{ fontSize: 12, color: colors.mutedForeground, fontFamily: Fonts.Body.medium, textTransform: 'uppercase', letterSpacing: 0.6 }}>efficiency</Text>
      </View>
    </View>
  );
}

function BarRow({ label, rate, completed, total, color, colors }: any) {
  return (
    <View style={{ gap: 6, marginBottom: 16 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
          <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: Fonts.Body.medium }}>{label}</Text>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>{completed}/{total}</Text>
          <Text style={{ color, fontSize: 15, fontFamily: Fonts.Body.bold, minWidth: 40, textAlign: 'right' }}>{rate}%</Text>
        </View>
      </View>
      <View style={{ height: 8, borderRadius: 4, backgroundColor: color + '20', overflow: 'hidden' }}>
        <LinearGradient colors={[color, color + '70']} style={{ height: '100%', width: `${rate}%`, borderRadius: 4 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
      </View>
    </View>
  );
}

export const TasksTab = ({ colors, taskStats, isDesktop }: TasksTabProps) => {
  const priorityRows = [
    { label: 'High Priority', color: colors.healthColor, rate: taskStats.high.total > 0 ? Math.round((taskStats.high.completed / taskStats.high.total) * 100) : 0, completed: taskStats.high.completed, total: taskStats.high.total },
    { label: 'Medium Priority', color: colors.businessColor, rate: taskStats.medium.total > 0 ? Math.round((taskStats.medium.completed / taskStats.medium.total) * 100) : 0, completed: taskStats.medium.completed, total: taskStats.medium.total },
    { label: 'Low Priority', color: colors.craftColor, rate: taskStats.low.total > 0 ? Math.round((taskStats.low.completed / taskStats.low.total) * 100) : 0, completed: taskStats.low.completed, total: taskStats.low.total },
  ];

  const areaColors: Record<string, string> = { Business: colors.businessColor, Craft: colors.craftColor, Health: colors.healthColor, Mind: colors.mindColor, Learning: colors.learningColor };

  if (isDesktop) {
    return (
      <View style={{ gap: 20 }}>
        {/* Row 1: 4 KPIs */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          {[
            { label: 'Completion Rate', value: `${taskStats.completionRate}%`, sub: `${taskStats.completed} done`, color: colors.primary, icon: CheckSquare },
            { label: 'Task Backlog', value: `${taskStats.pending}`, sub: 'remaining', color: colors.businessColor, icon: AlertCircle },
            { label: 'Total Tasks', value: `${taskStats.total}`, sub: 'tracked', color: colors.craftColor, icon: Layers },
            { label: 'High Priority Done', value: `${taskStats.high.completed}/${taskStats.high.total}`, sub: 'high leverage', color: colors.healthColor, icon: TrendingUp },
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

        {/* Row 2: Ring gauge + Priority breakdown */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1, padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', alignItems: 'center', gap: 8 }}>
            <LinearGradient colors={[colors.primary + '08', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
            <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, alignSelf: 'flex-start' }}>Current Momentum</Text>
            <RingGauge pct={taskStats.completionRate} size={180} color={colors.primary} colors={colors} />
            <Text style={{ color: colors.mutedForeground, fontSize: 14, textAlign: 'center' }}>{taskStats.completed} of {taskStats.total} tasks completed</Text>
          </View>

          <View style={{ flex: 2, padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 20 }}>Priority Breakdown</Text>
            {priorityRows.map(row => <BarRow key={row.label} {...row} colors={colors} />)}
          </View>
        </View>

        {/* Row 3: Life areas + Projects side by side */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <View style={{ flex: 1, padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 20 }}>Life Area Distribution</Text>
            {taskStats.areaDistribution.map((item: any) => (
              <BarRow key={item.name} label={item.name} rate={item.rate} completed={item.completed} total={item.total} color={areaColors[item.name] ?? colors.primary} colors={colors} />
            ))}
          </View>

          <View style={{ flex: 1, padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
            <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 20 }}>Active Projects</Text>
            {taskStats.projectDistribution.length === 0 ? (
              <Text style={{ color: colors.mutedForeground, fontSize: 15, textAlign: 'center', paddingVertical: 24 }}>No active projects with linked tasks found.</Text>
            ) : (
              taskStats.projectDistribution.map((item: any) => (
                <BarRow key={item.id} label={item.title} rate={item.rate} completed={item.completed} total={item.total} color={colors.primary} colors={colors} />
              ))
            )}
          </View>
        </View>
      </View>
    );
  }

  // Mobile layout
  return (
    <View style={styles.tabContent}>
      <View style={styles.gridRow}>
        <StatWidget title="Completion Rate" value={`${taskStats.completionRate}%`} subText={`${taskStats.completed} done`} icon={CheckSquare} color={colors.primary} colors={colors} />
        <StatWidget title="Task Backlog" value={taskStats.pending} subText="remaining" icon={AlertCircle} color={colors.businessColor} colors={colors} />
      </View>
      <View style={{ padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', overflow: 'hidden' }}>
        <LinearGradient colors={[colors.primary + '08', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
        <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, alignSelf: 'flex-start', marginBottom: 16 }}>Current Momentum</Text>
        <RingGauge pct={taskStats.completionRate} size={160} color={colors.primary} colors={colors} />
      </View>
      <View style={{ padding: 20, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
        <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 18 }}>Priority Breakdown</Text>
        {priorityRows.map(row => <BarRow key={row.label} {...row} colors={colors} />)}
      </View>
      <View style={{ padding: 20, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
        <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 18 }}>Life Area Distribution</Text>
        {taskStats.areaDistribution.map((item: any) => (
          <BarRow key={item.name} label={item.name} rate={item.rate} completed={item.completed} total={item.total} color={areaColors[item.name] ?? colors.primary} colors={colors} />
        ))}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: { gap: 14 },
  gridRow: { flexDirection: 'row', gap: 12 },
});
