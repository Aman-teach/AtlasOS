import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { API_URL } from '@/constants/Api';
import * as Haptics from 'expo-haptics';

export default function ClusterDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tags, tasks, memories, lifeAreas } = useAtlas();

  const isTag = tags.some(t => t.id === id);
  const isLifeArea = lifeAreas.some(a => a.id === id);

  if (!isTag && !isLifeArea) return null;

  let clusterName = '';
  let clusterColor = colors.primary;

  if (isTag) {
    const t = tags.find(x => x.id === id);
    clusterName = t?.name || '';
    clusterColor = t?.color || colors.primary;
  } else if (isLifeArea) {
    const a = lifeAreas.find(x => x.id === id);
    clusterName = a?.name || '';
    const map: Record<string, string> = {
      Business: colors.businessColor,
      Craft: colors.craftColor,
      Health: colors.healthColor,
      Mind: colors.mindColor,
      Learning: colors.learningColor,
    };
    clusterColor = map[clusterName] || colors.primary;
  }

  const [analysis, setAnalysis] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);

  const clusterTasks = tasks.filter(t => t.tagIds?.includes(id) || t.lifeAreaId === id);
  const clusterMemories = memories.filter(m => m.tags?.includes(id));
  
  const totalNodes = clusterTasks.length + clusterMemories.length;

  const handleAnalyze = async () => {
    if (totalNodes === 0) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    setIsAnalyzing(true);
    setAnalysis(null);

    try {
      const taskSummary = clusterTasks.map(t => `- Task: ${t.title} (${t.status})`).join('\n');
      const memorySummary = clusterMemories.map(m => `- Memory: ${m.content}`).join('\n');
      
      const prompt = `You are the Atlas Life OS AI. You are analyzing the user's "${clusterName}" cluster, which contains the following nodes:\n\nTasks:\n${taskSummary}\n\nMemories:\n${memorySummary}\n\nFind any recurring problems, friction points, deep insights, or contradictions. Be brutally honest. Output one actionable paragraph.`;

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
           setAnalysis(data.choices[0].message.content.trim());
        }
      } else {
        setAnalysis("Failed to connect to the neural core. Try again later.");
      }
    } catch (e) {
      setAnalysis("Failed to connect to the neural core. Try again later.");
    } finally {
      setIsAnalyzing(false);
    }
  };

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.foreground }]}>Cluster</Text>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 24 }} showsVerticalScrollIndicator={false}>
        <View style={styles.hero}>
          <View style={[styles.iconBox, { backgroundColor: clusterColor + '20' }]}>
            <Ionicons name="planet" size={32} color={clusterColor} />
          </View>
          <Text style={[styles.clusterName, { color: colors.foreground }]}>#{clusterName}</Text>
          <Text style={[styles.clusterMeta, { color: colors.mutedForeground }]}>{totalNodes} nodes in this cluster</Text>
        </View>

        <Pressable 
          onPress={handleAnalyze} 
          disabled={isAnalyzing || totalNodes === 0}
          style={[styles.analyzeBtn, { backgroundColor: colors.primary, opacity: isAnalyzing || totalNodes === 0 ? 0.7 : 1 }]}
        >
          {isAnalyzing ? (
            <ActivityIndicator color="#fff" />
          ) : (
            <>
              <Ionicons name="sparkles" size={18} color="#fff" />
              <Text style={styles.analyzeBtnText}>Analyze Cluster</Text>
            </>
          )}
        </Pressable>

        {analysis && (
          <View style={[styles.analysisCard, { backgroundColor: colors.card, borderColor: clusterColor + '60' }]}>
            <View style={styles.analysisHeader}>
              <Ionicons name="bulb" size={20} color={clusterColor} />
              <Text style={[styles.analysisTitle, { color: colors.foreground }]}>AI Insight</Text>
            </View>
            <Text style={[styles.analysisText, { color: colors.foreground }]}>{analysis}</Text>
          </View>
        )}

        {/* Nodes Grid */}
        <View style={styles.nodesSection}>
          <Text style={[styles.sectionTitle, { color: colors.foreground }]}>Nodes ({totalNodes})</Text>
          
          <View style={styles.grid}>
            {clusterMemories.map(m => (
              <View key={m.id} style={[styles.nodeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.nodeHeader}>
                   <Ionicons name="git-commit-outline" size={14} color={colors.learningColor} />
                   <Text style={[styles.nodeType, { color: colors.learningColor }]}>Memory</Text>
                </View>
                <Text style={[styles.nodeTitle, { color: colors.foreground }]} numberOfLines={4}>{m.content}</Text>
              </View>
            ))}
            {clusterTasks.map(t => (
              <View key={t.id} style={[styles.nodeCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={styles.nodeHeader}>
                   <Ionicons name="git-commit-outline" size={14} color={colors.businessColor} />
                   <Text style={[styles.nodeType, { color: colors.businessColor }]}>Task</Text>
                </View>
                <Text style={[styles.nodeTitle, { color: colors.foreground }]} numberOfLines={2}>{t.title}</Text>
                {t.status === 'done' && <Ionicons name="checkmark-circle" size={16} color={colors.primary} style={{ marginTop: 8 }} />}
              </View>
            ))}
          </View>
        </View>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { marginRight: 12 },
  headerTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 },
  hero: { alignItems: 'center', gap: 8 },
  iconBox: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  clusterName: { fontSize: 28, fontFamily: 'Inter_700Bold' },
  clusterMeta: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  analyzeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 12,
    gap: 8,
  },
  analyzeBtnText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  analysisCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 12,
  },
  analysisHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  analysisTitle: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  analysisText: { fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 22 },
  nodesSection: { gap: 12 },
  sectionTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  nodeCard: {
    width: '48%',
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    gap: 6,
  },
  nodeHeader: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  nodeType: { fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase' },
  nodeTitle: { fontSize: 14, fontFamily: 'Inter_500Medium', lineHeight: 20 },
});
