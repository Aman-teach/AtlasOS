import React from 'react';
import { View, Text, StyleSheet, ScrollView, Platform } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Calendar, AudioLines } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { useAtlas } from '@/context/AtlasContext';
import { format, isToday, isYesterday } from 'date-fns';
import { AnimatedPressable } from '@/components/AnimatedPressable';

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

  // Generate a dynamic, personalized greeting
  const getDynamicPrompt = () => {
    const hour = new Date().getHours();
    let timeGreeting = "Hello";
    if (hour < 12) timeGreeting = "Good morning";
    else if (hour < 18) timeGreeting = "Good afternoon";
    else timeGreeting = "Good evening";

    const prompts = [
      "What's on your mind right now?",
      "Care to share a quick thought?",
      "Any brilliant ideas brewing?",
      "Take a deep breath and reflect...",
      "What's the most important thing today?",
      "Let's capture some magic.",
      "Clear your mind. Start speaking.",
      "What did you learn today?"
    ];
    
    // Pick a prompt based on the day of the year so it changes daily, 
    // or just randomly. Random is fun on every mount.
    const randomPrompt = prompts[Math.floor(Math.random() * prompts.length)];
    
    return `${timeGreeting}. ${randomPrompt}`;
  };

  const [promptText] = React.useState(getDynamicPrompt());

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      
      {/* Journal Header Capture Section */}
      <View style={[styles.topSection, { paddingTop: insets.top + 40, borderBottomColor: colors.border }]}>
        <View style={styles.headerContent}>
          <Text style={[styles.dateSub, { color: colors.primary }]}>
            {format(new Date(), 'EEEE, MMMM do').toUpperCase()}
          </Text>
          <Text style={[styles.pageTitle, { color: colors.foreground }]}>
            {promptText}
          </Text>
          
          <AnimatedPressable 
            onPress={handleStartSession}
            haptic
            scaleTo={0.96}
            style={[
              styles.captureAction,
              { backgroundColor: colors.primary + '08', borderColor: colors.primary + '20' }
            ]}
          >
            <View style={[styles.micIconWrapper, { backgroundColor: colors.primary + '15' }]}>
              <AudioLines size={24} color={colors.primary} strokeWidth={2.5} />
            </View>
            <Text style={[styles.captureActionText, { color: colors.foreground }]}>
              Tap to begin capturing...
            </Text>
          </AnimatedPressable>
        </View>
      </View>

      {/* History Log - Timeline View */}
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
          <View style={styles.timelineList}>
            {/* The vertical timeline spine */}
            <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
            
            {voiceCaptures.map(capture => {
              const preview = capture.summary 
                ? capture.summary.split('\n').filter(l => l.trim().length > 0 && !l.startsWith('#')).join(' ').substring(0, 100) + '...'
                : (capture.rawText ? capture.rawText.substring(0, 100) + '...' : 'Processing...');
              
              // Try to extract a title from the summary if available
              const titleMatch = capture.summary?.match(/^#+\s*(.*)/m);
              const cardTitle = titleMatch ? titleMatch[1] : `Voice Session`;

              return (
                <View key={capture.id} style={styles.timelineItem}>
                  {/* Timeline Dot */}
                  <View style={[styles.timelineDot, { backgroundColor: colors.background, borderColor: colors.primary }]} />
                  
                  {/* Card Content */}
                  <AnimatedPressable 
                    onPress={() => handleOpenCapture(capture.id)}
                    scaleTo={0.98}
                    style={[
                      styles.card,
                      { 
                        backgroundColor: colors.card, 
                        borderColor: colors.border,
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
                  </AnimatedPressable>
                </View>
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
    paddingHorizontal: 24,
    paddingBottom: 48,
    borderBottomWidth: 1,
  },
  headerContent: {
    maxWidth: 600,
  },
  dateSub: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  pageTitle: {
    fontSize: 32,
    fontFamily: 'Inter_700Bold',
    marginBottom: 24,
    letterSpacing: -0.5,
  },
  
  /* Capture Action Style */
  captureAction: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
    maxWidth: 400,
  },
  micIconWrapper: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 16,
  },
  captureActionText: {
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },

  historyContainer: {
    flex: 1,
  },
  historyTitle: {
    fontSize: 20,
    fontFamily: 'Inter_700Bold',
    marginBottom: 24,
    letterSpacing: -0.3,
  },
  
  /* Timeline Styles */
  timelineList: {
    position: 'relative',
    paddingLeft: 20,
    paddingBottom: 20,
  },
  timelineLine: {
    position: 'absolute',
    left: 7,
    top: 10,
    bottom: 0,
    width: 2,
    borderRadius: 1,
  },
  timelineItem: {
    position: 'relative',
    marginBottom: 24,
  },
  timelineDot: {
    position: 'absolute',
    left: -19,
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 3,
    top: 32, // align with card center roughly
    zIndex: 2,
  },
  card: {
    padding: 20,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: 'Inter_600SemiBold',
    flex: 1,
    marginRight: 12,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 16,
  },
  statusText: {
    fontSize: 11,
    fontFamily: 'Inter_700Bold',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardPreview: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
    marginBottom: 16,
  },
  cardFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 13,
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
