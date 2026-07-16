import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { StatWidget } from './StatWidget';
import { CheckSquare, AlertCircle } from 'lucide-react-native';
import { Fonts } from '@/constants/theme';

interface TasksTabProps {
  colors: any;
  taskStats: any;
}

export const TasksTab = ({ colors, taskStats }: TasksTabProps) => {
  return (
    <View style={styles.tabContent}>
      <View style={styles.gridRow}>
        <StatWidget title="Completion Index" value={`${taskStats.completionRate}%`} subText={`${taskStats.completed} of ${taskStats.total} done`} icon={CheckSquare} color={colors.primary} colors={colors} />
        <StatWidget title="Task Backlog" value={taskStats.pending} subText="Tasks remaining" icon={AlertCircle} color={colors.businessColor} colors={colors} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20, alignItems: 'center', gap: 14 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, alignSelf: 'flex-start' }]}>Current Momentum</Text>
        <View style={[styles.circularGauge, { borderColor: colors.primary }]}>
          <Text style={{ fontSize: 32, fontFamily: Fonts.Heading.bold, color: colors.foreground }}>{taskStats.completionRate}%</Text>
          <Text style={{ fontSize: 10, fontFamily: Fonts.Body.medium, color: colors.mutedForeground, marginTop: 2, textTransform: 'uppercase' }}>Efficiency</Text>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Breakdown by Priority</Text>
        
        <View style={styles.listMetricRow}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[styles.rowLabel, { color: colors.foreground }]}>HIGH PRIORITY</Text>
              <Text style={{ color: colors.healthColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                {taskStats.high.total > 0 ? Math.round((taskStats.high.completed / taskStats.high.total) * 100) : 0}%
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.healthColor, width: `${taskStats.high.total > 0 ? (taskStats.high.completed / taskStats.high.total) * 100 : 0}%` }]} />
            </View>
          </View>
        </View>

        <View style={[styles.listMetricRow, { marginTop: 14 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[styles.rowLabel, { color: colors.foreground }]}>MEDIUM PRIORITY</Text>
              <Text style={{ color: colors.businessColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                {taskStats.medium.total > 0 ? Math.round((taskStats.medium.completed / taskStats.medium.total) * 100) : 0}%
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.businessColor, width: `${taskStats.medium.total > 0 ? (taskStats.medium.completed / taskStats.medium.total) * 100 : 0}%` }]} />
            </View>
          </View>
        </View>

        <View style={[styles.listMetricRow, { marginTop: 14 }]}>
          <View style={{ flex: 1, gap: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
              <Text style={[styles.rowLabel, { color: colors.foreground }]}>LOW PRIORITY</Text>
              <Text style={{ color: colors.craftColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
                {taskStats.low.total > 0 ? Math.round((taskStats.low.completed / taskStats.low.total) * 100) : 0}%
              </Text>
            </View>
            <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
              <View style={[styles.progressFill, { backgroundColor: colors.craftColor, width: `${taskStats.low.total > 0 ? (taskStats.low.completed / taskStats.low.total) * 100 : 0}%` }]} />
            </View>
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Life Area Distribution</Text>
        
        {taskStats.areaDistribution.map((item: any, idx: number) => {
          let areaColor = colors.primary;
          if (item.name === 'Business') areaColor = colors.businessColor;
          else if (item.name === 'Craft') areaColor = colors.craftColor;
          else if (item.name === 'Health') areaColor = colors.healthColor;
          else if (item.name === 'Mind') areaColor = colors.mindColor;
          else if (item.name === 'Learning') areaColor = colors.learningColor;

          return (
            <View key={item.name} style={[styles.listMetricRow, idx > 0 && { marginTop: 14 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[styles.rowLabel, { color: colors.foreground }]}>{item.name}</Text>
                  <Text style={{ color: areaColor, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>{item.rate}%</Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: areaColor, width: `${item.rate}%` }]} />
                </View>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 2 }}>
                  <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>{item.completed} of {item.total} tasks completed</Text>
                  {item.total > 0 && (
                    <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>
                      H: {item.highCompleted}/{item.highTotal}  •  M: {item.medCompleted}/{item.medTotal}  •  L: {item.lowCompleted}/{item.lowTotal}
                    </Text>
                  )}
                </View>
              </View>
            </View>
          );
        })}
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 16 }]}>Active Projects Breakdown</Text>
        
        {taskStats.projectDistribution.length === 0 ? (
          <Text style={{ color: colors.mutedForeground, fontSize: 12, textAlign: 'center', padding: 20 }}>
            No active projects with linked tasks found.
          </Text>
        ) : (
          taskStats.projectDistribution.map((item: any, idx: number) => (
            <View key={item.id} style={[styles.listMetricRow, idx > 0 && { marginTop: 14 }]}>
              <View style={{ flex: 1, gap: 4 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <Text style={[styles.rowLabel, { color: colors.foreground, flex: 1, marginRight: 8 }]} numberOfLines={1}>
                    {item.title}
                  </Text>
                  <Text style={{ color: colors.primary, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>{item.rate}%</Text>
                </View>
                <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
                  <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${item.rate}%` }]} />
                </View>
                <Text style={{ color: colors.mutedForeground, fontSize: 10 }}>{item.completed} of {item.total} project tasks completed</Text>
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
  progressTrack: {
    height: 6,
    borderRadius: 3,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 3,
  },
  circularGauge: {
    width: 130,
    height: 130,
    borderRadius: 65,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 10,
  },
  listMetricRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowLabel: {
    fontSize: 10,
    fontFamily: Fonts.Body.semiBold,
    letterSpacing: 0.3,
  }
});
