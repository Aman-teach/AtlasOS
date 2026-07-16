import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { StatWidget } from './StatWidget';
import { Clock, Zap, Flame } from 'lucide-react-native';
import { Fonts, UI } from '@/constants/theme';
import { Calendar as RNCalendar } from 'react-native-calendars';
import Svg, { Circle } from 'react-native-svg';

interface FocusTabProps {
  colors: any;
  focusStats: any;
  goalStats: any;
  focusChartData: any;
  recordsGrid: (string | null)[][];
  todayStr: string;
  dailyFocusGoal: number;
  chartMode: 'Daily' | 'Weekly';
  setChartMode: (mode: 'Daily' | 'Weekly') => void;
  setIsGoalModalVisible: (v: boolean) => void;
}

export const FocusTab = ({ 
  colors, focusStats, goalStats, focusChartData, recordsGrid, 
  todayStr, dailyFocusGoal, chartMode, setChartMode, setIsGoalModalVisible 
}: FocusTabProps) => {
  return (
    <View style={styles.tabContent}>
      <View style={styles.gridRow}>
        <StatWidget title="Deep Focus Today" value={`${focusStats.todayFocusHours} hrs`} subText={`${focusStats.todayPomos} blocks logged`} icon={Clock} color={colors.primary} colors={colors} />
        <StatWidget title="Weekly Leverage" value={`${focusStats.weekFocusHours} hrs`} subText={`${focusStats.weekPomos} blocks logged`} icon={Zap} color={colors.craftColor} colors={colors} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
          <View style={{ flex: 1, paddingRight: 16 }}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Daily Focus Target</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 2 }}>Target: {Math.round(dailyFocusGoal / 60 * 10) / 10} hrs daily focus time</Text>
          </View>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.primary + '20' }}>
            <Flame color={colors.primary} size={20} />
          </View>
        </View>

        <View style={{ marginBottom: 16 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
            <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Today's Progress</Text>
            <Text style={{ color: colors.foreground, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
              {Math.floor(focusStats.todayFocusMin / 60)}h {focusStats.todayFocusMin % 60}m / {Math.floor(dailyFocusGoal / 60)}h {dailyFocusGoal % 60 > 0 ? `${dailyFocusGoal % 60}m` : ''}
            </Text>
          </View>
          <View style={[styles.progressTrack, { backgroundColor: colors.border }]}>
            <View style={[styles.progressFill, { backgroundColor: colors.primary, width: `${Math.min(100, Math.round(focusStats.todayFocusMin / dailyFocusGoal * 100))}%` }]} />
          </View>
          <Text style={{ color: colors.mutedForeground, fontSize: 10, marginTop: 6, alignSelf: 'flex-end' }}>
            {Math.min(100, Math.round(focusStats.todayFocusMin / dailyFocusGoal * 100))}%
          </Text>
        </View>
          
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 4 }}>
          {goalStats.weeklyGoalSuccess.map((day: any) => {
            const dayLetter = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
            const isTodayDay = day.date === todayStr;
            return (
              <View key={day.date} style={{ alignItems: 'center', gap: 6 }}>
                <Text style={{ fontSize: 10, color: isTodayDay ? colors.primary : colors.mutedForeground, fontFamily: Fonts.Body.semiBold }}>{dayLetter}</Text>
                <View style={[
                  styles.bubbleDot,
                  {
                    borderColor: day.mins > 0 ? (day.met ? colors.primary : colors.craftColor) : colors.border,
                    backgroundColor: day.mins > 0 ? (day.met ? colors.primary : colors.craftColor + '30') : 'transparent',
                    borderWidth: day.mins > 0 ? 0 : 1
                  }
                ]}>
                  {day.met && <Text style={{ fontSize: 8, color: colors.primaryForeground, fontFamily: Fonts.Body.bold }}>✓</Text>}
                </View>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Focus Duration</Text>
          <View style={[styles.miniToggleBar, { backgroundColor: colors.background, borderColor: colors.border }]}>
            {['Daily', 'Weekly'].map(mode => {
              const active = chartMode === mode;
              return (
                <Pressable key={mode} onPress={() => setChartMode(mode as any)} style={[styles.miniToggleBtn, active && { backgroundColor: colors.card }]}>
                  <Text style={{ color: active ? colors.foreground : colors.mutedForeground, fontSize: 10, fontFamily: Fonts.Body.semiBold }}>{mode}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <View style={styles.chartWrapper}>
          {focusChartData.data.map((hVal: number, idx: number) => {
            const maxHeight = 120;
            const maxVal = Math.max(...focusChartData.data, 1);
            const barHeight = (hVal / maxVal) * maxHeight;
            return (
              <View key={idx} style={{ alignItems: 'center', gap: 8 }}>
                <Text style={{ fontSize: 10, color: colors.mutedForeground }}>{hVal}h</Text>
                <View style={[styles.barTrack, { height: maxHeight, backgroundColor: colors.border }]}>
                  <View style={[styles.barFillVertical, { height: barHeight, backgroundColor: colors.primary }]} />
                </View>
                <Text style={{ fontSize: 11, fontFamily: Fonts.Body.semiBold, color: colors.foreground }}>{focusChartData.labels[idx]}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 4 }]}>Hourly Focus Density</Text>
        <Text style={{ color: colors.mutedForeground, fontSize: 11, marginBottom: 16 }}>Intensity mapping of focused hours over the past 7 days.</Text>
        
        <View style={styles.heatmapWrapper}>
          <View style={styles.heatmapXAxis}>
            {[0, 4, 8, 12, 16, 20].map(h => (
              <Text key={h} style={[styles.heatmapLabel, { color: colors.mutedForeground, left: `${(h / 24) * 100}%` as any }]}>
                {h}:00
              </Text>
            ))}
          </View>
          
          <View style={[styles.heatmapGrid, { borderColor: colors.border }]}>
            {recordsGrid.map((row, rIndex) => (
              <View key={rIndex} style={styles.heatmapRow}>
                {row.map((cellColor, cIndex) => (
                  <View 
                    key={cIndex} 
                    style={[
                      styles.heatmapCell, 
                      { 
                        backgroundColor: cellColor || 'transparent',
                        borderRightColor: colors.border + '15',
                        borderBottomColor: colors.border + '15',
                      }
                    ]} 
                  />
                ))}
              </View>
            ))}
          </View>
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 16 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 12 }}>
          <View style={{ flex: 1, paddingRight: 16 }}>
            <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Focus Time Goal</Text>
            <Text style={{ color: colors.mutedForeground, fontSize: 11, marginTop: 4, lineHeight: 16 }}>
              Focus Days: {goalStats.focusDaysCount} days, Completed Goal Days: {goalStats.goalMetCount} days, Goal Completion Rate: {goalStats.rate}%
            </Text>
          </View>
          <Pressable onPress={() => setIsGoalModalVisible(true)} style={{ backgroundColor: colors.background, borderWidth: 1, borderColor: colors.border, paddingHorizontal: 12, paddingVertical: 6, borderRadius: UI.radius }}>
            <Text style={{ color: colors.primary, fontSize: 12, fontFamily: Fonts.Body.semiBold }}>
              Goal: {Math.floor(dailyFocusGoal / 60)}H{dailyFocusGoal % 60 > 0 ? ` ${dailyFocusGoal % 60}M` : ''}
            </Text>
          </Pressable>
        </View>

        <RNCalendar
          current={todayStr}
          theme={{
            calendarBackground: 'transparent',
            textSectionTitleColor: colors.mutedForeground,
            selectedDayBackgroundColor: colors.primary,
            selectedDayTextColor: colors.primaryForeground,
            todayTextColor: colors.primary,
            dayTextColor: colors.foreground,
            textDisabledColor: colors.mutedForeground,
            arrowColor: colors.foreground,
            monthTextColor: colors.foreground,
            textDayFontFamily: Fonts.Body.regular,
            textMonthFontFamily: Fonts.Heading.medium,
            textDayHeaderFontFamily: Fonts.Body.semiBold,
            textDayFontSize: 12,
            textMonthFontSize: 14,
            textDayHeaderFontSize: 11
          }}
          dayComponent={({ date, state }: any) => {
            const mins = goalStats.dailyMins[date.dateString] || 0;
            const progress = Math.min(mins / dailyFocusGoal, 1);
            const radius = 14;
            const strokeWidth = 2.5;
            const circumference = 2 * Math.PI * radius;
            const strokeDashoffset = circumference - (progress * circumference);

            return (
              <View style={{ alignItems: 'center', justifyContent: 'center', height: 36, width: 36 }}>
                {progress > 0 && (
                  <Svg width={36} height={36} style={{ position: 'absolute' }}>
                    <Circle cx="18" cy="18" r={radius} stroke={colors.border} strokeWidth={strokeWidth} fill="transparent" />
                    <Circle 
                      cx="18" cy="18" r={radius} 
                      stroke={progress >= 1 ? colors.primary : colors.healthColor} 
                      strokeWidth={strokeWidth} 
                      fill={progress >= 1 ? colors.primary + '15' : 'transparent'} 
                      strokeDasharray={`${circumference} ${circumference}`} 
                      strokeDashoffset={strokeDashoffset} 
                      strokeLinecap="round" 
                      transform="rotate(-90 18 18)" 
                    />
                  </Svg>
                )}
                <Text style={{ 
                  textAlign: 'center', 
                  color: state === 'disabled' ? colors.border : (state === 'today' ? colors.primary : colors.foreground), 
                  fontFamily: state === 'today' ? Fonts.Body.semiBold : Fonts.Body.regular,
                  fontSize: 12
                }}>
                  {date.day}
                </Text>
              </View>
            );
          }}
        />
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
  bubbleDot: {
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniToggleBar: {
    flexDirection: 'row',
    borderRadius: 6,
    borderWidth: 1,
    padding: 2,
  },
  miniToggleBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 4,
  },
  chartWrapper: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
    marginTop: 10,
  },
  barTrack: {
    width: 20,
    borderRadius: 10,
    overflow: 'hidden',
    justifyContent: 'flex-end',
  },
  barFillVertical: {
    width: '100%',
    borderRadius: 10,
  },
  heatmapWrapper: {
    marginTop: 8,
  },
  heatmapXAxis: {
    height: 16,
    width: '100%',
    position: 'relative',
    marginBottom: 4,
  },
  heatmapLabel: {
    position: 'absolute',
    fontSize: 9,
    transform: [{ translateX: -10 }],
  },
  heatmapGrid: {
    borderWidth: 1,
    borderBottomWidth: 0,
    borderRightWidth: 0,
  },
  heatmapRow: {
    flexDirection: 'row',
    height: 16,
  },
  heatmapCell: {
    flex: 1,
    borderRightWidth: 1,
    borderBottomWidth: 1,
  }
});
