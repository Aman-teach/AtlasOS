import React, { useState } from 'react';
import {
  View, Text, ScrollView, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator,
} from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronRight, Search, Sparkles, Globe, Infinity as InfinityIcon } from 'lucide-react-native';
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
          backgroundColor: colors.card, 
          borderColor: colors.border, 
          padding: 16, 
          marginHorizontal: 16,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center'
        }
      ]}
    >
      <View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
          <Text style={{ color: colors.primary, fontFamily: Fonts.Body.bold, fontSize: Fonts.Size.meta, textTransform: 'uppercase', letterSpacing: 0.5 }}>
            Atlas Daily Directive
          </Text>
          {dailyDirective && !dailyDirective.read && (
            <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#E74C3C' }} />
          )}
        </View>
        <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>
          {dailyDirective ? `Generated for ${dailyDirective.date}` : 'Generating your directive...'}
        </Text>
      </View>
      <ChevronRight size={20} color={colors.mutedForeground} strokeWidth={2} />
    </Pressable>
  );
}

function ThoughtSearch() {
  const colors = useColors();
  const [query, setQuery] = useState('');

  return (
    <View style={{ paddingHorizontal: 16, marginTop: 8 }}>
      <View style={{
        flexDirection: 'row',
        alignItems: 'center',
        backgroundColor: '#FFFFFF', // Clean white
        borderWidth: UI.border.width,
        borderColor: colors.border,
        borderRadius: UI.radius,
        paddingHorizontal: UI.padding.card,
        paddingVertical: UI.spacing.sm,
        gap: 8,
        ...UI.shadow.card,
      }}>
        <Search size={20} color={colors.mutedForeground} strokeWidth={2} />
        <TextInput 
          placeholder="Thought search (e.g. 'burnout lessons')..."
          placeholderTextColor={colors.mutedForeground}
          style={{ flex: 1, color: colors.foreground, fontSize: Fonts.Size.body, fontFamily: Fonts.Body.regular }}
          value={query}
          onChangeText={setQuery}
          returnKeyType="search"
          onSubmitEditing={() => {
            if (query.trim()) {
              router.push(`/search?q=${encodeURIComponent(query)}`);
            }
          }}
        />
        <Sparkles size={18} color={colors.primary} strokeWidth={2} />
      </View>
    </View>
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

  if (clusters.length === 0) return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>Knowledge Clusters</Text>
      <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Body.regular }}>No populated clusters found. Add a tag or assign tasks to life areas to see them here.</Text>
    </View>
  );

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>Knowledge Clusters</Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: UI.spacing.sm }}>
        {clusters.map(cluster => (
          <Pressable 
            key={cluster.id} 
            onPress={() => router.push(`/cluster/${cluster.id}`)}
            style={{ 
              backgroundColor: '#FFFFFF',
              width: '48%',
              padding: UI.padding.card, 
              borderRadius: UI.radius,
              borderWidth: UI.border.width,
              borderColor: cluster.color + '40',
              gap: 8,
              ...UI.shadow.card,
            }}>
            <View style={{ width: 32, height: 32, borderRadius: 16, backgroundColor: cluster.color + '20', alignItems: 'center', justifyContent: 'center' }}>
               <Globe size={16} color={cluster.color} strokeWidth={2.5} />
            </View>
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Body.semiBold, fontSize: 15 }}>
              #{cluster.name}
            </Text>
            <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Body.medium, fontSize: 13 }}>
              {cluster.count} nodes
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export default function BrainScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { memories, tasks, projects, goals, captures, isLoading, addTask, completeTask } = useAtlas();
  const dynamicAreas = useDynamicMomentum();

  const [diagnosticText, setDiagnosticText] = useState("Analyzing life patterns...");
  const lastFetchedMomentum = React.useRef("");

  React.useEffect(() => {
    if (dynamicAreas.length === 0) return;
    
    const momentumString = dynamicAreas.map(a => `${a.name}:${Math.round(a.dynamicMomentum)}`).join(', ');
    if (lastFetchedMomentum.current === momentumString) return;
    lastFetchedMomentum.current = momentumString;
    
    const fetchAI = async () => {
      try {
        const prompt = `You are an analytical AI diagnosing a user's life progress. They have 5 life areas with the following momentum out of 100:\n${momentumString}\nWrite exactly ONE short, punchy sentence diagnosing their overall state. Be brutally honest if they are neglecting something, or highly encouraging if they are balanced. Do not use asterisks or markdown.`;
        
        const res = await fetch(`${API_URL}/api/ai/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
             messages: [{ role: 'system', content: prompt }],
             stream: false
          })
        });
        if (res.ok) {
          const data = await res.json();
          if (data.choices && data.choices[0]) {
             setDiagnosticText("⚡ " + data.choices[0].message.content.trim());
          }
        }
      } catch (err) {
         setDiagnosticText("⚡ Neural link degraded. Unable to fetch AI diagnosis.");
      }
    };
    
    fetchAI();
  }, [dynamicAreas]);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  // Build Neural Stream (Recent Activity)
  const stream = React.useMemo(() => {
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
    
    return items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()).slice(0, 15);
  }, [tasks, projects, goals, captures, memories]);

  // Dynamic Diagnostics now handled by useEffect

  return (
    <ScrollView
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{
        paddingTop: topPad + UI.spacing.sm,
        paddingBottom: TAB_BAR_HEIGHT + insets.bottom + UI.padding.screen,
        gap: UI.spacing.lg,
      }}
      showsVerticalScrollIndicator={false}
    >
      {/* Header */}
      <View style={styles.headerRow}>
        <Text style={[styles.title, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
          Brain
        </Text>
        <Text style={[styles.subtitle, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>
          {memories.length} memories · {dynamicAreas.length} life areas
        </Text>
      </View>

      <ThoughtSearch />

      {/* The Nexus Button */}
      <View style={{ paddingHorizontal: UI.padding.screen }}>
        <Pressable 
          onPress={() => router.push('/nexus')}
          style={{
            backgroundColor: colors.primary + '08',
            borderWidth: UI.border.width,
            borderColor: colors.primary + '30',
            padding: UI.padding.card,
            borderRadius: UI.radius,
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
        >
          <View style={{ gap: 4 }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
              <InfinityIcon size={20} color={colors.primary} strokeWidth={2.5} />
              <Text style={{ color: colors.primary, fontFamily: Fonts.Heading.bold, fontSize: Fonts.Size.body }}>The Nexus</Text>
            </View>
            <Text style={{ color: colors.primary, fontFamily: Fonts.Body.medium, fontSize: Fonts.Size.meta, opacity: 0.8 }}>Master Cluster (All Projects & Nodes)</Text>
          </View>
          <ChevronRight size={20} color={colors.primary} strokeWidth={2.5} />
        </Pressable>
      </View>

      {/* AI Briefing */}
      <BrainBriefing />

      {/* Radar Chart */}
      {!isLoading && dynamicAreas.length > 0 && (
        <View style={[styles.card, { backgroundColor: '#FFFFFF', borderColor: colors.border, marginHorizontal: UI.padding.screen, paddingVertical: 24 }]}>
          <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold, textAlign: 'center' }]}>
            Life Progress
          </Text>
          <RadarChart areas={dynamicAreas} />
          <Text style={{ color: colors.mutedForeground, textAlign: 'center', fontSize: 13, paddingHorizontal: 16, marginTop: 8 }}>
            {diagnosticText}
          </Text>
        </View>
      )}

      {/* Life Areas */}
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

      <KnowledgeClusters />

      {/* Neural Stream */}
      <View style={[styles.section, { marginTop: UI.spacing.md }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
          Neural Stream
        </Text>
        {stream.length === 0 ? (
          <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>No recent activity to show.</Text>
        ) : (
          <View style={{ gap: 16 }}>
            {stream.map((item, i) => (
              <View key={item.id + i} style={{ flexDirection: 'row', gap: 12 }}>
                <View style={{ width: 1, backgroundColor: colors.border, alignItems: 'center' }}>
                   <View style={{ width: 9, height: 9, borderRadius: 4.5, backgroundColor: item.color, marginTop: 4 }} />
                </View>
                <View style={{ flex: 1, paddingBottom: 4 }}>
                   <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                     <Text style={{ color: item.color, fontSize: 11, fontFamily: Fonts.Body.semiBold, textTransform: 'uppercase' }}>
                       {item.type}
                     </Text>
                     <Text style={{ color: colors.mutedForeground, fontSize: 11, fontFamily: Fonts.Body.regular }}>
                       {item.date.split('T')[0]}
                     </Text>
                   </View>
                   <Text style={{ color: colors.foreground, fontSize: Fonts.Size.body - 1, marginTop: 4, fontFamily: Fonts.Body.regular }} numberOfLines={2}>
                     {item.title}
                   </Text>
                </View>
              </View>
            ))}
          </View>
        )}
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
