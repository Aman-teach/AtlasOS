import React, { useState, useRef } from 'react';
import {
  View, Text, FlatList, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, ArrowUp } from 'lucide-react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import { ChatBubble } from '@/components/atlas/ChatBubble';
import * as Haptics from 'expo-haptics';

const TAB_BAR_HEIGHT = 80;

export default function AtlasScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { chatMessages, sendChatMessage, clearChat } = useAtlas();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const listRef = useRef<FlatList>(null);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  const tabSafeBottom = Platform.OS === 'web' ? bottomPad : bottomPad + TAB_BAR_HEIGHT;

  const handleSend = async () => {
    const content = input.trim();
    if (!content || sending) return;
    setInput('');
    setSending(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      await sendChatMessage(content);
    } finally {
      setSending(false);
    }
  };

  const reversed = [...chatMessages].reverse();

  const isWeb = Platform.OS === 'web';
  
  // For Android, don't use KeyboardAvoidingView - it causes issues with input visibility
  // For iOS, use padding behavior to handle keyboard properly
  // For web, just use View with bottom padding
  if (isWeb) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingBottom: 60 + bottomPad }]}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
                Atlas
              </Text>
              <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
                Your personal intelligence
              </Text>
            </View>
          </View>
          <Pressable onPress={clearChat} hitSlop={12}>
            <Trash2 size={20} color={colors.mutedForeground} strokeWidth={2} />
          </Pressable>
        </View>

        {/* Messages */}
        {chatMessages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyAvatar, { backgroundColor: colors.primary + '18' }]}>
              <Text style={[styles.emptyAvatarText, { color: colors.primary }]}>A</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Atlas is here
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
              Ask about your goals, tasks, patterns, or anything on your mind. Atlas knows your context and thinks with you.
            </Text>
            <View style={styles.suggestionsWrap}>
              {SUGGESTIONS.map(s => (
                <Pressable
                  key={s}
                  onPress={() => setInput(s)}
                  style={[styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.suggestionText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={reversed}
            keyExtractor={m => m.id}
            renderItem={({ item }) => <ChatBubble message={item} userName={user?.name} />}
            inverted
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 8,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Sending indicator */}
        {sending && (
          <View style={styles.typing}>
            <View style={[styles.typingAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.typingAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View style={[styles.typingBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            </View>
          </View>
        )}

        {/* Input bar */}
        <View style={[styles.inputBar, {
          borderTopColor: colors.border,
          paddingBottom: tabSafeBottom + 8,
          backgroundColor: colors.background,
        }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Atlas anything..."
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="send"
            blurOnSubmit={false}
            style={[styles.textInput, {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.foreground,
              fontFamily: 'Inter_400Regular',
            }]}
            onSubmitEditing={handleSend}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={[styles.sendBtn, { backgroundColor: input.trim() && !sending ? colors.primary : colors.muted }]}
          >
            <ArrowUp size={18} color={input.trim() && !sending ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    );
  }

  if (Platform.OS === 'android') {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
                Atlas
              </Text>
              <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
                Your personal intelligence
              </Text>
            </View>
          </View>
          <Pressable onPress={clearChat} hitSlop={12}>
            <Trash2 size={20} color={colors.mutedForeground} strokeWidth={2} />
          </Pressable>
        </View>

        {/* Messages */}
        {chatMessages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyAvatar, { backgroundColor: colors.primary + '18' }]}>
              <Text style={[styles.emptyAvatarText, { color: colors.primary }]}>A</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Atlas is here
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
              Ask about your goals, tasks, patterns, or anything on your mind. Atlas knows your context and thinks with you.
            </Text>
            <View style={styles.suggestionsWrap}>
              {SUGGESTIONS.map(s => (
                <Pressable
                  key={s}
                  onPress={() => setInput(s)}
                  style={[styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.suggestionText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={reversed}
            keyExtractor={m => m.id}
            renderItem={({ item }) => <ChatBubble message={item} userName={user?.name} />}
            inverted
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 8,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Sending indicator */}
        {sending && (
          <View style={styles.typing}>
            <View style={[styles.typingAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.typingAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View style={[styles.typingBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            </View>
          </View>
        )}

        {/* Input bar - fixed at bottom for Android */}
        <View style={[styles.inputBar, {
          borderTopColor: colors.border,
          paddingBottom: tabSafeBottom + 8,
          backgroundColor: colors.background,
        }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Atlas anything..."
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="send"
            blurOnSubmit={false}
            style={[styles.textInput, {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.foreground,
              fontFamily: 'Inter_400Regular',
            }]}
            onSubmitEditing={handleSend}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={[styles.sendBtn, { backgroundColor: input.trim() && !sending ? colors.primary : colors.muted }]}
          >
            <ArrowUp size={18} color={input.trim() && !sending ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.5} />
          </Pressable>
        </View>
      </View>
    );
  }

  // iOS - use KeyboardAvoidingView
  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={TAB_BAR_HEIGHT + bottomPad}>
        {/* Header */}
        <View style={[styles.header, { paddingTop: topPad + 12, borderBottomColor: colors.border }]}>
          <View style={styles.headerLeft}>
            <View style={[styles.atlasAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.atlasAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View>
              <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
                Atlas
              </Text>
              <Text style={[styles.headerSub, { color: colors.mutedForeground }]}>
                Your personal intelligence
              </Text>
            </View>
          </View>
          <Pressable onPress={clearChat} hitSlop={12}>
            <Trash2 size={20} color={colors.mutedForeground} strokeWidth={2} />
          </Pressable>
        </View>

        {/* Messages */}
        {chatMessages.length === 0 ? (
          <View style={styles.emptyWrap}>
            <View style={[styles.emptyAvatar, { backgroundColor: colors.primary + '18' }]}>
              <Text style={[styles.emptyAvatarText, { color: colors.primary }]}>A</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: 'Inter_600SemiBold' }]}>
              Atlas is here
            </Text>
            <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: 'Inter_400Regular' }]}>
              Ask about your goals, tasks, patterns, or anything on your mind. Atlas knows your context and thinks with you.
            </Text>
            <View style={styles.suggestionsWrap}>
              {SUGGESTIONS.map(s => (
                <Pressable
                  key={s}
                  onPress={() => setInput(s)}
                  style={[styles.suggestion, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.suggestionText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          <FlatList
            ref={listRef}
            data={reversed}
            keyExtractor={m => m.id}
            renderItem={({ item }) => <ChatBubble message={item} userName={user?.name} />}
            inverted
            contentContainerStyle={{
              paddingHorizontal: 16,
              paddingTop: 16,
              paddingBottom: 8,
            }}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
          />
        )}

        {/* Sending indicator */}
        {sending && (
          <View style={styles.typing}>
            <View style={[styles.typingAvatar, { backgroundColor: colors.primary }]}>
              <Text style={[styles.typingAvatarText, { color: colors.primaryForeground }]}>A</Text>
            </View>
            <View style={[styles.typingBubble, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <ActivityIndicator size="small" color={colors.mutedForeground} />
            </View>
          </View>
        )}

        {/* Input bar */}
        <View style={[styles.inputBar, {
          borderTopColor: colors.border,
          paddingBottom: tabSafeBottom + 8,
          backgroundColor: Platform.OS === 'ios' ? colors.background + 'EE' : colors.background,
        }]}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask Atlas anything..."
            placeholderTextColor={colors.mutedForeground}
            returnKeyType="send"
            blurOnSubmit={false}
            style={[styles.textInput, {
              backgroundColor: colors.card,
              borderColor: colors.border,
              color: colors.foreground,
              fontFamily: 'Inter_400Regular',
            }]}
            onSubmitEditing={handleSend}
          />
          <Pressable
            onPress={handleSend}
            disabled={!input.trim() || sending}
            style={[styles.sendBtn, { backgroundColor: input.trim() && !sending ? colors.primary : colors.muted }]}
          >
            <ArrowUp size={18} color={input.trim() && !sending ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.5} />
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </View>
  );
}

const SUGGESTIONS = [
  'What should I focus on today?',
  'What patterns do you notice in my work?',
  'Help me think through a decision',
  'What am I neglecting?',
];

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  atlasAvatar: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  atlasAvatarText: { fontSize: 16, fontFamily: 'Inter_700Bold' },
  headerTitle: { fontSize: 17 },
  headerSub: { fontSize: 12, fontFamily: 'Inter_400Regular' },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32, gap: 14 },
  emptyAvatar: { width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  emptyAvatarText: { fontSize: 28, fontFamily: 'Inter_700Bold' },
  emptyTitle: { fontSize: 20 },
  emptyText: { fontSize: 15, textAlign: 'center', lineHeight: 22 },
  suggestionsWrap: { width: '100%', gap: 8, marginTop: 8 },
  suggestion: { borderRadius: 10, borderWidth: 1, padding: 12 },
  suggestionText: { fontSize: 14 },
  typing: { flexDirection: 'row', alignItems: 'flex-end', gap: 8, paddingHorizontal: 16, paddingBottom: 8 },
  typingAvatar: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  typingAvatarText: { fontSize: 12, fontFamily: 'Inter_700Bold' },
  typingBubble: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, borderTopLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  textInput: {
    flex: 1,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 15,
    maxHeight: 100,
  },
  sendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});

