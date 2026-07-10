import React from 'react';
import { View, Text, StyleSheet, Pressable, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Mic, Calendar, AudioLines } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useAtlas } from '@/context/AtlasContext';
import { format, isToday, isYesterday } from 'date-fns';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';

export default function CaptureScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { captures } = useAtlas();

  // Sort captures by date descending, only showing voice/audio captures
  const voiceCaptures = captures
    .filter(c => c.type === 'voice' || (c.type as any) === 'audio')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const handleStartSession = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    router.push('/session');
  };

  const handleOpenCapture = (id: string) => {
    router.push(`/capture/${id}`);
  };

  const formatHeaderDate = (dateStr: string) => {
    const d = new Date(dateStr);
    if (isToday(d)) return 'Today';
    if (isYesterday(d)) return 'Yesterday';
    return format(d, 'MMM d, yyyy');
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      
      {/* Header section with capture button */}
      <View style={[styles.topSection, { paddingTop: insets.top + 24, borderBottomColor: colors.border }]}>
        <View style={styles.centerWrap}>
          <Pressable 
            onPress={handleStartSession}
            style={({ pressed }) => [
              styles.micButton,
              { backgroundColor: colors.primary, opacity: pressed ? 0.8 : 1 }
            ]}
          >
            <Mic size={36} color={colors.primaryForeground} strokeWidth={2} />
          </Pressable>
          <Text style={[styles.title, { color: colors.foreground }]}>
            Start Capture
          </Text>
          <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
            Tap to record your thoughts, ideas, or deep work sessions.
          </Text>
        </View>
      </View>

      {/* History Log */}
      <ScrollView 
        style={styles.historyContainer} 
        contentContainerStyle={{ padding: 24, paddingBottom: 100 }}
      >
        <Text style={[styles.historyTitle, { color: colors.foreground }]}>Memory Log</Text>
        
        {voiceCaptures.length === 0 ? (
          <View style={styles.emptyState}>
            <AudioLines size={48} color={colors.mutedForeground} style={{ opacity: 0.5 }} strokeWidth={1.5} />
            <Text style={[styles.emptyText, { color: colors.mutedForeground }]}>
              Your voice note history will appear here.
            </Text>
          </View>
        ) : (
          <View style={styles.list}>
            {voiceCaptures.map(capture => {
              const preview = capture.summary 
                ? capture.summary.split('\n').filter(l => l.trim().length > 0 && !l.startsWith('#')).join(' ').substring(0, 100) + '...'
                : (capture.rawText ? capture.rawText.substring(0, 100) + '...' : 'Processing...');
              
              // Try to extract a title from the summary if available
              const titleMatch = capture.summary?.match(/^#+\s*(.*)/m);
              const cardTitle = titleMatch ? titleMatch[1] : `Voice Session`;

              return (
                <Pressable 
                  key={capture.id}
                  onPress={() => handleOpenCapture(capture.id)}
                  style={({ pressed }) => [
                    styles.card,
                    { 
                      backgroundColor: colors.card, 
                      borderColor: colors.border,
                      opacity: pressed ? 0.8 : 1 
                    }
                  ]}
                >
                  <View style={styles.cardHeader}>
                    <Text style={[styles.cardTitle, { color: colors.foreground }]} numberOfLines={1}>
                      {cardTitle}
                    </Text>
                    <View style={[
                      styles.statusBadge, 
                      { backgroundColor: capture.status === 'done' ? '#10b98120' : '#f59e0b20' }
                    ]}>
                      <Text style={[
                        styles.statusText, 
                        { color: capture.status === 'done' ? '#10b981' : '#f59e0b' }
                      ]}>
                        {capture.status === 'done' ? 'Completed' : 'Raw'}
                      </Text>
                    </View>
                  </View>
                  
                  <Text style={[styles.cardPreview, { color: colors.mutedForeground }]} numberOfLines={2}>
                    {preview.replace(/\*\*/g, '')}
                  </Text>
                  
                  <View style={styles.cardFooter}>
                    <Calendar size={14} color={colors.mutedForeground} strokeWidth={2} />
                    <Text style={[styles.dateText, { color: colors.mutedForeground }]}>
                      {formatHeaderDate(capture.createdAt)} at {format(new Date(capture.createdAt), 'h:mm a')}
                    </Text>
                  </View>
                </Pressable>
              );
            })}
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  topSection: {
    alignItems: 'center',
    paddingBottom: 32,
    borderBottomWidth: 1,
  },
  centerWrap: { alignItems: 'center', gap: 12 },
  micButton: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  title: { fontSize: 20, fontFamily: 'Inter_700Bold', marginTop: 8 },
  subtitle: { fontSize: 14, fontFamily: 'Inter_400Regular', textAlign: 'center', maxWidth: 280, lineHeight: 20 },
  
  historyContainer: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 18,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 16,
  },
  list: {
    gap: 12,
  },
  card: {
    padding: 16,
    borderRadius: 12,
    borderWidth: 1,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 8,
  },
  cardTitle: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    textTransform: 'uppercase',
  },
  cardPreview: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    lineHeight: 20,
    marginBottom: 12,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  dateText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 48,
    gap: 16,
  },
  emptyText: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  }
});
