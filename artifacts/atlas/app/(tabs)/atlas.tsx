import React, { useState, useRef, useEffect } from 'react';
import {
  View, Text, FlatList, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator, ScrollView, Animated, Keyboard, Image
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Trash2, ArrowUp, Mic, X } from 'lucide-react-native';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { Audio } from 'expo-av';
import { useAtlas } from '@/context/AtlasContext';
import { ChatBubble } from '@/components/atlas/ChatBubble';
import * as Haptics from 'expo-haptics';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

const TAB_BAR_HEIGHT = 80;

function OnlineDot() {
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.8)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, { toValue: 1.8, duration: 2000, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0, duration: 2000, useNativeDriver: true })
        ]),
        Animated.parallel([
          Animated.timing(scale, { toValue: 1, duration: 0, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.8, duration: 0, useNativeDriver: true })
        ])
      ])
    ).start();
  }, [scale, opacity]);

  return (
    <View style={{ width: 8, height: 8, justifyContent: 'center', alignItems: 'center' }}>
      <Animated.View style={{ position: 'absolute', width: 8, height: 8, borderRadius: 4, backgroundColor: '#10B981', transform: [{ scale }], opacity }} />
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: '#10B981' }} />
    </View>
  );
}

function PulsingOrb() {
  const colors = useColors();
  const scale = useRef(new Animated.Value(1)).current;
  const opacity = useRef(new Animated.Value(0.7)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.parallel([
          Animated.timing(scale, { toValue: 1.15, duration: 2500, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 1, duration: 2500, useNativeDriver: true })
        ]),
        Animated.parallel([
          Animated.timing(scale, { toValue: 1, duration: 2500, useNativeDriver: true }),
          Animated.timing(opacity, { toValue: 0.7, duration: 2500, useNativeDriver: true })
        ])
      ])
    ).start();
  }, [scale, opacity]);

  return (
    <View style={{ alignItems: 'center', justifyContent: 'center', marginVertical: 32 }}>
      <Animated.View style={[styles.orbContainer, { transform: [{ scale }], opacity, shadowColor: '#638A57' }]}>
        <Image
          source={require('@/assets/images/icon.png')}
          style={[styles.orb, { borderRadius: 20 }]}
          resizeMode="cover"
        />
      </Animated.View>
    </View>
  );
}

function ThinkingIndicator() {
  const colors = useColors();
  const anims = [useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current, useRef(new Animated.Value(0)).current];

  useEffect(() => {
    const createAnim = (anim: Animated.Value, delay: number) => {
      return Animated.sequence([
        Animated.delay(delay),
        Animated.loop(
          Animated.sequence([
            Animated.timing(anim, { toValue: -6, duration: 300, useNativeDriver: true }),
            Animated.timing(anim, { toValue: 0, duration: 300, useNativeDriver: true }),
            Animated.delay(600)
          ])
        )
      ]);
    };
    Animated.parallel(anims.map((a, i) => createAnim(a, i * 150))).start();
  }, [anims]);

  return (
    <View style={styles.thinkingDots}>
      {anims.map((anim, i) => (
        <Animated.View key={i} style={[styles.dot, { backgroundColor: colors.mutedForeground, transform: [{ translateY: anim }] }]} />
      ))}
    </View>
  );
}

export default function AtlasScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { user } = useAuth();
  const { chatMessages, sendChatMessage, clearChat } = useAtlas();
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  
  // Voice State
  const [isRecording, setIsRecording] = useState(false);
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [transcribing, setTranscribing] = useState(false);
  const [duration, setDuration] = useState(0);
  const [permissionResponse, requestPermission] = Audio.usePermissions();
  // Wave animation
  const waveAnim = useRef(new Animated.Value(0)).current;

  const listRef = useRef<FlatList>(null);

  const topPad = Platform.OS === 'web' ? 24 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  useEffect(() => {
    if (Platform.OS === 'web') return;
    const showSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener(Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide', () => setKeyboardVisible(false));
    return () => { showSub.remove(); hideSub.remove(); };
  }, []);

  const tabSafeBottom = (Platform.OS === 'web' || !keyboardVisible) ? (bottomPad + TAB_BAR_HEIGHT) : (Platform.OS === 'ios' ? 0 : 0);

  const handleSend = async (textToSend?: string) => {
    const content = (textToSend || input).trim();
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

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (isRecording) {
      timer = setInterval(() => setDuration(prev => prev + 1), 1000);
      Animated.loop(
        Animated.sequence([
          Animated.timing(waveAnim, { toValue: 1, duration: 400, useNativeDriver: true }),
          Animated.timing(waveAnim, { toValue: 0, duration: 400, useNativeDriver: true })
        ])
      ).start();
    } else {
      setDuration(0);
      waveAnim.setValue(0);
      Animated.timing(waveAnim, { toValue: 0, duration: 100, useNativeDriver: true }).stop();
    }
    return () => clearInterval(timer);
  }, [isRecording]);

  const startVoiceRecording = async () => {
    try {
      if (permissionResponse?.status !== 'granted') {
        const resp = await requestPermission();
        if (resp.status !== 'granted') return;
      }
      await Audio.setAudioModeAsync({ allowsRecordingIOS: true, playsInSilentModeIOS: true });
      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      setIsRecording(true);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const cancelRecording = async () => {
    if (!recording) return;
    try {
      setIsRecording(false);
      setRecording(null);
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
    } catch (error) {
      console.error('Failed to cancel recording', error);
    }
  };

  const stopAndSendVoice = async () => {
    if (!recording) return;
    try {
      setIsRecording(false);
      setTranscribing(true);
      setRecording(null);
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({ allowsRecordingIOS: false });
      
      const uri = recording.getURI();
      if (!uri) throw new Error("No URI");

      const apiKey = process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY;
      if (!apiKey) {
        alert("Deepgram API Key missing in .env");
        setTranscribing(false);
        return;
      }

      const response = await fetch(uri);
      const blob = await response.blob();

      const dgResponse = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true', {
        method: 'POST',
        headers: { 'Authorization': `Token ${apiKey}`, 'Content-Type': 'audio/m4a' },
        body: blob
      });

      const data = await dgResponse.json();
      if (data.results?.channels[0]?.alternatives[0]?.transcript) {
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
        await handleSend(data.results.channels[0].alternatives[0].transcript);
      } else {
        alert("Transcription was empty.");
      }
    } catch (e) {
      console.error("Transcription error:", e);
      alert("Error transcribing audio.");
    } finally {
      setTranscribing(false);
    }
  };

  const handleMic = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    // Deepgram voice integration placeholder
    alert('Voice input coming soon!');
  };

  const reversed = [...chatMessages].reverse();
  const isWeb = Platform.OS === 'web';
  const isAndroid = Platform.OS === 'android';

  const renderContent = () => (
    <>
      {/* Premium Header */}
      <View style={[styles.header, { paddingTop: topPad + 12, backgroundColor: colors.background, borderBottomWidth: 1, borderBottomColor: colors.border }]}>
        <View style={styles.headerCenter}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, justifyContent: 'center' }}>
            <OnlineDot />
            <Text style={[styles.headerTitle, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>
              Atlas
            </Text>
          </View>
          <Text style={[styles.headerSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.medium }]}>
            Your Second Brain
          </Text>
        </View>
        <Pressable onPress={clearChat} hitSlop={12} style={[styles.iconBtn, { backgroundColor: colors.card, position: 'absolute', right: 24, bottom: 12 }]}>
          <Trash2 size={18} color={colors.mutedForeground} strokeWidth={2} />
        </Pressable>
      </View>

      {/* Main Content Area */}
      {chatMessages.length === 0 ? (
        <View style={styles.emptyWrap}>
          <PulsingOrb />
          <Text style={[styles.emptyTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold }]}>
            How can I help you today?
          </Text>
          <Text style={[styles.emptyText, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>
            Atlas connects your tasks, habits, and goals. Ask me to plan your day, analyze your patterns, or brainstorm ideas.
          </Text>
          <View style={{ width: '100%', marginTop: 24 }}>
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.suggestionsScroll}>
              {SUGGESTIONS.map((s, i) => (
                <Pressable
                  key={i}
                  onPress={() => setInput(s)}
                  style={[styles.suggestionCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                >
                  <Text style={[styles.suggestionText, { color: colors.foreground, fontFamily: Fonts.Body.medium }]}>
                    {s}
                  </Text>
                </Pressable>
              ))}
            </ScrollView>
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
            paddingTop: 24,
            paddingBottom: 24,
          }}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* Typing Indicator */}
      {sending && (
        <View style={styles.typing}>
          <View style={styles.typingAvatar}>
            <Image source={require('@/assets/images/icon.png')} style={{ width: '100%', height: '100%', borderRadius: 10 }} resizeMode="cover" />
          </View>
          <View style={styles.typingBubbleWrapper}>
             <LinearGradient colors={[colors.primary + '15', colors.primary + '05']} style={styles.typingGradient}>
                <ThinkingIndicator />
             </LinearGradient>
          </View>
        </View>
      )}

      {/* Floating Input Bar */}
      <View style={[styles.floatingInputWrapper, { paddingBottom: tabSafeBottom + 12 }]}>
        <View style={[styles.inputContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
          {isRecording ? (
            <Pressable onPress={cancelRecording} hitSlop={12} style={styles.micBtn}>
              <X size={22} color={colors.destructive} strokeWidth={2} />
            </Pressable>
          ) : (
            <Pressable onPress={startVoiceRecording} hitSlop={12} style={styles.micBtn} disabled={transcribing}>
              <Mic size={22} color={colors.mutedForeground} strokeWidth={2} />
            </Pressable>
          )}

          {isRecording ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 8, height: 36 }}>
              <Animated.View style={[styles.recordingDot, { backgroundColor: colors.destructive, opacity: waveAnim.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) }]} />
              <Text style={{ color: colors.destructive, fontFamily: Fonts.Body.semiBold, width: 44 }}>
                {Math.floor(duration / 60)}:{(duration % 60).toString().padStart(2, '0')}
              </Text>
              {/* Waveform Visualization */}
              <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-evenly', height: 20 }}>
                {[...Array(12)].map((_, i) => (
                  <Animated.View key={i} style={[
                    styles.waveBar, 
                    { backgroundColor: colors.primary, transform: [{ scaleY: waveAnim.interpolate({ inputRange: [0, 1], outputRange: [Math.random() * 0.5 + 0.5, Math.random() * 1.5 + 1] }) }] }
                  ]} />
                ))}
              </View>
            </View>
          ) : transcribing ? (
            <View style={{ flex: 1, flexDirection: 'row', alignItems: 'center', gap: 12, height: 36 }}>
              <ActivityIndicator color={colors.primary} size="small" />
              <Text style={{ color: colors.primary, fontFamily: Fonts.Body.medium }}>Transcribing...</Text>
            </View>
          ) : (
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Ask Atlas..."
              placeholderTextColor={colors.mutedForeground}
              returnKeyType="send"
              blurOnSubmit={false}
              multiline
              style={[styles.textInput, {
                color: colors.foreground,
                fontFamily: Fonts.Body.regular,
                outlineStyle: 'none'
              } as any]}
              onSubmitEditing={() => handleSend()}
            />
          )}

          {isRecording ? (
            <Pressable
              onPress={stopAndSendVoice}
              style={[styles.sendBtn, { backgroundColor: colors.primary }]}
            >
              <ArrowUp size={18} color={colors.primaryForeground} strokeWidth={3} />
            </Pressable>
          ) : (
            <Pressable
              onPress={() => handleSend()}
              disabled={!input.trim() || sending || transcribing}
              style={[styles.sendBtn, { backgroundColor: input.trim() && !sending && !transcribing ? colors.primary : colors.muted }]}
            >
              <ArrowUp size={18} color={input.trim() && !sending && !transcribing ? colors.primaryForeground : colors.mutedForeground} strokeWidth={3} />
            </Pressable>
          )}
        </View>
      </View>
    </>
  );

  if (isWeb || isAndroid) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background }]}>
        {renderContent()}
      </View>
    );
  }

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={TAB_BAR_HEIGHT + bottomPad}>
        {renderContent()}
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
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingBottom: 12,
    zIndex: 10,
  },
  headerCenter: { alignItems: 'center', justifyContent: 'center' },
  iconBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { fontSize: 20, letterSpacing: -0.5 },
  headerSub: { fontSize: 12, marginTop: 2, opacity: 0.7 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  orbContainer: {
    width: 100, height: 100, borderRadius: 50,
    shadowOffset: { width: 0, height: 12 },
    shadowOpacity: 0.4, shadowRadius: 24, elevation: 10,
  },
  orb: { width: '100%', height: '100%', borderRadius: 50 },
  emptyTitle: { fontSize: 24, textAlign: 'center', marginBottom: 12 },
  emptyText: { fontSize: 15, textAlign: 'center', lineHeight: 24, opacity: 0.8, paddingHorizontal: 16 },
  suggestionsScroll: { gap: 8, paddingBottom: 12 },
  suggestionCard: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
    minWidth: 120,
  },
  suggestionText: { fontSize: 13 },
  typing: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 16, alignItems: 'flex-end', gap: 10 },
  typingAvatar: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  typingAvatarText: { fontSize: 13 },
  typingBubbleWrapper: { borderRadius: 20, borderBottomLeftRadius: 4, overflow: 'hidden' },
  typingGradient: { paddingHorizontal: 16, paddingVertical: 14 },
  thinkingDots: { flexDirection: 'row', gap: 4, alignItems: 'center', height: 12 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  floatingInputWrapper: {
    paddingHorizontal: 16,
    paddingTop: 8,
    backgroundColor: 'transparent',
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 28,
    borderWidth: 1,
    paddingHorizontal: 16,
    paddingVertical: 8,
    gap: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.05,
    shadowRadius: 16,
    elevation: 4,
  },
  micBtn: { padding: 4 },
  textInput: {
    flex: 1,
    fontSize: 15,
    minHeight: 36,
    maxHeight: 100,
    lineHeight: 20,
    paddingTop: 8,
    paddingBottom: 8,
    textAlignVertical: 'center',
  },
  recordingDot: { width: 8, height: 8, borderRadius: 4 },
  waveBar: { width: 3, height: 8, borderRadius: 2 },
  sendBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
});
