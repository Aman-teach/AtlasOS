import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, ActivityIndicator, TextInput, KeyboardAvoidingView, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { Sparkles, Clock, CheckSquare, PenTool } from 'lucide-react-native';
import { API_URL } from '@/constants/Api';
import * as Haptics from 'expo-haptics';

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q: string }>();
  const [query, setQuery] = useState(q || '');
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { memories, tasks, captures, goals, projects } = useAtlas();
  
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);

  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setResults([]);
    setAiAnswer(null);

    try {
      // 1. Local Keyword Search (Immediate results & Fallback)
      const lowerQuery = searchQuery.toLowerCase();
      let localMatches: any[] = [];
      
      memories.forEach(m => {
        if (m.content?.toLowerCase().includes(lowerQuery)) localMatches.push({ type: 'memory', text: m.content });
      });
      tasks.forEach(t => {
        if (t.title?.toLowerCase().includes(lowerQuery) || t.notes?.toLowerCase().includes(lowerQuery)) localMatches.push({ type: 'task', text: t.title });
      });
      captures.forEach((c: any) => {
        if (c.content?.toLowerCase().includes(lowerQuery) || c.summary?.toLowerCase().includes(lowerQuery)) localMatches.push({ type: 'capture', text: c.summary || c.content });
      });
      goals.forEach(g => {
        if (g.title?.toLowerCase().includes(lowerQuery)) localMatches.push({ type: 'goal', text: g.title });
      });
      projects.forEach(p => {
        if (p.title?.toLowerCase().includes(lowerQuery)) localMatches.push({ type: 'project', text: p.title });
      });

      setResults(localMatches);

      // 2. Semantic Search (Enhancement)
      let semanticMatches: any[] = [];
      try {
        const res = await fetch(`${API_URL}/api/embeddings/search`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: searchQuery, limit: 8 })
        });
        
        if (res.ok) {
          const data = await res.json();
          semanticMatches = data.matches || [];
        }
      } catch (err) {
        console.log("Semantic search failed or unavailable, relying on local search.");
      }
      
      // Merge local and semantic
      const allMatches = [...localMatches];
      for (const sm of semanticMatches) {
        if (!allMatches.some(lm => lm.text === sm.text)) {
          allMatches.push(sm);
        }
      }
      setResults(allMatches);

      let searchContext = allMatches.slice(0, 8).map((m: any, i: number) => {
         return `[${i+1}] ${m.type || 'Note'}: ${m.text}`;
      }).join('\n');

      // 2. Synthesize AI Answer
      if (searchContext.length > 0) {
        const prompt = `You are Atlas, the user's Second Brain AI. The user asked: "${searchQuery}". \n\nHere is the exact semantic context pulled from their own brain (memories, tasks, captures):\n${searchContext}\n\nSynthesize an answer using ONLY the provided context. If the context doesn't answer it, just say you couldn't find anything relevant in their brain. Keep your response strictly between 100 and 115 words long. Do not write long articles.`;

        const aiRes = await fetch(`${API_URL}/api/ai/chat/completions`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
             messages: [{ role: 'system', content: prompt }],
             stream: false
          })
        });
        
        if (aiRes.ok) {
          const aiData = await aiRes.json();
          if (aiData.choices && aiData.choices[0]) {
             setAiAnswer(aiData.choices[0].message.content.trim());
          }
        }
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsSearching(false);
    }
  };

  useEffect(() => {
    if (q) performSearch(q);
  }, [q]);

  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 750;
  const topPad = Platform.OS === 'web' && !isWide ? 67 : insets.top;

  const content = (
    <View style={[styles.root, { backgroundColor: Platform.OS === 'web' && isWide ? 'transparent' : colors.background }]}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'web' && isWide ? 24 : topPad + 12, borderBottomColor: colors.border, flexDirection: 'column', alignItems: 'stretch' }]}>
        <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 12 }}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={{ flex: 1, textAlign: 'center', color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 16, marginRight: 24 }}>
            The Nexus
          </Text>
        </View>

        <TextInput 
          style={[styles.searchInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Search the Nexus or type a command..."
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          autoFocus
          onSubmitEditing={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            performSearch(query);
          }}
        />

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingVertical: 12, gap: 8 }}>
          <Pressable 
            onPress={() => router.push('/new-task')}
            style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <CheckSquare size={16} color={colors.foreground} />
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>New Task</Text>
          </Pressable>
          
          <Pressable 
            onPress={() => router.push('/(tabs)/capture')}
            style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <PenTool size={16} color={colors.foreground} />
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>Capture</Text>
          </Pressable>

          <Pressable 
            onPress={() => router.push('/mini-timer')}
            style={[styles.quickAction, { backgroundColor: colors.card, borderColor: colors.border }]}
          >
            <Clock size={16} color={colors.foreground} />
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', fontSize: 13 }}>Start Timer</Text>
          </Pressable>
        </ScrollView>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 100, gap: 24 }} showsVerticalScrollIndicator={false}>
        
        {isSearching && (
          <View style={{ alignItems: 'center', padding: 40 }}>
            <ActivityIndicator color={colors.primary} size="large" />
            <Text style={{ color: colors.mutedForeground, marginTop: 12, fontFamily: 'Inter_500Medium' }}>Searching your neural network...</Text>
          </View>
        )}

        {!isSearching && aiAnswer && (
          <View style={[styles.aiCard, { backgroundColor: colors.card, borderColor: colors.primary + '50' }]}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 8 }}>
              <Ionicons name="sparkles" size={16} color={colors.primary} />
              <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold' }}>Atlas Synthesis</Text>
            </View>
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', lineHeight: 22 }}>
              {aiAnswer}
            </Text>
          </View>
        )}

        {!isSearching && results.length > 0 && (
          <View style={{ gap: 12 }}>
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 18 }}>Related Nodes</Text>
            {results.map((r, idx) => (
              <View key={idx} style={[styles.resultCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                   <Ionicons name={r.type === 'task' ? 'checkbox' : 'git-commit'} size={14} color={colors.mutedForeground} />
                   <Text style={{ color: colors.mutedForeground, fontSize: 12, textTransform: 'uppercase', fontFamily: 'Inter_600SemiBold' }}>
                     {r.type || 'Note'}
                   </Text>
                </View>
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 15 }}>
                  {r.text}
                </Text>
              </View>
            ))}
          </View>
        )}

        {!isSearching && results.length === 0 && query.trim() !== '' && (
          <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 40, fontFamily: 'Inter_400Regular' }}>
            No memories or tasks found for "{query}".
          </Text>
        )}

      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {Platform.OS === 'web' && isWide ? (
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} />
          <View style={{ flex: 1, alignItems: 'center', paddingTop: 60 }} pointerEvents="box-none">
            <View style={{ 
              width: 750, 
              maxHeight: '85%',
              backgroundColor: colors.background, 
              borderRadius: 24, 
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: colors.border,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 20 },
              shadowOpacity: 0.15,
              shadowRadius: 40,
              elevation: 10
            }}>
              {content}
            </View>
          </View>
        </BlurView>
      ) : content}
    </KeyboardAvoidingView>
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
    gap: 12,
  },
  backBtn: { padding: 4, marginLeft: -4 },
  searchInput: {
    height: 48,
    borderRadius: 12,
    borderWidth: 1,
    paddingHorizontal: 16,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  quickAction: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    gap: 6,
  },
  aiCard: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
  },
  resultCard: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  }
});
