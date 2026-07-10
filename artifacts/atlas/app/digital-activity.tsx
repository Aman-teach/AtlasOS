import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Modal, FlatList, ActivityIndicator } from 'react-native';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, ActivitySquare, Plus, CheckCircle2, Wand2, Target } from 'lucide-react-native';
import Svg, { Circle, G, Text as SvgText } from 'react-native-svg';
import { useColors } from '@/hooks/useColors';
import { fetchTodayActivity, DailyActivitySummary, ActivityCategory, setAppMapping } from '@/services/activityWatch';
import { UI, Fonts } from '@/constants/theme';

export default function DigitalActivityScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const [loading, setLoading] = useState(true);
  const [data, setData] = useState<DailyActivitySummary | null>(null);
  const [mappingModal, setMappingModal] = useState<{ visible: boolean; app: string }>({ visible: false, app: '' });
  const [activeTab, setActiveTab] = useState<'Overview' | 'Apps' | 'Web' | 'Train'>('Overview');

  const loadData = async () => {
    setLoading(true);
    const summary = await fetchTodayActivity();
    setData(summary);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSetCategory = async (category: ActivityCategory) => {
    if (mappingModal.app) {
      await setAppMapping(mappingModal.app, category);
      setMappingModal({ visible: false, app: '' });
      loadData(); // Reload to re-categorize
    }
  };

  const handleMagicCategorize = async () => {
    if (!data) return;
    setLoading(true);
    // Mocking an LLM API call for auto-categorization
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    for (const app of data.uncategorizedApps) {
        const name = app.app.toLowerCase();
        let cat: ActivityCategory = 'Uncategorized';
        if (name.includes('code') || name.includes('term') || name.includes('git')) cat = 'Focus';
        else if (name.includes('mail') || name.includes('slack') || name.includes('msg')) cat = 'Admin';
        else if (name.includes('tube') || name.includes('game') || name.includes('play')) cat = 'Entertainment';
        else if (name.includes('wiki') || name.includes('book')) cat = 'Learning';
        else cat = 'Admin'; // Default fallback
        await setAppMapping(app.app, cat);
    }
    loadData();
  };

  const getCategoryColor = (cat: ActivityCategory) => {
    switch (cat) {
      case 'Focus': return colors.craftColor;
      case 'Learning': return colors.learningColor;
      case 'Admin': return colors.businessColor;
      case 'Entertainment': return colors.destructive || '#FF3B30';
      case 'Uncategorized': return colors.mutedForeground;
      default: return colors.primary;
    }
  };

  if (loading && !data) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator size="large" color={colors.primary} />
      </View>
    );
  }

  // SVG Donut Chart Math
  const radius = 70;
  const strokeWidth = 20;
  const circumference = 2 * Math.PI * radius;
  let cumulativePercent = 0;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <Stack.Screen options={{ headerShown: false }} />
      
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 16, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <ChevronLeft size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>Digital Activity</Text>
        <View style={{ width: 28 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent}>
        {data ? (
          <>
            {/* Alignment Score (Hero - Always visible) */}
            <View style={styles.heroSection}>
              <View style={[styles.alignmentBadge, { backgroundColor: data.alignmentScore >= 80 ? colors.craftColor + '20' : colors.destructive + '20' }]}>
                <Target size={20} color={data.alignmentScore >= 80 ? colors.craftColor : colors.destructive} />
                <Text style={{ color: data.alignmentScore >= 80 ? colors.craftColor : colors.destructive, fontFamily: Fonts.Heading.bold, fontSize: 18, marginLeft: 8 }}>
                  {data.alignmentScore}% Aligned
                </Text>
              </View>
            </View>

            {/* Segmented Tabs */}
            <View style={[styles.tabsContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {['Overview', 'Apps', 'Web', 'Train'].map(tab => (
                <Pressable 
                  key={tab} 
                  onPress={() => setActiveTab(tab as any)} 
                  style={[styles.tabBtn, activeTab === tab && { backgroundColor: colors.primary + '20' }]}
                >
                  <Text style={[styles.tabText, { color: activeTab === tab ? colors.primary : colors.mutedForeground }]}>{tab}</Text>
                </Pressable>
              ))}
            </View>

            {/* OVERVIEW TAB */}
            {activeTab === 'Overview' && (
              <View style={styles.tabContent}>
                {/* Donut Chart */}
                <View style={styles.donutContainer}>
                  <Svg height="200" width="200" viewBox="0 0 200 200">
                    <G rotation="-90" origin="100, 100">
                      {(Object.entries(data.categories) as [ActivityCategory, number][]).map(([cat, mins]) => {
                        if (mins === 0 || data.totalMinutes === 0) return null;
                        const percent = mins / data.totalMinutes;
                        const strokeDashoffset = circumference - (percent * circumference);
                        const rotation = cumulativePercent * 360;
                        cumulativePercent += percent;
                        return (
                          <Circle
                            key={cat}
                            cx="100" cy="100" r={radius}
                            stroke={getCategoryColor(cat)}
                            strokeWidth={strokeWidth}
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                            rotation={rotation}
                            origin="100, 100"
                            fill="none"
                            strokeLinecap="round"
                          />
                        );
                      })}
                    </G>
                    {/* Center Text */}
                    <SvgText x="100" y="95" textAnchor="middle" fill={colors.foreground} fontSize="24" fontWeight="bold">
                      {Math.floor(data.totalMinutes / 60)}h {data.totalMinutes % 60}m
                    </SvgText>
                    <SvgText x="100" y="115" textAnchor="middle" fill={colors.mutedForeground} fontSize="12">
                      Total Screen Time
                    </SvgText>
                  </Svg>
                </View>

                {/* Legend */}
                <View style={styles.legend}>
                  {(Object.entries(data.categories) as [ActivityCategory, number][]).map(([cat, mins]) => {
                    if (mins === 0) return null;
                    const acc = ((mins / data.totalMinutes) * 100).toFixed(1);
                    return (
                      <View key={cat} style={styles.legendItem}>
                        <View style={[styles.legendDot, { backgroundColor: getCategoryColor(cat) }]} />
                        <Text style={[styles.legendText, { color: colors.foreground }]}>
                          {cat} <Text style={{ color: colors.mutedForeground }}>({acc}%)</Text>
                        </Text>
                      </View>
                    );
                  })}
                </View>

                {/* Timeline Overlay */}
                <View style={[styles.section, { marginTop: 32 }]}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Timeline & Output</Text>
                  <View style={[styles.timelineContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                     <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 2, padding: 8 }}>
                        {data.timelineEvents.map((evt, idx) => (
                           <View key={idx} style={{ 
                             width: Math.max(4, (evt.duration / data.totalMinutes) * 2), // Rough visual mapping
                             height: 24, 
                             backgroundColor: getCategoryColor(evt.category),
                             borderRadius: 2
                           }} />
                        ))}
                     </View>
                     {/* Task Overlays */}
                     {data.completedTasks.map((t, idx) => (
                        <View key={`task-${idx}`} style={[styles.taskOverlay, { backgroundColor: colors.background, borderColor: colors.border }]}>
                          <CheckCircle2 size={12} color={colors.craftColor} />
                          <Text style={{ fontSize: 10, color: colors.foreground, marginLeft: 4 }} numberOfLines={1}>{t.title}</Text>
                        </View>
                     ))}
                     {data.completedTasks.length === 0 && (
                        <Text style={{ fontSize: 12, color: colors.mutedForeground, textAlign: 'center', marginVertical: 8 }}>
                          No tasks completed today.
                        </Text>
                     )}
                  </View>
                </View>
              </View>
            )}

            {/* APPS TAB */}
            {activeTab === 'Apps' && (
              <View style={styles.tabContent}>
                {data.topApps.filter(a => a.category !== 'Uncategorized').map(app => (
                  <Pressable 
                    key={app.app} 
                    style={[styles.appRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setMappingModal({ visible: true, app: app.app })}
                  >
                    <View style={styles.appInfo}>
                      <View style={[styles.legendDot, { backgroundColor: getCategoryColor(app.category) }]} />
                      <Text style={[styles.appName, { color: colors.foreground }]} numberOfLines={1}>{app.app}</Text>
                    </View>
                    <Text style={[styles.appTime, { color: colors.mutedForeground }]}>{Math.floor(app.durationMinutes / 60)}h {app.durationMinutes % 60}m</Text>
                  </Pressable>
                ))}
                {data.topApps.filter(a => a.category !== 'Uncategorized').length === 0 && (
                  <Text style={{ color: colors.mutedForeground, marginTop: 16, textAlign: 'center' }}>No classified apps today.</Text>
                )}
              </View>
            )}

            {/* WEB TAB */}
            {activeTab === 'Web' && (
              <View style={styles.tabContent}>
                {data.topWebsites.map(site => (
                  <Pressable 
                    key={site.domain} 
                    style={[styles.appRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setMappingModal({ visible: true, app: site.domain })}
                  >
                    <View style={styles.appInfo}>
                      <View style={[styles.legendDot, { backgroundColor: getCategoryColor(site.category) }]} />
                      <Text style={[styles.appName, { color: colors.foreground }]} numberOfLines={1}>
                        {site.domain} {site.category === 'Uncategorized' && <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>(Uncategorized)</Text>}
                      </Text>
                    </View>
                    <Text style={[styles.appTime, { color: colors.mutedForeground }]}>{Math.floor(site.durationMinutes / 60)}h {site.durationMinutes % 60}m</Text>
                  </Pressable>
                ))}
                {data.topWebsites.length === 0 && (
                  <Text style={{ color: colors.mutedForeground, marginTop: 16, textAlign: 'center' }}>No web activity found today.</Text>
                )}
              </View>
            )}

            {/* TRAIN TAB */}
            {activeTab === 'Train' && (
              <View style={styles.tabContent}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 }}>
                  <Text style={[styles.sectionTitle, { color: colors.foreground, marginBottom: 0 }]}>Action Needed</Text>
                  <Pressable onPress={handleMagicCategorize} style={[styles.magicBtn, { backgroundColor: colors.primary + '20' }]}>
                    <Wand2 size={16} color={colors.primary} />
                    <Text style={{ color: colors.primary, fontFamily: Fonts.Body.bold, marginLeft: 6 }}>Magic Categorize</Text>
                  </Pressable>
                </View>
                {data.uncategorizedApps.map(app => (
                  <Pressable 
                    key={app.app} 
                    style={[styles.appRow, { backgroundColor: colors.card, borderColor: colors.border }]}
                    onPress={() => setMappingModal({ visible: true, app: app.app })}
                  >
                    <View style={styles.appInfo}>
                      <ActivitySquare size={20} color={colors.mutedForeground} />
                      <Text style={[styles.appName, { color: colors.foreground }]} numberOfLines={1}>{app.app}</Text>
                    </View>
                    <View style={styles.appRight}>
                      <Text style={[styles.appTime, { color: colors.mutedForeground }]}>{Math.floor(app.durationMinutes / 60)}h {app.durationMinutes % 60}m</Text>
                      <Plus size={20} color={colors.primary} />
                    </View>
                  </Pressable>
                ))}
                {data.uncategorizedApps.length === 0 && (
                  <View style={{ alignItems: 'center', marginTop: 40 }}>
                    <CheckCircle2 size={48} color={colors.craftColor} style={{ marginBottom: 16 }} />
                    <Text style={{ color: colors.foreground, fontSize: 18, fontFamily: Fonts.Heading.bold }}>All caught up!</Text>
                    <Text style={{ color: colors.mutedForeground, marginTop: 8 }}>Your engine recognizes everything.</Text>
                  </View>
                )}
              </View>
            )}
          </>
        ) : (
          <View style={{ alignItems: 'center', marginTop: 40 }}>
            <Text style={{ color: colors.mutedForeground }}>No ActivityWatch data found today.</Text>
          </View>
        )}
      </ScrollView>

      {/* Mapping Modal */}
      <Modal visible={mappingModal.visible} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.modalTitle, { color: colors.foreground }]}>Categorize App</Text>
            <Text style={[styles.modalDesc, { color: colors.mutedForeground }]}>
              Which category does '{mappingModal.app}' belong to?
            </Text>

            {['Focus', 'Learning', 'Admin', 'Entertainment', 'Uncategorized'].map(cat => (
              <Pressable 
                key={cat} 
                style={[styles.categoryOption, { borderBottomColor: colors.border }]}
                onPress={() => handleSetCategory(cat as ActivityCategory)}
              >
                <View style={[styles.legendDot, { backgroundColor: getCategoryColor(cat as ActivityCategory) }]} />
                <Text style={[styles.categoryOptionText, { color: colors.foreground }]}>{cat}</Text>
              </Pressable>
            ))}

            <Pressable 
              style={[styles.cancelBtn, { backgroundColor: colors.mutedForeground + '20' }]} 
              onPress={() => setMappingModal({ visible: false, app: '' })}
            >
              <Text style={[styles.cancelBtnText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
    borderBottomWidth: 1,
  },
  backBtn: { padding: 4, marginLeft: -4 },
  title: { fontSize: 20, fontFamily: Fonts.Heading.bold },
  scrollContent: { padding: 16, paddingBottom: 100 },
  heroSection: { alignItems: 'center', marginBottom: 16 },
  alignmentBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, borderRadius: 20 },
  tabsContainer: { flexDirection: 'row', borderWidth: 1, borderRadius: 12, padding: 4, marginBottom: 24, gap: 4 },
  tabBtn: { flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 8 },
  tabText: { fontSize: 14, fontFamily: Fonts.Body.semiBold },
  tabContent: { minHeight: 400 },
  donutContainer: { alignItems: 'center', marginBottom: 24 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', gap: 12, marginBottom: 16 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 10, height: 10, borderRadius: 5 },
  legendText: { fontSize: 13, fontFamily: Fonts.Body.semiBold },
  section: { marginBottom: 32 },
  sectionTitle: { fontSize: 18, fontFamily: Fonts.Heading.semiBold, marginBottom: 16 },
  appRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderWidth: 1, borderRadius: 12, marginBottom: 8 },
  appInfo: { flexDirection: 'row', alignItems: 'center', gap: 12, flex: 1 },
  appName: { fontSize: 15, fontFamily: Fonts.Body.semiBold, flex: 1 },
  appRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  appTime: { fontSize: 14, fontFamily: Fonts.Body.regular },
  alignmentBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  timelineContainer: { borderWidth: 1, borderRadius: 12, padding: 8, minHeight: 60, position: 'relative' },
  taskOverlay: { flexDirection: 'row', alignItems: 'center', position: 'absolute', top: -10, left: 20, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 12, borderWidth: 1, maxWidth: 120 },
  magicBtn: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 16 },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 24, borderWidth: 1, borderTopWidth: 1 },
  modalTitle: { fontSize: 20, fontFamily: Fonts.Heading.bold, marginBottom: 8 },
  modalDesc: { fontSize: 14, fontFamily: Fonts.Body.regular, marginBottom: 24 },
  categoryOption: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1, gap: 12 },
  categoryOptionText: { fontSize: 16, fontFamily: Fonts.Body.semiBold },
  cancelBtn: { marginTop: 24, padding: 16, borderRadius: 12, alignItems: 'center' },
  cancelBtnText: { fontSize: 16, fontFamily: Fonts.Body.bold },
});
