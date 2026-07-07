import React, { useState } from 'react';
import {
  View, Text, TextInput, Pressable, StyleSheet,
  Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { ReviewCard } from '@/components/capture/ReviewCard';
import type { Capture, ExtractedTask, ExtractedMemory } from '@/types/atlas';
import * as Haptics from 'expo-haptics';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const TAB_BAR_HEIGHT = 80;

export default function CaptureScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addCapture, understandCapture, approveCapture, discardCapture, captures } = useAtlas();

  const [text, setText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);
  const [reviewCapture, setReviewCapture] = useState<Capture | null>(null);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 + TAB_BAR_HEIGHT : insets.bottom + TAB_BAR_HEIGHT;

  const recentCaptures = captures.slice(0, 10);

  const handleCapture = async () => {
    if (!text.trim()) return;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    setIsProcessing(true);
    try {
      const capture = await addCapture({ type: 'text', rawText: text.trim(), status: 'raw' });
      setText('');
      await understandCapture(capture.id, capture.rawText ?? '');
      // Find the updated capture
      const updated = { ...capture, status: 'reviewed' as const };
      setReviewCapture(updated);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleApprove = async (tasks: ExtractedTask[], memories: ExtractedMemory[]) => {
    if (!reviewCapture) return;
    await approveCapture(reviewCapture.id, tasks, memories);
    setReviewCapture(null);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
  };

  const handleDiscard = async () => {
    if (!reviewCapture) return;
    await discardCapture(reviewCapture.id);
    setReviewCapture(null);
  };

  // When review card needs fresh capture data
  const freshCapture = reviewCapture
    ? (captures.find(c => c.id === reviewCapture.id) ?? reviewCapture)
    : null;

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior="padding"
        style={{ flex: 1 }}
        keyboardVerticalOffset={0}
      >
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 12 }]}>
          <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
            Capture
          </Text>
          <Text style={[styles.headerSub, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
            Dump anything — Atlas will make sense of it
          </Text>
        </View>

        {/* Input area */}
        <View style={[styles.inputWrap, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <TextInput
            value={text}
            onChangeText={setText}
            placeholder="What's on your mind?"
            placeholderTextColor={colors.mutedForeground}
            multiline
            autoCorrect={false}
            style={[styles.input, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}
          />
          <View style={styles.inputFooter}>
            <Text style={[styles.charCount, { color: colors.mutedForeground }]}>
              {text.length} chars
            </Text>
            <Pressable
              onPress={handleCapture}
              disabled={!text.trim() || isProcessing}
              style={({ pressed }) => [
                styles.understandBtn,
                {
                  backgroundColor: text.trim() && !isProcessing ? colors.primary : colors.muted,
                  opacity: pressed ? 0.85 : 1,
                }
              ]}
            >
              {isProcessing ? (
                <ActivityIndicator size="small" color={colors.primaryForeground} />
              ) : (
                <>
                  <Ionicons name="flash" size={15} color={text.trim() ? colors.primaryForeground : colors.mutedForeground} />
                  <Text style={[styles.understandBtnText, {
                    color: text.trim() ? colors.primaryForeground : colors.mutedForeground,
                    fontFamily: 'Inter_600SemiBold',
                  }]}>
                    Understand
                  </Text>
                </>
              )}
            </Pressable>
          </View>
        </View>

        {/* Recent captures */}
        <ScrollView
          style={styles.recents}
          contentContainerStyle={{ padding: 16, paddingBottom: bottomPad }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {recentCaptures.length > 0 && (
            <>
              <Text style={[styles.recentsLabel, { color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold' }]}>
                Recent
              </Text>
              {recentCaptures.map(c => (
                <View
                  key={c.id}
                  style={[styles.recentItem, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <View style={styles.recentTop}>
                    <View style={[styles.statusDot, { backgroundColor: STATUS_COLORS[c.status] }]} />
                    <Text style={[styles.recentStatus, { color: colors.mutedForeground }]}>
                      {STATUS_LABELS[c.status]}
                    </Text>
                    <Text style={[styles.recentTime, { color: colors.mutedForeground }]}>
                      {getTimeAgo(c.createdAt)}
                    </Text>
                  </View>
                  <Text style={[styles.recentText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]} numberOfLines={2}>
                    {c.rawText ?? c.transcript ?? ''}
                  </Text>
                  {c.status === 'reviewed' && (
                    <Pressable onPress={() => setReviewCapture(c)} style={styles.reviewBtn}>
                      <Text style={[styles.reviewBtnText, { color: colors.primary, fontFamily: 'Inter_600SemiBold' }]}>
                        Review
                      </Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </>
          )}
        </ScrollView>
      </KeyboardAvoidingView>

      {/* Review card modal */}
      {freshCapture && freshCapture.status === 'reviewed' && (
        <ReviewCard
          capture={freshCapture}
          visible={reviewCapture !== null}
          onApprove={handleApprove}
          onDiscard={handleDiscard}
          onClose={() => setReviewCapture(null)}
        />
      )}
    </View>
  );
}

const STATUS_COLORS: Record<string, string> = {
  raw: '#7A6654',
  processing: '#C87941',
  reviewed: '#5C7EA8',
  done: '#6B9E6E',
};
const STATUS_LABELS: Record<string, string> = {
  raw: 'Saved',
  processing: 'Processing...',
  reviewed: 'Ready to review',
  done: 'Done',
};

function getTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 16, gap: 4 },
  headerTitle: { fontSize: 24 },
  headerSub: { fontSize: 14 },
  inputWrap: {
    marginHorizontal: 16,
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  input: {
    fontSize: 16,
    lineHeight: 24,
    padding: 16,
    minHeight: 140,
    textAlignVertical: 'top',
  },
  inputFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingBottom: 12,
    paddingTop: 4,
  },
  charCount: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  understandBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 10,
  },
  understandBtnText: { fontSize: 14 },
  recents: { flex: 1, marginTop: 16 },
  recentsLabel: { fontSize: 12, letterSpacing: 0.5, textTransform: 'uppercase', marginBottom: 10 },
  recentItem: {
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 13,
    marginBottom: 8,
    gap: 6,
  },
  recentTop: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  recentStatus: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  recentTime: { fontSize: 11, fontFamily: 'Inter_400Regular', marginLeft: 'auto' },
  recentText: { fontSize: 14, lineHeight: 20 },
  reviewBtn: { alignSelf: 'flex-start' },
  reviewBtnText: { fontSize: 13 },
});
