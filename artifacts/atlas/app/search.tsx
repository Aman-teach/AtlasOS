import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Platform, ActivityIndicator, TextInput } from 'react-native';
import { useLocalSearchParams, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { API_URL } from '@/constants/Api';
import * as Haptics from 'expo-haptics';

export default function SearchScreen() {
  const { q } = useLocalSearchParams<{ q: string }>();
  const [query, setQuery] = useState(q || '');
  const colors = useColors();
  const insets = useSafeAreaInsets();
  
  const [results, setResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<string | null>(null);

  const performSearch = async (searchQuery: string) => {
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setResults([]);
    setAiAnswer(null);

    try {
      // 1. Semantic Search
      const res = await fetch(`${API_URL}/api/embeddings/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query: searchQuery, limit: 8 })
      });
      
      let searchContext = '';
      if (res.ok) {
        const data = await res.json();
        setResults(data.matches || []);
        
        searchContext = (data.matches || []).map((m: any, i: number) => {
           return `[${i+1}] ${m.type || 'Note'}: ${m.text}`;
        }).join('\n');
      }

      // 2. Synthesize AI Answer
      if (searchContext.length > 0) {
        const prompt = `You are Atlas, the user's Second Brain AI. The user asked: "${searchQuery}". \n\nHere is the exact semantic context pulled from their own brain (memories, tasks, captures):\n${searchContext}\n\nSynthesize an answer using ONLY the provided context. If the context doesn't answer it, just say you couldn't find anything relevant in their brain. Keep it to one short paragraph.`;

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

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <Ionicons name="chevron-back" size={24} color={colors.foreground} />
        </Pressable>
        <TextInput 
          style={[styles.searchInput, { color: colors.foreground, backgroundColor: colors.card, borderColor: colors.border }]}
          value={query}
          onChangeText={setQuery}
          placeholder="Thought search..."
          placeholderTextColor={colors.mutedForeground}
          returnKeyType="search"
          onSubmitEditing={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            performSearch(query);
          }}
        />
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
    flex: 1,
    height: 40,
    borderRadius: 8,
    borderWidth: 1,
    paddingHorizontal: 12,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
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
