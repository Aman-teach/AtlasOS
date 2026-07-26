import React from 'react';
import { View, Text, StyleSheet, Pressable } from 'react-native';
import { StatWidget } from './StatWidget';
import { Clock, Zap, Flame, Target, TrendingUp, Award } from 'lucide-react-native';
import { Fonts, UI } from '@/constants/theme';
import { Calendar as RNCalendar } from 'react-native-calendars';
import Svg, { Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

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
  isDesktop?: boolean;
}

export const FocusTab = ({ 
  colors, focusStats, goalStats, focusChartData, recordsGrid, 
  todayStr, dailyFocusGoal, chartMode, setChartMode, setIsGoalModalVisible, isDesktop 
}: FocusTabProps) => {
  const todayProgress = Math.min(100, Math.round((focusStats.todayFocusMin / dailyFocusGoal) * 100));
  const goalRate = goalStats.rate ?? 0;

  // ── DESKTOP LAYOUT ────────────────────────────────────────────────────────
  if (isDesktop) {
    return (
      <View style={{ gap: 20 }}>
        {/* Row 1: 4 KPI tiles */}
        <View style={{ flexDirection: 'row', gap: 16 }}>
          <KpiTile label="Deep Focus Today" value={`${focusStats.todayFocusHours}h`} sub={`${focusStats.todayPomos} sessions`} color={colors.primary} icon={Clock} colors={colors} />
          <KpiTile label="Weekly Total" value={`${focusStats.weekFocusHours}h`} sub={`${focusStats.weekPomos} sessions`} color={colors.craftColor} icon={Zap} colors={colors} />
          <KpiTile label="Goal Completion" value={`${goalRate}%`} sub={`${goalStats.goalMetCount} days hit`} color={colors.healthColor} icon={Award} colors={colors} />
          <KpiTile label="Daily Target" value={`${Math.floor(dailyFocusGoal / 60)}h`} sub="per day goal" color={colors.mindColor} icon={Target} colors={colors} onPress={() => setIsGoalModalVisible(true)} />
        </View>

        {/* Row 2: Chart + Target Progress side by side */}
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'stretch' }}>
          {/* Bar chart — wider */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 24, flex: 2 }]}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 }}>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focus Duration</Text>
              <View style={[styles.toggle, { backgroundColor: colors.background, borderColor: colors.border }]}>
                {['Daily', 'Weekly'].map(mode => {
                  const active = chartMode === mode;
                  return (
                    <Pressable key={mode} onPress={() => setChartMode(mode as any)} style={[styles.toggleBtn, active && { backgroundColor: colors.primary }]}>
                      <Text style={{ color: active ? colors.primaryForeground : colors.mutedForeground, fontSize: 13, fontFamily: Fonts.Body.semiBold }}>{mode}</Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'flex-end', gap: 8, height: 140 }}>
              {focusChartData.data.map((hVal: number, idx: number) => {
                const maxVal = Math.max(...focusChartData.data, 1);
                const barH = Math.max(4, (hVal / maxVal) * 120);
                const isMax = hVal === maxVal && hVal > 0;
                return (
                  <View key={idx} style={{ flex: 1, alignItems: 'center', gap: 6 }}>
                    <Text style={{ fontSize: 12, color: isMax ? colors.primary : colors.mutedForeground, fontFamily: Fonts.Body.semiBold }}>{hVal > 0 ? `${hVal}h` : ''}</Text>
                    <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', width: '100%' }}>
                      <View style={{ height: barH, width: '70%', borderRadius: 6, overflow: 'hidden' }}>
                        <LinearGradient colors={hVal > 0 ? [colors.primary, colors.primary + '60'] : [colors.border, colors.border]} style={{ flex: 1 }} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                      </View>
                    </View>
                    <Text style={{ fontSize: 13, color: colors.mutedForeground, fontFamily: Fonts.Body.semiBold }}>{focusChartData.labels[idx]}</Text>
                  </View>
                );
              })}
            </View>
          </View>

          {/* Daily target progress */}
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 24, flex: 1 }]}>
            <Text style={[styles.cardTitle, { color: colors.foreground, marginBottom: 20 }]}>Today's Target</Text>
            <View style={{ alignItems: 'center', gap: 12 }}>
              <View style={{ position: 'relative', alignItems: 'center', justifyContent: 'center' }}>
                <Svg width={140} height={140}>
                  <Circle cx="70" cy="70" r="58" stroke={colors.border} strokeWidth={10} fill="transparent" />
                  <Circle cx="70" cy="70" r="58" stroke={colors.primary} strokeWidth={10} fill="transparent"
                    strokeDasharray={`${2 * Math.PI * 58} ${2 * Math.PI * 58}`}
                    strokeDashoffset={2 * Math.PI * 58 * (1 - todayProgress / 100)}
                    strokeLinecap="round" transform="rotate(-90 70 70)"
                  />
                </Svg>
                <View style={{ position: 'absolute', alignItems: 'center' }}>
                  <Text style={{ fontSize: 32, fontFamily: Fonts.Heading.bold, color: colors.foreground, letterSpacing: -1 }}>{todayProgress}%</Text>
                  <Text style={{ fontSize: 12, color: colors.mutedForeground, fontFamily: Fonts.Body.medium }}>complete</Text>
                </View>
              </View>
              <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>
                {Math.floor(focusStats.todayFocusMin / 60)}h {focusStats.todayFocusMin % 60}m of {Math.floor(dailyFocusGoal / 60)}h goal
              </Text>
              {/* Week dots */}
              <View style={{ flexDirection: 'row', gap: 6, marginTop: 8 }}>
                {goalStats.weeklyGoalSuccess.map((day: any) => {
                  const dayL = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
                  return (
                    <View key={day.date} style={{ alignItems: 'center', gap: 4 }}>
                      <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: day.met ? colors.primary : day.mins > 0 ? colors.craftColor + '40' : colors.border + '40', borderWidth: day.mins > 0 && !day.met ? 1.5 : 0, borderColor: colors.craftColor, alignItems: 'center', justifyContent: 'center' }}>
                        {day.met && <Text style={{ fontSize: 10, color: '#fff', fontFamily: Fonts.Body.bold }}>✓</Text>}
                      </View>
                      <Text style={{ fontSize: 11, color: colors.mutedForeground }}>{dayL}</Text>
                    </View>
                  );
                })}
              </View>
            </View>
          </View>
        </View>

        {/* Row 3: Heatmap full width */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 24 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Hourly Focus Density</Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 13, marginTop: 4 }}>Intensity of focus across 24 hours — past 7 days</Text>
            </View>
            <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
              <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: colors.border + '60' }} />
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>None</Text>
              <View style={{ width: 8, height: 8, borderRadius: 2, backgroundColor: colors.primary + '60', marginLeft: 6 }} />
              <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Active</Text>
            </View>
          </View>
          <View style={{ marginTop: 4 }}>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 6 }}>
              {[0, 3, 6, 9, 12, 15, 18, 21].map(h => (
                <Text key={h} style={{ fontSize: 12, color: colors.mutedForeground }}>{h}:00</Text>
              ))}
            </View>
            <View style={{ gap: 3 }}>
              {recordsGrid.map((row, rIndex) => (
                <View key={rIndex} style={{ flexDirection: 'row', gap: 3 }}>
                  {row.map((cellColor, cIndex) => (
                    <View key={cIndex} style={{ flex: 1, height: 20, borderRadius: 4, backgroundColor: cellColor || colors.border + '30' }} />
                  ))}
                </View>
              ))}
            </View>
          </View>
        </View>

        {/* Row 4: Calendar */}
        <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 24 }]}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
            <View>
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focus Goal Calendar</Text>
              <Text style={{ color: colors.mutedForeground, fontSize: 13, marginTop: 4 }}>{goalStats.focusDaysCount} focus days · {goalStats.goalMetCount} goals hit · {goalRate}% completion rate</Text>
            </View>
            <Pressable onPress={() => setIsGoalModalVisible(true)} style={{ backgroundColor: colors.primary + '15', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 10 }}>
              <Text style={{ color: colors.primary, fontSize: 14, fontFamily: Fonts.Body.bold }}>{Math.floor(dailyFocusGoal / 60)}h daily goal</Text>
            </Pressable>
          </View>
          <RNCalendar
            current={todayStr}
            theme={{ calendarBackground: 'transparent', textSectionTitleColor: colors.mutedForeground, todayTextColor: colors.primary, dayTextColor: colors.foreground, textDisabledColor: colors.mutedForeground + '60', arrowColor: colors.primary, monthTextColor: colors.foreground, textDayFontFamily: Fonts.Body.regular, textMonthFontFamily: Fonts.Heading.semiBold, textDayHeaderFontFamily: Fonts.Body.semiBold, textDayFontSize: 15, textMonthFontSize: 17, textDayHeaderFontSize: 13 }}
            dayComponent={({ date, state }: any) => {
              const mins = goalStats.dailyMins[date.dateString] || 0;
              const progress = Math.min(mins / dailyFocusGoal, 1);
              const r = 16; const sw = 3; const circ = 2 * Math.PI * r;
              return (
                <View style={{ alignItems: 'center', justifyContent: 'center', height: 40, width: 40 }}>
                  {progress > 0 && (
                    <Svg width={40} height={40} style={{ position: 'absolute' }}>
                      <Circle cx="20" cy="20" r={r} stroke={colors.border} strokeWidth={sw} fill="transparent" />
                      <Circle cx="20" cy="20" r={r} stroke={progress >= 1 ? colors.primary : colors.craftColor} strokeWidth={sw} fill={progress >= 1 ? colors.primary + '20' : 'transparent'} strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ - progress * circ} strokeLinecap="round" transform="rotate(-90 20 20)" />
                    </Svg>
                  )}
                  <Text style={{ color: state === 'disabled' ? colors.border : state === 'today' ? colors.primary : colors.foreground, fontFamily: state === 'today' ? Fonts.Body.bold : Fonts.Body.regular, fontSize: 14 }}>{date.day}</Text>
                </View>
              );
            }}
          />
        </View>
      </View>
    );
  }

  // ── MOBILE LAYOUT ─────────────────────────────────────────────────────────
  return (
    <View style={styles.tabContent}>
      <View style={styles.gridRow}>
        <StatWidget title="Deep Focus Today" value={`${focusStats.todayFocusHours}h`} subText={`${focusStats.todayPomos} sessions`} icon={Clock} color={colors.primary} colors={colors} />
        <StatWidget title="Weekly Total" value={`${focusStats.weekFocusHours}h`} subText={`${focusStats.weekPomos} sessions`} icon={Zap} color={colors.craftColor} colors={colors} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20 }]}>
        <Text style={[styles.cardTitle, { color: colors.foreground, marginBottom: 16 }]}>Today's Progress — {todayProgress}%</Text>
        <View style={[styles.progressTrack, { backgroundColor: colors.border + '60', height: 10 }]}>
          <LinearGradient colors={[colors.primary, colors.primary + 'AA']} style={[styles.progressFill, { width: `${todayProgress}%` }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 14 }}>
          {goalStats.weeklyGoalSuccess.map((day: any) => {
            const dayL = new Date(day.date).toLocaleDateString('en-US', { weekday: 'narrow' });
            return (
              <View key={day.date} style={{ alignItems: 'center', gap: 5 }}>
                <View style={{ width: 26, height: 26, borderRadius: 13, backgroundColor: day.met ? colors.primary : day.mins > 0 ? colors.craftColor + '30' : colors.border + '30', borderWidth: day.mins > 0 && !day.met ? 1.5 : 0, borderColor: colors.craftColor, alignItems: 'center', justifyContent: 'center' }}>
                  {day.met && <Text style={{ fontSize: 8, color: '#fff', fontFamily: Fonts.Body.bold }}>✓</Text>}
                </View>
                <Text style={{ fontSize: 10, color: colors.mutedForeground }}>{dayL}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focus Duration</Text>
          <View style={[styles.toggle, { backgroundColor: colors.background, borderColor: colors.border }]}>
            {['Daily', 'Weekly'].map(mode => {
              const active = chartMode === mode;
              return (
                <Pressable key={mode} onPress={() => setChartMode(mode as any)} style={[styles.toggleBtn, active && { backgroundColor: colors.primary }]}>
                  <Text style={{ color: active ? colors.primaryForeground : colors.mutedForeground, fontSize: 11, fontFamily: Fonts.Body.semiBold }}>{mode}</Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'flex-end', height: 110, gap: 4 }}>
          {focusChartData.data.map((hVal: number, idx: number) => {
            const maxVal = Math.max(...focusChartData.data, 1);
            const barH = Math.max(4, (hVal / maxVal) * 90);
            return (
              <View key={idx} style={{ flex: 1, alignItems: 'center', gap: 4 }}>
                <View style={{ flex: 1, justifyContent: 'flex-end', alignItems: 'center', width: '100%' }}>
                  <View style={{ height: barH, width: '70%', borderRadius: 5, overflow: 'hidden' }}>
                    <LinearGradient colors={hVal > 0 ? [colors.primary, colors.primary + '60'] : [colors.border, colors.border]} style={{ flex: 1 }} start={{ x: 0, y: 0 }} end={{ x: 0, y: 1 }} />
                  </View>
                </View>
                <Text style={{ fontSize: 10, color: colors.mutedForeground }}>{focusChartData.labels[idx]}</Text>
              </View>
            );
          })}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20 }]}>
        <Text style={[styles.cardTitle, { color: colors.foreground, marginBottom: 4 }]}>Hourly Focus Density</Text>
        <Text style={{ color: colors.mutedForeground, fontSize: 11, marginBottom: 12 }}>7-day intensity map</Text>
        <View style={{ gap: 3 }}>
          {recordsGrid.map((row, rI) => (
            <View key={rI} style={{ flexDirection: 'row', gap: 3 }}>
              {row.map((c, cI) => <View key={cI} style={{ flex: 1, height: 14, borderRadius: 3, backgroundColor: c || colors.border + '30' }} />)}
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, padding: 20 }]}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
          <Text style={[styles.cardTitle, { color: colors.foreground }]}>Focus Goal Calendar</Text>
          <Pressable onPress={() => setIsGoalModalVisible(true)} style={{ backgroundColor: colors.primary + '15', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 }}>
            <Text style={{ color: colors.primary, fontSize: 11, fontFamily: Fonts.Body.bold }}>{Math.floor(dailyFocusGoal / 60)}h goal</Text>
          </Pressable>
        </View>
        <RNCalendar
          current={todayStr}
          theme={{ calendarBackground: 'transparent', textSectionTitleColor: colors.mutedForeground, todayTextColor: colors.primary, dayTextColor: colors.foreground, textDisabledColor: colors.mutedForeground + '60', arrowColor: colors.primary, monthTextColor: colors.foreground, textDayFontFamily: Fonts.Body.regular, textMonthFontFamily: Fonts.Heading.semiBold, textDayHeaderFontFamily: Fonts.Body.semiBold, textDayFontSize: 12, textMonthFontSize: 14, textDayHeaderFontSize: 11 }}
          dayComponent={({ date, state }: any) => {
            const mins = goalStats.dailyMins[date.dateString] || 0;
            const progress = Math.min(mins / dailyFocusGoal, 1);
            const r = 14; const sw = 2.5; const circ = 2 * Math.PI * r;
            return (
              <View style={{ alignItems: 'center', justifyContent: 'center', height: 36, width: 36 }}>
                {progress > 0 && (
                  <Svg width={36} height={36} style={{ position: 'absolute' }}>
                    <Circle cx="18" cy="18" r={r} stroke={colors.border} strokeWidth={sw} fill="transparent" />
                    <Circle cx="18" cy="18" r={r} stroke={progress >= 1 ? colors.primary : colors.craftColor} strokeWidth={sw} fill={progress >= 1 ? colors.primary + '20' : 'transparent'} strokeDasharray={`${circ} ${circ}`} strokeDashoffset={circ - progress * circ} strokeLinecap="round" transform="rotate(-90 18 18)" />
                  </Svg>
                )}
                <Text style={{ color: state === 'disabled' ? colors.border : state === 'today' ? colors.primary : colors.foreground, fontFamily: state === 'today' ? Fonts.Body.bold : Fonts.Body.regular, fontSize: 12 }}>{date.day}</Text>
              </View>
            );
          }}
        />
      </View>
    </View>
  );
};

// Small reusable KPI tile for desktop grid
function KpiTile({ label, value, sub, color, icon: Icon, colors, onPress }: any) {
  const content = (
    <View style={{ flex: 1, padding: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', gap: 4 }}>
      <LinearGradient colors={[color + '12', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
      <View style={{ width: 36, height: 36, borderRadius: 10, backgroundColor: color + '18', alignItems: 'center', justifyContent: 'center', marginBottom: 10 }}>
        <Icon size={17} color={color} strokeWidth={2.5} />
      </View>
      <Text style={{ fontSize: 34, fontFamily: Fonts.Heading.bold, color: colors.foreground, letterSpacing: -1 }}>{value}</Text>
      <Text style={{ fontSize: 13, fontFamily: Fonts.Body.medium, color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.6, marginTop: 4 }}>{label}</Text>
      <Text style={{ fontSize: 13, color: color, fontFamily: Fonts.Body.semiBold, marginTop: 4 }}>{sub}</Text>
    </View>
  );
  if (onPress) return <Pressable style={{ flex: 1 }} onPress={onPress}>{content}</Pressable>;
  return content;
}

const styles = StyleSheet.create({
  tabContent: { gap: 14 },
  gridRow: { flexDirection: 'row', gap: 12 },
  card: { borderRadius: 18, borderWidth: 1, overflow: 'hidden' },
  cardTitle: { fontSize: 17, fontFamily: Fonts.Heading.semiBold, letterSpacing: 0.1 },
  progressTrack: { height: 10, borderRadius: 5, overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 5 },
  toggle: { flexDirection: 'row', borderRadius: 8, borderWidth: 1, padding: 3 },
  toggleBtn: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 6 },
});
