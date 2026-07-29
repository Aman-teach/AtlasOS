import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator, useWindowDimensions
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Search, Sparkles, Globe, Infinity as InfinityIcon } from 'lucide-react-native';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { LifeAreaCard } from '@/components/brain/LifeAreaCard';
import { RadarChart } from '@/components/brain/RadarChart';
import { useDynamicMomentum } from '@/hooks/useDynamicMomentum';
import { API_URL } from '@/constants/Api';
import * as Haptics from 'expo-haptics';
import { UI, Fonts } from '@/constants/theme';

const TAB_BAR_HEIGHT = 80;

function getAreaColor(name: string, colors: ReturnType<typeof useColors>): string {
  const map: Record<string, string> = {
    Business: colors.businessColor,
    Craft: colors.craftColor,
    Health: colors.healthColor,
    Mind: colors.mindColor,
    Learning: colors.learningColor,
  };
  return map[name] ?? colors.primary;
}

function BrainBriefing() {
  const colors = useColors();
  const { dailyDirective } = useAtlas();

  return (
    <Pressable 
      onPress={() => router.push('/directive')}
      style={[
        styles.card, 
        { 
          backgroundColor: '#FFFFFF',
          borderWidth: 1.5,
          borderColor: colors.primary + '20',
          borderRadius: 20,
          padding: 18, 
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          shadowColor: colors.primary,
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.08,
          shadowRadius: 12,
          elevation: 4,
        }
      ]}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <View style={{ backgroundColor: colors.primary + '10', padding: 10, borderRadius: 14 }}>
           <Ionicons name="compass-outline" size={22} color={colors.primary} />
        </View>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2 }}>
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 15, letterSpacing: 0.3 }}>
              Daily Directive
            </Text>
            {dailyDirective && !dailyDirective.read && (
              <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444' }} />
            )}
          </View>
          <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: 'Inter_400Regular' }}>
            {dailyDirective ? `Generated for ${dailyDirective.date}` : 'Generating your directive...'}
          </Text>
        </View>
      </View>
      <View style={{ backgroundColor: colors.background, padding: 6, borderRadius: 20 }}>
        <ChevronRight size={18} color={colors.mutedForeground} strokeWidth={2.5} />
      </View>
    </Pressable>
  );
}


function KnowledgeClusters() {
  const colors = useColors();
  const { tags, tasks, memories, lifeAreas } = useAtlas();

  const clusters = [
    ...lifeAreas.map(area => {
      const taskCount = tasks.filter(t => t.lifeAreaId === area.id).length;
      const memoryCount = memories.filter(m => m.tags?.includes(area.id)).length;
      return { id: area.id, name: area.name, color: getAreaColor(area.name, colors), count: taskCount + memoryCount };
    }),
    ...tags.map(tag => {
      const taskCount = tasks.filter(t => t.tagIds?.includes(tag.id)).length;
      const memoryCount = memories.filter(m => m.tags?.includes(tag.id)).length;
      return { id: tag.id, name: tag.name, color: tag.color, count: taskCount + memoryCount };
    })
  ].filter(t => t.count > 0).sort((a, b) => b.count - a.count);

  if (clusters.length === 0) return null;

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>Knowledge Cloud</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
        {clusters.map(cluster => (
          <Pressable 
            key={cluster.id} 
            onPress={() => router.push(`/cluster/${cluster.id}`)}
            style={{ 
              backgroundColor: cluster.color + '10',
              flexDirection: 'row',
              alignItems: 'center',
              paddingHorizontal: 16, 
              paddingVertical: 10,
              borderRadius: 100,
              borderWidth: 1,
              borderColor: cluster.color + '30',
              gap: 8,
            }}>
            <Globe size={14} color={cluster.color} strokeWidth={2.5} />
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Body.semiBold, fontSize: 14 }}>
              #{cluster.name}
            </Text>
            <View style={{ backgroundColor: cluster.color + '20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 }}>
              <Text style={{ color: cluster.color, fontFamily: Fonts.Body.medium, fontSize: 11 }}>
                {cluster.count}
              </Text>
            </View>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function BrainScreen() {
  const [streamPage, setStreamPage] = React.useState(0);
  const { memories, tasks, projects, goals, captures, isLoading, addTask, completeTask } = useAtlas();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const dynamicAreas = useDynamicMomentum();

  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 900;
  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const greetingText = React.useMemo(() => {
    const hour = new Date().getHours();
    let options: string[] = [];
    
    if (hour < 12) {
      options = [
        "Good morning. Ready to expand your Nexus?",
        "What are we focusing on today?",
        "Morning! Let's build some momentum.",
        "Your neural pathways are ready for the day."
      ];
    } else if (hour < 17) {
      options = [
        "Good afternoon. How is your focus?",
        "Keep the momentum going.",
        "What's on your mind this afternoon?",
        "Let's capture some mid-day thoughts."
      ];
    } else {
      options = [
        "Good evening. Time to reflect?",
        "Winding down? Let's review today's insights.",
        "Evening sync. What did we learn today?",
        "Your brain is full today. Care to offload?"
      ];
    }
    
    // Universal brain/assistant prompts
    options.push("What shall we explore in your Nexus today?");
    options.push("Ready to connect some ideas?");
    options.push("How can I help you organize your thoughts?");
    
    return options[Math.floor(Math.random() * options.length)];
  }, []);

  const highestArea = dynamicAreas.length > 0 
    ? [...dynamicAreas].sort((a, b) => b.dynamicMomentum - a.dynamicMomentum)[0]
    : null;

  // Build Neural Stream (Recent Activity)
  const allStreamItems = React.useMemo(() => {
    let items: { id: string, type: string, title: string, date: string, color: string }[] = [];
    
    tasks.filter(t => t.status === 'done' && t.completedAt).forEach(t => {
      items.push({ id: t.id, type: 'Task Completed', title: t.title, date: t.completedAt!, color: colors.foreground });
    });
    projects.filter(p => p.status === 'completed' && p.completedAt).forEach(p => {
      items.push({ id: p.id, type: 'Project Completed', title: p.title, date: p.completedAt!, color: colors.businessColor });
    });
    goals.filter(g => g.status === 'completed' && g.completedAt).forEach(g => {
      items.push({ id: g.id, type: 'Goal Reached', title: g.title, date: g.completedAt!, color: colors.craftColor });
    });
    captures.forEach(c => {
      items.push({ id: c.id, type: 'Thought Captured', title: c.summary || 'Raw Voice Note', date: c.createdAt, color: colors.mindColor });
    });
    memories.forEach(m => {
      items.push({ id: m.id, type: 'Memory Saved', title: m.content || 'New Memory', date: m.createdAt, color: colors.learningColor });
    });
    
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [tasks, projects, goals, captures, memories, colors]);

  const stream = React.useMemo(() => {
    const start = streamPage * 15;
    return allStreamItems.slice(start, start + 15);
  }, [allStreamItems, streamPage]);

  const leftColumn = (
    <View style={{ flex: 1, gap: 24 }}>
      <View style={{ paddingHorizontal: UI.padding.screen, gap: 16 }}>
        <BrainBriefing />
      </View>
      
      {/* Radar Chart (The Brain) */}
      <View style={styles.section}>
        <View style={{ 
          backgroundColor: colors.card, 
          borderWidth: 1, 
          borderColor: colors.border, 
          borderRadius: 24, 
          padding: 32, 
          alignItems: 'center',
          shadowColor: '#000',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.03,
          shadowRadius: 20,
          elevation: 3 
        }}>
          <View style={{ alignSelf: 'flex-start', marginBottom: 32 }}>
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Heading.semiBold, fontSize: 20, marginBottom: 4 }}>System Balance</Text>
            <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Body.regular, fontSize: 14 }}>Live visualization of your focus and momentum.</Text>
          </View>
          <RadarChart areas={dynamicAreas} />
        </View>
      </View>
      
      {/* Life Areas Grid */}
      <View style={styles.section}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
          Life areas
        </Text>
        {isLoading ? (
          <ActivityIndicator color={colors.primary} />
        ) : dynamicAreas.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
            No life areas yet — they'll be seeded on first launch.
          </Text>
        ) : (
          <View style={styles.areaGrid}>
            {dynamicAreas.map(area => (
              <View key={area.id} style={styles.areaCell}>
                <LifeAreaCard
                  area={area}
                  color={getAreaColor(area.name, colors)}
                  onPress={() => router.push(`/life-area/${area.id}`)}
                />
              </View>
            ))}
          </View>
        )}
      </View>
    </View>
  );

  const rightColumn = (
    <View style={{ flex: isWide ? 0.8 : 1, gap: UI.spacing.lg, paddingLeft: isWide ? 24 : 0, borderLeftWidth: isWide ? 1 : 0, borderLeftColor: colors.border }}>
      <KnowledgeClusters />

      {/* Neural Stream */}
      <View style={[styles.section, { marginTop: isWide ? 0 : UI.spacing.md }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
          Neural Stream
        </Text>
        {stream.length === 0 ? (
          <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>No recent activity to show.</Text>
        ) : (
          <View style={{ 
             backgroundColor: colors.card, 
             padding: 24, 
             borderRadius: 24, 
             borderWidth: 1, 
             borderColor: colors.border,
             shadowColor: '#000',
             shadowOffset: { width: 0, height: 10 },
             shadowOpacity: 0.03,
             shadowRadius: 20,
             elevation: 3,
             gap: 20 
          }}>
            {stream.map((item, i) => (
              <View key={item.id + i} style={{ flexDirection: 'row', gap: 16 }}>
                <View style={{ width: 2, backgroundColor: colors.border, alignItems: 'center' }}>
                   <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: item.color, marginTop: 4 }} />
                </View>
                <View style={{ flex: 1, paddingBottom: 8, borderBottomWidth: i === stream.length - 1 ? 0 : StyleSheet.hairlineWidth, borderBottomColor: colors.border }}>
                   <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                     <Text style={{ color: item.color, fontSize: 11, fontFamily: Fonts.Body.semiBold, textTransform: 'uppercase', letterSpacing: 0.5 }}>
                       {item.type}
                     </Text>
                     <Text style={{ color: colors.foreground, fontSize: 12, fontFamily: Fonts.Body.medium, opacity: 0.8 }}>
                       {new Date(item.date).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' })}
                     </Text>
                   </View>
                   <Text style={{ color: colors.foreground, fontSize: Fonts.Size.body, marginTop: 6, fontFamily: Fonts.Body.regular, lineHeight: 22 }} numberOfLines={3}>
                     {item.title}
                   </Text>
                </View>
              </View>
            ))}
            
            {/* Pagination Controls */}
            {allStreamItems.length > 15 && (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8, paddingTop: 20, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border }}>
                <Pressable 
                  onPress={() => setStreamPage(p => Math.max(0, p - 1))} 
                  disabled={streamPage === 0} 
                  style={{ opacity: streamPage === 0 ? 0.3 : 1, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Ionicons name="chevron-back" size={16} color={colors.foreground} />
                  <Text style={{ color: colors.foreground, fontFamily: Fonts.Body.semiBold, fontSize: 13 }}>Newer</Text>
                </Pressable>
                
                <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: Fonts.Body.regular }}>
                  Page {streamPage + 1} of {Math.ceil(allStreamItems.length / 15)}
                </Text>

                <Pressable 
                  onPress={() => setStreamPage(p => p + 1)} 
                  disabled={(streamPage + 1) * 15 >= allStreamItems.length} 
                  style={{ opacity: (streamPage + 1) * 15 >= allStreamItems.length ? 0.3 : 1, padding: 8, flexDirection: 'row', alignItems: 'center', gap: 6 }}
                >
                  <Text style={{ color: colors.foreground, fontFamily: Fonts.Body.semiBold, fontSize: 13 }}>Older</Text>
                  <Ionicons name="chevron-forward" size={16} color={colors.foreground} />
                </Pressable>
              </View>
            )}
          </View>
        )}
      </View>
    </View>
  );

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topPad + UI.spacing.sm,
        paddingBottom: TAB_BAR_HEIGHT + insets.bottom + UI.padding.screen,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={[styles.headerRow, { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }]}>
        <View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 6 }}>
            {/* Pulsing Status Dot */}
            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colors.primary, shadowColor: colors.primary, shadowOpacity: 0.8, shadowRadius: 6, shadowOffset: {width:0, height:0}, elevation: 4 }} />
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Heading.bold, fontSize: 26, letterSpacing: -0.5 }}>
              {greetingText}
            </Text>
          </View>
          <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Body.regular, fontSize: 15, letterSpacing: 0.2, marginLeft: 22 }}>
            {highestArea 
              ? `System active · ${memories.length} memories · Peak momentum in ${highestArea.name}`
              : `System active · ${memories.length} memories · ${dynamicAreas.length} life areas`}
          </Text>
        </View>
        <Pressable 
           onPress={() => router.push('/search')}
           style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, alignItems: 'center', justifyContent: 'center', shadowColor: '#000', shadowOffset: {width: 0, height: 4}, shadowOpacity: 0.05, shadowRadius: 8, elevation: 2 }}
        >
           <Search size={20} color={colors.foreground} strokeWidth={2.5} />
        </Pressable>
      </View>

      {/* Divider */}
      <View style={{ height: 1, backgroundColor: colors.border, marginHorizontal: UI.padding.screen, marginTop: 24, marginBottom: 32 }} />

      <View style={{ flexDirection: isWide ? 'row' : 'column', gap: isWide ? 24 : UI.spacing.lg }}>
        {leftColumn}
        {rightColumn}
      </View>

    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: { paddingHorizontal: UI.padding.screen, gap: 2 },
  title: { fontSize: Fonts.Size.title },
  subtitle: { fontSize: Fonts.Size.meta },
  section: { paddingHorizontal: UI.padding.screen, gap: UI.spacing.sm },
  sectionPadded: { paddingHorizontal: UI.padding.screen },
  sectionTitle: { fontSize: Fonts.Size.section },
  areaGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: UI.spacing.sm },
  areaCell: { width: '48%' },
  card: {
    borderRadius: UI.radius,
    borderWidth: UI.border.width,
    padding: UI.padding.card,
    backgroundColor: '#FFFFFF',
    ...UI.shadow.card,
  },
  emptyText: { fontSize: Fonts.Size.body, textAlign: 'center', fontFamily: Fonts.Body.regular },
});
