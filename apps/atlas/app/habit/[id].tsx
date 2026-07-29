import React, { useMemo, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, ActivityIndicator, Dimensions, TextInput } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ArrowLeft, Flame, TrendingUp, Calendar as CalendarIcon, Sparkles, Trash2, Trophy, Clock, CheckCircle } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { calculateHabitStats } from '@/utils/habitStats';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';
import HabitLogSheet from '@/components/habits/HabitLogSheet';

const { width } = Dimensions.get('window');

type TabType = 'Calendar' | 'Statistics' | 'Edit';

export default function HabitDetailsScreen() {
  const { id } = useLocalSearchParams();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  
  const { habits, habitLogs, deleteHabit, updateHabit } = useAtlas();
  
  const [activeTab, setActiveTab] = useState<TabType>('Statistics');
  
  const habit = useMemo(() => habits.find(h => h.id === id), [habits, id]);
  const stats = useMemo(() => habit ? calculateHabitStats(habit, habitLogs) : null, [habit, habitLogs]);

  // Edit State
  const [editName, setEditName] = useState('');
  const [editTarget, setEditTarget] = useState('');
  const [editFreqType, setEditFreqType] = useState<'daily' | 'specific'>('daily');
  const [editSelectedDays, setEditSelectedDays] = useState<string[]>([]);
  const [logSheetDate, setLogSheetDate] = useState<string | null>(null);
  
  React.useEffect(() => {
    if (habit) {
      setEditName(habit.habitName);
      setEditTarget(habit.durationMinutes?.toString() || '1');
      
      const freq = habit.frequency?.toLowerCase() || 'daily';
      if (freq === 'daily') {
        setEditFreqType('daily');
        setEditSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
      } else {
        setEditFreqType('specific');
        const days = freq.split(',').map(d => d.trim()).filter(Boolean);
        setEditSelectedDays(days.length > 0 ? days : ['Mon', 'Wed', 'Fri']);
      }
    }
  }, [habit]);

  if (!habit || !stats) {
    return (
      <View style={[styles.container, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={colors.primary} size="large" />
      </View>
    );
  }

  const isQuit = habit.habitType === 'quit';
  const themeColor = isQuit ? (colors.destructive || '#FF3B30') : (habit.Color || colors.primary);

  const handleDelete = async () => {
    try {
      await deleteHabit(habit.id);
      router.back();
    } catch (e) {
      console.error(e);
    }
  };

  const handleSaveEdit = async () => {
    const finalFreq = editFreqType === 'daily' ? 'Daily' : editSelectedDays.join(', ');
    await updateHabit(habit.id, {
      ...habit,
      habitName: editName,
      durationMinutes: parseInt(editTarget) || 1,
      frequency: finalFreq,
    });
    setActiveTab('Statistics');
  };

  // Generate Calendar Map
  const today = new Date();
  const heatmapDays = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(today);
    d.setDate(d.getDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    heatmapDays.push({
      dateStr,
      status: stats.historyMap[dateStr] || 'none',
      isToday: i === 0,
      dayNum: d.getDate(),
      dayName: d.toLocaleDateString('en-US', { weekday: 'short' }).charAt(0)
    });
  }
  const weeks = [];
  for (let i = 0; i < 4; i++) {
    weeks.push(heatmapDays.slice(i * 7, i * 7 + 7));
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      
      {/* Sleek Gradient Header */}
      <LinearGradient
        colors={[themeColor + '15', colors.background]}
        style={[styles.headerBg, { paddingTop: insets.top }]}
      >
        <View style={styles.headerRow}>
          <Pressable onPress={() => router.back()} hitSlop={12} style={styles.iconBtn}>
            <ArrowLeft size={24} color={colors.foreground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.foreground }]} numberOfLines={1}>{habit.habitName}</Text>
          <View style={{ width: 40 }} />
        </View>

        {/* Floating Tab Bar */}
        <View style={[styles.tabBarContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {(['Calendar', 'Statistics', 'Edit'] as TabType[]).map((tab) => (
            <Pressable 
              key={tab} 
              onPress={() => setActiveTab(tab)}
              style={[
                styles.tabBtn, 
                activeTab === tab && { backgroundColor: themeColor }
              ]}
            >
              <Text style={[
                styles.tabText, 
                { color: activeTab === tab ? '#FFF' : colors.mutedForeground }
              ]}>
                {tab}
              </Text>
            </Pressable>
          ))}
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        
        {/* --- STATISTICS TAB --- */}
        {activeTab === 'Statistics' && (
          <View style={styles.tabContent}>
            
            {/* Premium Habit Score */}
            <View style={styles.scoreContainer}>
              <View style={[styles.scoreCircle, { borderColor: themeColor + '20' }]}>
                <View style={[styles.scoreInnerCircle, { borderColor: themeColor }]}>
                  <Text style={[styles.scoreNumber, { color: themeColor }]}>{stats.habitScore}</Text>
                  <Text style={[styles.scoreLabel, { color: colors.mutedForeground }]}>Habit Score</Text>
                </View>
              </View>
            </View>

            {/* Premium Stat Cards */}
            <View style={styles.statsGrid}>
              <View style={[styles.statCard, { backgroundColor: colors.card }]}>
                <Flame size={20} color={themeColor} style={{ marginBottom: 8 }} />
                <Text style={[styles.statValue, { color: colors.foreground }]}>{stats.currentStreak}</Text>
                <Text style={[styles.statTitle, { color: colors.mutedForeground }]}>Current Streak</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.card }]}>
                <Trophy size={20} color={themeColor} style={{ marginBottom: 8 }} />
                <Text style={[styles.statValue, { color: colors.foreground }]}>{stats.longestStreak}</Text>
                <Text style={[styles.statTitle, { color: colors.mutedForeground }]}>Record Streak</Text>
              </View>
              <View style={[styles.statCard, { backgroundColor: colors.card }]}>
                <CheckCircle size={20} color={themeColor} style={{ marginBottom: 8 }} />
                <Text style={[styles.statValue, { color: colors.foreground }]}>{stats.totalLogs}</Text>
                <Text style={[styles.statTitle, { color: colors.mutedForeground }]}>Total Days</Text>
              </View>
            </View>

            {/* Insight Banner */}
            {stats.smartInsight && (
              <LinearGradient 
                colors={[themeColor + '15', themeColor + '05']} 
                style={[styles.insightBanner, { borderColor: themeColor + '20' }]}
              >
                <Sparkles size={18} color={themeColor} />
                <Text style={[styles.insightText, { color: colors.foreground }]}>{stats.smartInsight}</Text>
              </LinearGradient>
            )}

            {/* Improved Bar Chart */}
            <View style={[styles.chartContainer, { backgroundColor: colors.card }]}>
              <View style={styles.chartHeader}>
                <Text style={[styles.chartTitle, { color: colors.foreground }]}>Last 30 Days</Text>
                <View style={[styles.targetBadge, { backgroundColor: themeColor + '15' }]}>
                  <Text style={[styles.targetText, { color: themeColor }]}>Target: {stats.monthlyData[0]?.targetValue}</Text>
                </View>
              </View>
              
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.barChartScroll}>
                {stats.monthlyData.reverse().map((data, idx) => {
                  const maxBarHeight = 140;
                  const ratio = Math.min(1, data.loggedValue / data.targetValue);
                  const barHeight = data.loggedValue === 0 ? 6 : ratio * maxBarHeight;
                  const isSuccess = data.loggedValue >= data.targetValue;
                  const barColor = isSuccess ? themeColor : (colors.destructive || '#FF3B30');
                  
                  return (
                    <View key={`bar-${idx}`} style={styles.barWrapper}>
                      <Text style={[styles.barValText, { color: colors.mutedForeground }]}>
                        {data.loggedValue > 0 ? data.loggedValue : ''}
                      </Text>
                      <View style={[styles.barTrack, { backgroundColor: colors.border + '40', height: maxBarHeight }]}>
                        <View style={[styles.barFill, { backgroundColor: barColor, height: barHeight }]} />
                      </View>
                      <Text style={[styles.barDateText, { color: colors.mutedForeground }]}>
                        {data.dateStr.split('-')[2]}
                      </Text>
                    </View>
                  );
                })}
              </ScrollView>
            </View>

          </View>
        )}

        {/* --- CALENDAR TAB --- */}
        {activeTab === 'Calendar' && (
          <View style={styles.tabContent}>
            
            <View style={[styles.calendarCard, { backgroundColor: colors.card }]}>
              <Text style={[styles.calendarTitle, { color: colors.foreground }]}>Recent History</Text>
              
              {weeks.map((week, wIdx) => (
                <View key={`w-${wIdx}`} style={styles.calRow}>
                  {week.map((day) => {
                    const isSuccess = day.status === 'success';
                    const isFail = day.status === 'fail';
                    const isNone = day.status === 'none';
                    
                    return (
                      <Pressable 
                        key={day.dateStr} 
                        style={styles.calDayBox}
                        onPress={() => setLogSheetDate(day.dateStr)}
                      >
                        <Text style={[styles.calDayName, { color: colors.mutedForeground }]}>{day.dayName}</Text>
                        <View 
                          style={[
                            styles.calCircle,
                            { 
                              backgroundColor: isSuccess ? themeColor : (isFail ? (colors.destructive || '#FF3B30') + '20' : colors.background),
                              borderColor: isSuccess ? themeColor : (isFail ? (colors.destructive || '#FF3B30') + '40' : colors.border),
                              borderWidth: isSuccess ? 0 : 1
                            }
                          ]}
                        >
                          <Text style={[
                            styles.calDayNum, 
                            { color: isSuccess ? '#FFF' : (isFail ? (colors.destructive || '#FF3B30') : colors.mutedForeground) }
                          ]}>
                            {day.dayNum}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
              ))}
            </View>

            {/* --- JOURNAL & INSIGHTS --- */}
            {(() => {
              const notesLogs = habitLogs
                .filter(l => l.habitId === habit.id && l.notes && l.notes.trim().length > 0)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
              
              if (notesLogs.length === 0) return null;
              
              return (
                <View style={[styles.calendarCard, { backgroundColor: colors.card, marginTop: 16 }]}>
                  <Text style={[styles.calendarTitle, { color: colors.foreground, marginBottom: 16 }]}>Journal & Insights</Text>
                  {notesLogs.map((log, idx) => (
                    <View key={log.id} style={{ paddingVertical: 12, borderBottomWidth: idx === notesLogs.length - 1 ? 0 : 1, borderBottomColor: colors.border }}>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 8 }}>
                        <Text style={{ color: colors.mutedForeground, fontSize: 12, fontWeight: '500' }}>
                          {new Date(log.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                        </Text>
                        <View style={{ backgroundColor: log.completionStatus === 'missed' ? ((colors.destructive || '#FF3B30') + '15') : (themeColor + '15'), paddingHorizontal: 8, paddingVertical: 2, borderRadius: 8 }}>
                          <Text style={{ color: log.completionStatus === 'missed' ? (colors.destructive || '#FF3B30') : themeColor, fontSize: 11, fontWeight: '600' }}>
                            {log.completionStatus === 'missed' ? (isQuit ? 'Relapsed' : 'Missed') : (isQuit ? 'Stayed Clean' : 'Completed')}
                          </Text>
                        </View>
                      </View>
                      <Text style={{ color: colors.foreground, fontSize: 15, lineHeight: 22, fontStyle: 'italic' }}>
                        "{log.notes}"
                      </Text>
                    </View>
                  ))}
                </View>
              );
            })()}

          </View>
        )}

        {/* --- EDIT TAB --- */}
        {activeTab === 'Edit' && (
          <View style={styles.tabContent}>
            
            <View style={[styles.formCard, { backgroundColor: colors.card }]}>
              
              <View style={styles.inputWrap}>
                <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Habit Name</Text>
                <TextInput
                  style={[styles.inputField, { color: colors.foreground, backgroundColor: colors.background }]}
                  value={editName}
                  onChangeText={setEditName}
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>

              <View style={styles.inputWrap}>
                <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Daily Target Amount (Number)</Text>
                <TextInput
                  style={[styles.inputField, { color: colors.foreground, backgroundColor: colors.background }]}
                  value={editTarget}
                  onChangeText={setEditTarget}
                  keyboardType="numeric"
                  placeholderTextColor={colors.mutedForeground}
                />
              </View>

              <View style={styles.inputWrap}>
                <Text style={[styles.inputLabel, { color: colors.mutedForeground }]}>Frequency Schedule</Text>
                
                <View style={styles.freqTypeRow}>
                  <Pressable 
                    style={[styles.freqTypeBtn, editFreqType === 'daily' ? { backgroundColor: themeColor, borderColor: themeColor } : { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => setEditFreqType('daily')}
                  >
                    <Text style={[styles.freqTypeText, { color: editFreqType === 'daily' ? '#FFF' : colors.foreground }]}>Everyday</Text>
                  </Pressable>
                  <Pressable 
                    style={[styles.freqTypeBtn, editFreqType === 'specific' ? { backgroundColor: themeColor, borderColor: themeColor } : { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => setEditFreqType('specific')}
                  >
                    <Text style={[styles.freqTypeText, { color: editFreqType === 'specific' ? '#FFF' : colors.foreground }]}>Specific Days</Text>
                  </Pressable>
                </View>

                {editFreqType === 'specific' && (
                  <View style={styles.daysSelectorRow}>
                    {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => {
                      const isSelected = editSelectedDays.includes(day);
                      return (
                        <Pressable
                          key={day}
                          style={[
                            styles.daySelectBtn,
                            isSelected ? { backgroundColor: themeColor + '20', borderColor: themeColor } : { backgroundColor: colors.background, borderColor: colors.border }
                          ]}
                          onPress={() => {
                            if (isSelected) {
                              setEditSelectedDays(prev => prev.filter(d => d !== day));
                            } else {
                              setEditSelectedDays(prev => [...prev, day]);
                            }
                          }}
                        >
                          <Text style={[styles.daySelectText, { color: isSelected ? themeColor : colors.mutedForeground }]}>
                            {day.charAt(0)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
              </View>

            </View>

            <Pressable style={[styles.saveBtn, { backgroundColor: themeColor }]} onPress={handleSaveEdit}>
              <Text style={styles.saveBtnText}>Save Configuration</Text>
            </Pressable>

            <Pressable 
              onPress={handleDelete}
              style={styles.deleteBtn}
            >
              <Trash2 size={18} color={colors.destructive || '#FF3B30'} style={{ marginRight: 8 }} />
              <Text style={[styles.deleteText, { color: colors.destructive || '#FF3B30' }]}>Delete Habit</Text>
            </Pressable>

          </View>
        )}

        <View style={{ height: 60 }} />
      </ScrollView>

      <HabitLogSheet 
        habit={habit} 
        visible={!!logSheetDate} 
        onClose={() => setLogSheetDate(null)} 
        dateStr={logSheetDate || today.toISOString().split('T')[0]} 
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerBg: {
    paddingBottom: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 12,
  },
  iconBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.03)',
  },
  headerTitle: {
    fontSize: 20,
    fontFamily: Fonts.Heading.semiBold,
    flex: 1,
    textAlign: 'center',
  },
  tabBarContainer: {
    flexDirection: 'row',
    marginHorizontal: 20,
    marginTop: 16,
    borderRadius: 16,
    borderWidth: 1,
    padding: 4,
  },
  tabBtn: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: 'center',
  },
  tabText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  content: {
    padding: 20,
  },
  tabContent: {
    gap: 20,
  },
  
  // Stats Tab
  scoreContainer: {
    alignItems: 'center',
    paddingVertical: 20,
  },
  scoreCircle: {
    width: 180,
    height: 180,
    borderRadius: 90,
    borderWidth: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scoreInnerCircle: {
    width: 156,
    height: 156,
    borderRadius: 78,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(0,0,0,0.01)',
  },
  scoreNumber: {
    fontSize: 56,
    fontFamily: 'Inter_700Bold',
    lineHeight: 64,
  },
  scoreLabel: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'uppercase',
    letterSpacing: 1.5,
  },
  statsGrid: {
    flexDirection: 'row',
    gap: 12,
  },
  statCard: {
    flex: 1,
    padding: 16,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  statValue: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
  },
  statTitle: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
    textAlign: 'center',
  },
  insightBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 20,
    borderWidth: 1,
    gap: 12,
  },
  insightText: {
    flex: 1,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    lineHeight: 20,
  },
  chartContainer: {
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  chartHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  chartTitle: {
    fontSize: 16,
    fontFamily: Fonts.Heading.semiBold,
  },
  targetBadge: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  targetText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  barChartScroll: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 12,
    paddingRight: 20,
  },
  barWrapper: {
    alignItems: 'center',
    width: 28,
  },
  barValText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 8,
    height: 14,
  },
  barTrack: {
    width: 14,
    borderRadius: 7,
    justifyContent: 'flex-end',
    overflow: 'hidden',
  },
  barFill: {
    width: '100%',
    borderRadius: 7,
  },
  barDateText: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    marginTop: 8,
  },

  // Calendar Tab
  calendarCard: {
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  calendarTitle: {
    fontSize: 16,
    fontFamily: Fonts.Heading.semiBold,
    marginBottom: 20,
  },
  calRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  calDayBox: {
    alignItems: 'center',
    width: 40,
  },
  calDayName: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    marginBottom: 8,
  },
  calCircle: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  calDayNum: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },

  // Edit Tab
  formCard: {
    padding: 20,
    borderRadius: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
    gap: 16,
  },
  inputWrap: {
    gap: 8,
  },
  inputLabel: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    marginLeft: 4,
  },
  inputField: {
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  freqTypeRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 4,
  },
  freqTypeBtn: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
  },
  freqTypeText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  daysSelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  daySelectBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelectText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  saveBtn: {
    paddingVertical: 18,
    borderRadius: 20,
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  saveBtnText: {
    color: '#fff',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  deleteBtn: {
    marginTop: 12,
    padding: 18,
    borderRadius: 20,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'transparent',
  },
  deleteText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  }
});
