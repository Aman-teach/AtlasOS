import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { router, useLocalSearchParams } from 'expo-router';
import { useAtlas } from '@/context/AtlasContext';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { format } from 'date-fns';

type Tab = 'overview' | 'notes' | 'insights' | 'transcript';

export default function CaptureDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { captures, approveCapture } = useAtlas();

  const [activeTab, setActiveTab] = useState<Tab>('overview');
  const [selectedTaskIndices, setSelectedTaskIndices] = useState<Set<number>>(new Set());

  const capture = captures.find(c => c.id === id);

  useEffect(() => {
    if (capture?.extractedTasks && capture.status !== 'done') {
      const indices = new Set(capture.extractedTasks.map((_, i) => i));
      setSelectedTaskIndices(indices);
    }
  }, [capture?.extractedTasks, capture?.status]);

  const toggleTask = (index: number) => {
    const newSet = new Set(selectedTaskIndices);
    if (newSet.has(index)) newSet.delete(index);
    else newSet.add(index);
    setSelectedTaskIndices(newSet);
  };

  if (!capture) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: colors.foreground }}>Capture not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16 }}>
          <Text style={{ color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  // Split summary and insights if we can. (Assuming AI generated insights are sometimes embedded, or we just rely on summary and rawText for now)
  // For the viewing screen, we'll just display summary in overview. 
  // We don't have separate `sessionInsights` stored in `Capture` currently, so we'll just fall back to displaying the raw extracted tasks/memories in insights if any.
  
  const formattedDate = format(new Date(capture.createdAt), 'MMM d, yyyy • h:mm a');

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12, borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.foreground} />
          </Pressable>
          
          <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
            {formattedDate}
          </Text>
          
          <View style={{ width: 24 }} />
        </View>
        <Text style={[styles.sessionTitle, { color: colors.foreground }]}>
          Session Details
        </Text>
        
        <View style={styles.tabs}>
          {(['overview', 'transcript', 'insights'] as Tab[]).map(tab => (
            <Pressable 
              key={tab} 
              onPress={() => setActiveTab(tab)}
              style={[styles.tab, activeTab === tab && { borderBottomColor: colors.primary }]}
            >
              <Text style={[
                styles.tabText, 
                { color: activeTab === tab ? colors.foreground : colors.mutedForeground },
                activeTab === tab && { fontFamily: 'Inter_600SemiBold' }
              ]}>
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
              </Text>
            </Pressable>
          ))}
        </View>
      </View>

      {/* Content Area */}
      <View style={styles.content}>
        
        {activeTab === 'overview' && (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {capture.summary ? (
              <MarkdownRenderer content={capture.summary} />
            ) : (
              <View style={styles.placeholderView}>
                <Text style={[styles.placeholderText, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  {capture.status === 'raw' ? 'Session is still processing...' : 'No summary available.'}
                </Text>
              </View>
            )}
          </ScrollView>
        )}

        {activeTab === 'transcript' && (
          <ScrollView contentContainerStyle={styles.scrollContent}>
             <Text style={{ color: colors.foreground, fontSize: 16, lineHeight: 24, fontFamily: 'Inter_400Regular' }}>
                {capture.rawText || 'No transcript available.'}
              </Text>
          </ScrollView>
        )}
        
        {activeTab === 'insights' && (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {capture.extractedMemories && capture.extractedMemories.length > 0 ? (
              <View style={{ gap: 16 }}>
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 18 }}>Extracted Insights</Text>
                {capture.extractedMemories.map((mem, i) => (
                  <View key={i} style={{ padding: 12, backgroundColor: colors.card, borderRadius: 8, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', marginBottom: 4, textTransform: 'capitalize' }}>
                      {mem.type}
                    </Text>
                    <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', lineHeight: 20 }}>
                      {mem.content}
                    </Text>
                  </View>
                ))}
              </View>
            ) : (
              <View style={styles.placeholderView}>
                <Text style={[styles.placeholderText, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  No specific insights extracted.
                </Text>
              </View>
            )}
            
            {capture.extractedTasks && capture.extractedTasks.length > 0 && (
              <View style={{ gap: 16, marginTop: 24 }}>
                <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 18 }}>Suggested Tasks</Text>
                {capture.extractedTasks.map((t, i) => {
                  const isSelected = selectedTaskIndices.has(i);
                  return (
                    <Pressable 
                      key={i} 
                      onPress={() => toggleTask(i)}
                      style={{ padding: 12, backgroundColor: colors.card, borderRadius: 8, borderWidth: 1, borderColor: isSelected ? colors.primary : colors.border, opacity: isSelected ? 1 : 0.6 }}
                    >
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 }}>
                          <Ionicons 
                            name={isSelected ? "checkmark-circle" : "ellipse-outline"} 
                            size={20} 
                            color={isSelected ? colors.primary : colors.mutedForeground} 
                          />
                          <Text style={{ color: colors.foreground, fontFamily: 'Inter_500Medium', flex: 1 }}>
                            {t.title}
                          </Text>
                        </View>
                        {t.priority && (
                          <View style={{ backgroundColor: t.priority === 'high' ? '#ef444420' : t.priority === 'low' ? '#8b5cf620' : '#f59e0b20', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 }}>
                            <Text style={{ fontSize: 10, fontFamily: 'Inter_600SemiBold', color: t.priority === 'high' ? '#ef4444' : t.priority === 'low' ? '#8b5cf6' : '#f59e0b', textTransform: 'uppercase' }}>
                              {t.priority}
                            </Text>
                          </View>
                        )}
                      </View>
                      {t.estimateMin && (
                        <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 4, marginLeft: 30, fontFamily: 'Inter_400Regular' }}>
                          Est. Time: {t.estimateMin} mins
                        </Text>
                      )}
                    </Pressable>
                  );
                })}
                
                {capture.extractedTasks.length > 0 ? (
                  <Pressable 
                    onPress={async () => {
                       const tasksToApprove = capture.extractedTasks!.filter((_, i) => selectedTaskIndices.has(i));
                       await approveCapture(capture.id, tasksToApprove, []);
                       alert(`Added ${tasksToApprove.length} task(s) to your workspace!`);
                    }}
                    style={{ backgroundColor: colors.primary, padding: 16, borderRadius: 8, alignItems: 'center', marginTop: 8 }}
                    disabled={selectedTaskIndices.size === 0}
                  >
                    <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }}>
                      Approve & Add ({selectedTaskIndices.size}) Tasks
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            )}
          </ScrollView>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    borderBottomWidth: 1,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 8,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
  },
  dateText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  },
  sessionTitle: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    paddingHorizontal: 24,
    marginBottom: 20,
  },
  tabs: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    gap: 8,
  },
  tab: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 100,
  },
  placeholderView: {
    padding: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderText: {
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
});

