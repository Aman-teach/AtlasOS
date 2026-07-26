import React, { useState, useEffect, useRef } from 'react';
import { 
  View, Text, StyleSheet, Pressable, TextInput, 
  Platform, ActivityIndicator, KeyboardAvoidingView, ScrollView, Animated, useWindowDimensions
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { router } from 'expo-router';
import * as Haptics from 'expo-haptics';
import { Audio } from 'expo-av';
import { useAtlas } from '@/context/AtlasContext';
import { API_URL } from '@/constants/Api';
import type { ExtractedMemory, ExtractedTask, IntelligenceArtifact } from '@/types/atlas';
import * as storage from '@/services/storage';

import { MarkdownRenderer } from '@/components/MarkdownRenderer';
import { BlurView } from 'expo-blur';

type Tab = 'overview' | 'notes' | 'insights' | 'timeline';

type TimelineEvent = {
  id: string;
  time: string;
  text: string;
  status: 'processing' | 'done';
};

export default function SessionScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { addCapture, understandCapture, projects, goals } = useAtlas();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 900;

  // State
  const [activeTab, setActiveTab] = useState<Tab>('notes');
  const [isRecording, setIsRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [notes, setNotes] = useState('');
  
  // Post-processing state
  const [isFinishing, setIsFinishing] = useState(false);
  const [sessionOverview, setSessionOverview] = useState('');
  const [sessionInsights, setSessionInsights] = useState('');
  const [isSessionComplete, setIsSessionComplete] = useState(false);
  
  // Chat Modal State
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [chatInput, setChatInput] = useState('');
  const [chatLogs, setChatLogs] = useState<{role: 'user' | 'assistant', content: string}[]>([]);
  
  // Audio Recording & Chunking
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const chunkTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  
  // Timeline State
  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  // We use a ref to always have the latest timeline events inside the setInterval closure
  const timelineEventsRef = useRef<TimelineEvent[]>([]);

  // Animation for Chat Modal
  const chatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    startRecording();
    return () => {
      stopRecording(false);
    };
  }, []);

  const toggleChat = () => {
    const toValue = isChatOpen ? 0 : 1;
    setIsChatOpen(!isChatOpen);
    Animated.spring(chatAnim, {
      toValue,
      useNativeDriver: true,
      friction: 8,
    }).start();
  };

  const sendSessionChat = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');
    const newLogs = [...chatLogs, { role: 'user' as const, content: msg }];
    setChatLogs(newLogs);
    
    try {
      const res = await fetch(`${API_URL}/api/ai/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: newLogs, stream: false }),
      });
      if (res.ok) {
        const data = await res.json();
        const reply = data.choices[0].message.content;
        setChatLogs([...newLogs, { role: 'assistant', content: reply }]);
      }
    } catch (e) {
      console.error(e);
    }
  };

  const startRecording = async () => {
    try {
      const permission = await Audio.requestPermissionsAsync();
      if (permission.status !== 'granted') {
        alert('Microphone permission is required to capture audio.');
        return;
      }
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording: newRecording } = await Audio.Recording.createAsync(
        Audio.RecordingOptionsPresets.HIGH_QUALITY
      );
      
      setRecording(newRecording);
      setIsRecording(true);
      
      if (!timerRef.current) {
        timerRef.current = setInterval(() => {
          setSeconds(s => s + 1);
        }, 1000);
      }

      // Start the 60-second chunking timer
      startChunkTimer(newRecording);
      
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const startChunkTimer = (currentRec: Audio.Recording) => {
    if (chunkTimerRef.current) clearInterval(chunkTimerRef.current);
    
    chunkTimerRef.current = setInterval(async () => {
      await processChunk(currentRec, false);
    }, 60000); // Every 60 seconds
  };

  const processChunk = async (rec: Audio.Recording, isFinal: boolean) => {
    try {
      // 1. Stop current recording
      await rec.stopAndUnloadAsync();
      const uri = rec.getURI();
      
      // 2. Start a new recording immediately if not final
      let nextRec: Audio.Recording | null = null;
      if (!isFinal) {
        const { recording: newRec } = await Audio.Recording.createAsync(
          Audio.RecordingOptionsPresets.HIGH_QUALITY
        );
        setRecording(newRec);
        nextRec = newRec;
        startChunkTimer(newRec); // reset chunk timer
      } else {
        setRecording(null);
      }

      // 3. Process the audio we just stopped
      if (uri) {
        const eventId = Date.now().toString();
        
        // Calculate the event time based on the number of existing chunks (each is 60s)
        const chunkIndex = timelineEventsRef.current.length;
        const chunkTimeInSeconds = chunkIndex * 60;
        const eventTime = formatTime(chunkTimeInSeconds);
        
        // Add processing event
        const newEvent: TimelineEvent = { id: eventId, time: eventTime, text: '', status: 'processing' };
        timelineEventsRef.current = [...timelineEventsRef.current, newEvent];
        setTimelineEvents(timelineEventsRef.current);

        const transcript = await uploadForTranscription(uri);
        
        // Update the event with transcript
        timelineEventsRef.current = timelineEventsRef.current.map(ev => 
          ev.id === eventId 
            ? { ...ev, text: transcript, status: 'done' }
            : ev
        );
        setTimelineEvents([...timelineEventsRef.current]);

        // Upload to Appwrite Storage Bucket asynchronously
        try {
          const { storage, VOICE_NOTES_BUCKET_ID } = require('@/services/appwrite');
          const { ID } = require('react-native-appwrite');
          const file = {
            name: `chunk-${Date.now()}.m4a`,
            type: 'audio/m4a',
            uri: uri,
          };
          await storage.createFile(VOICE_NOTES_BUCKET_ID, ID.unique(), file);
          console.log('Successfully backed up voice note chunk to Appwrite Cloud');
        } catch (storageErr) {
          console.error('Failed to upload voice note to cloud bucket', storageErr);
        }
        setTimelineEvents([...timelineEventsRef.current]);
      }
    } catch (err) {
      console.error("Error processing chunk", err);
    }
  };

  const stopRecording = async (shouldProcess: boolean = true) => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (chunkTimerRef.current) clearInterval(chunkTimerRef.current);
    
    setIsRecording(false);
    
    if (recording && shouldProcess) {
      setIsFinishing(true);
      setActiveTab('overview'); // Immediately switch to overview
      
      // Process final chunk
      await processChunk(recording, true);
      
      // Generate AI Summaries
      await generateSessionSummaries();
      
      setIsFinishing(false);
      setIsSessionComplete(true);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    }
  };

  const generateSessionSummaries = async () => {
    const fullTranscript = timelineEventsRef.current.map(e => e.text).join(" ").trim();
    const combinedText = `Transcript:\n${fullTranscript}\n\nManual Notes:\n${notes}`.trim();
    
    try {
      const sysPrompt = `You are Atlas. The user has just finished a live capture session. Provided is their raw transcript and manual notes.
Please output a beautiful, forum-style detailed summary of their thoughts and ideas.
CRITICAL RULES:
1. Use simple, conversational language (10th-grade reading level). Make it extremely easy to grasp.
2. Do NOT bold regular text. ONLY use bold for Titles, Subtitles, or Section Headers (e.g., # Heading 1, ## Heading 2).
3. Use horizontal dividers (---) to separate sections.

Structure your output exactly like this:

# [Generate a Catchy Title Here]

---

## Executive Summary
[Write a simple, easy-to-understand summary paragraph]

---

## Key Discussion Points
- [Point 1]: [Detail]
- [Point 2]: [Detail]

---

## Conclusion
[Wrap up simply]
`;
      const res = await fetch(`${API_URL}/api/ai/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: combinedText }
          ],
          stream: false 
        }),
      });
      let finalOverview = '';
      if (res.ok) {
        const data = await res.json();
        finalOverview = data.choices[0].message.content;
        setSessionOverview(finalOverview);
      }

      const insightPrompt = `Extract key artifacts from this capture session. 
Also, if this session heavily relates to any of the user's active projects or goals, suggest "connectors" using their exact IDs.

User's Active Projects:
${projects.map(p => `- ${p.id}: ${p.title}`).join('\n')}

User's Active Goals:
${goals.map(g => `- ${g.id}: ${g.title}`).join('\n')}

Output STRICTLY as JSON with this schema:
{ 
  "artifacts": [
    { 
      "artifactType": "idea" | "decision" | "lesson" | "insight" | "blocker" | "commitment",
      "content": string,
      "importance": number
    }
  ],
  "connectors": [
    {
      "toType": "project" | "goal",
      "toId": "string exact ID",
      "relationshipType": "relates_to" | "supports",
      "reason": "short explanation"
    }
  ]
}
If no artifacts or connectors, output empty arrays.`;

      const resInsights = await fetch(`${API_URL}/api/ai/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: [
            { role: 'system', content: insightPrompt },
            { role: 'user', content: combinedText }
          ],
          response_format: { type: "json_object" },
          stream: false 
        }),
      });
      
      let newArtifacts: Partial<IntelligenceArtifact>[] = [];
      let newConnectors: any[] = [];
      let extractedMemories: ExtractedMemory[] = [];
      if (resInsights.ok) {
        try {
           const dataInsights = await resInsights.json();
           const parsed = JSON.parse(dataInsights.choices[0].message.content);
           if (parsed.artifacts && Array.isArray(parsed.artifacts)) {
             setSessionInsights(parsed.artifacts.map((a: any) => `- **${a.artifactType.toUpperCase()}**: ${a.content}`).join('\n\n'));
             newArtifacts = parsed.artifacts.map((a: any) => ({
                sourceType: 'transcript',
                artifactType: a.artifactType,
                content: a.content,
                importance: a.importance || 50,
                urgency: 50,
                readiness: 50,
                confidence: 80
             }));
           }
           if (parsed.connectors && Array.isArray(parsed.connectors)) {
              newConnectors = parsed.connectors;
           }
        } catch(e) { console.error(e); }
      }

      const tasksPrompt = `Extract actionable tasks from this session. For each task, pick the BEST formula and write a concise title under 15 words. No dates or times.

FORMULAS (pick best fit per task):
1. Core Execution: [Action Verb] + [Object] + [Preposition] + [Metric] (e.g. "Draft report to 500 words")
2. Condition-Action: When [Cue], [Action] [Object] [Metric] (e.g. "When feeling stuck, write 50 words of free text")
3. Definition of Done: [Action] [Object]: [2-3 verification criteria] (e.g. "Review code: passed tests, no lint errors, documented")
4. Input-Output: Transform [Input State] into [Output State] using [Method] (e.g. "Transform raw notes into 3 bullet points using summary method")

Output STRICTLY as JSON: { "tasks": [{ "title": string, "priority": "high" | "medium" | "low", "estimateMin": number, "notes": string }] }. If no tasks, output { "tasks": [] }.`;
      const resTasks = await fetch(`${API_URL}/api/ai/chat/completions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          messages: [
            { role: 'system', content: tasksPrompt },
            { role: 'user', content: combinedText }
          ],
          response_format: { type: "json_object" },
          stream: false 
        }),
      });
      
      let extractedTasks: ExtractedTask[] = [];
      if (resTasks.ok) {
        try {
           const dataTasks = await resTasks.json();
           const parsed = JSON.parse(dataTasks.choices[0].message.content);
           if (parsed.tasks && Array.isArray(parsed.tasks)) {
             extractedTasks = parsed.tasks;
           }
        } catch (e) {
           console.error("Failed to parse tasks JSON", e);
        }
      }

      // Save to Atlas database via Context directly using our custom generated summaries
      const newCapture = await addCapture({ 
        type: 'voice', 
        rawText: combinedText, 
        summary: finalOverview,
        extractedMemories,
        extractedTasks,
        status: 'done' // Set to done since we processed it manually here
      });

      // Save intelligence artifacts
      for (const artifact of newArtifacts) {
         await storage.addIntelligenceArtifact({
            ...artifact,
            sourceId: newCapture.id
         } as Omit<IntelligenceArtifact, 'id' | 'createdAt' | 'updatedAt'>);
      }
      
      // Save GraphEdge Connectors
      for (const conn of newConnectors) {
         await storage.addGraphEdge({
            fromType: 'capture',
            fromId: newCapture.id,
            toType: conn.toType,
            toId: conn.toId,
            relationshipType: conn.relationshipType,
            confidence: 90,
            status: 'active',
            reason: conn.reason,
            createdBy: 'ai'
         });
      }

    } catch (e) {
      console.error(e);
      setSessionOverview("Failed to generate summary.");
    }
  };

  const uploadForTranscription = async (uri: string) => {
    try {
      const formData = new FormData();
      const filename = uri.split('/').pop() || 'recording.m4a';
      
      if (Platform.OS === 'web') {
        const response = await fetch(uri);
        const blob = await response.blob();
        formData.append('audio', blob, filename);
      } else {
        // @ts-ignore
        formData.append('audio', {
          uri: Platform.OS === 'android' ? uri : uri.replace('file://', ''),
          name: filename,
          type: 'audio/m4a',
        });
      }

      const res = await fetch(`${API_URL}/api/transcribe`, {
        method: 'POST',
        body: formData,
        headers: { 'Accept': 'application/json' }
      });
      
      if (!res.ok) return '';
      const data = await res.json();
      return data.transcript || '';
    } catch (err) {
      return '';
    }
  };

  const formatTime = (totalSeconds: number) => {
    const m = Math.floor(totalSeconds / 60).toString().padStart(2, '0');
    const s = (totalSeconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const content = (
    <KeyboardAvoidingView 
      style={[styles.root, { backgroundColor: colors.background }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {/* Session Header */}
      <View style={[styles.header, { paddingTop: insets.top + 12, borderBottomColor: colors.border }]}>
        <View style={styles.headerTop}>
          <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={12}>
            <Ionicons name="arrow-back" size={24} color={colors.foreground} />
          </Pressable>
          
          <View style={styles.recordingIndicator}>
            {isRecording && <View style={styles.redDot} />}
            <Text style={[styles.timerText, { color: isRecording ? '#ef4444' : colors.mutedForeground }]}>
              {formatTime(seconds)}
            </Text>
          </View>
          
          <View style={{ width: 24 }} />
        </View>
        <Text style={[styles.sessionTitle, { color: colors.foreground }]}>
          {isSessionComplete ? "Session Complete" : "Capture Session"}
        </Text>
        
        <View style={styles.tabs}>
          {(['overview', 'notes', 'insights', 'timeline'] as Tab[]).map(tab => (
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
            {isFinishing ? (
              <View style={styles.processingWrap}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ color: colors.foreground, marginTop: 16 }}>Compiling Session Overview...</Text>
              </View>
            ) : sessionOverview ? (
              <MarkdownRenderer content={sessionOverview} />
            ) : (
              <View style={styles.placeholderView}>
                <Text style={[styles.placeholderText, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  Overview will be generated when you finish the session.
                </Text>
              </View>
            )}
          </ScrollView>
        )}

        {activeTab === 'notes' && (
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Write your notes here..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            autoFocus={!isSessionComplete}
            editable={!isSessionComplete}
            // @ts-ignore
            style={[styles.textArea, { color: colors.foreground, ...(Platform.OS === 'web' ? { outlineStyle: 'none' } : {}) }]}
          />
        )}
        
        {activeTab === 'insights' && (
          <ScrollView contentContainerStyle={styles.scrollContent}>
            {isFinishing ? (
              <View style={styles.processingWrap}>
                <ActivityIndicator size="large" color={colors.primary} />
                <Text style={{ color: colors.foreground, marginTop: 16 }}>Extracting Insights...</Text>
              </View>
            ) : sessionInsights ? (
              <MarkdownRenderer content={sessionInsights} />
            ) : (
              <View style={styles.placeholderView}>
                <Text style={[styles.placeholderText, { color: colors.mutedForeground, textAlign: 'center' }]}>
                  AI Insights will be generated after the session.
                </Text>
              </View>
            )}
          </ScrollView>
        )}
        
        {activeTab === 'timeline' && (
          <ScrollView contentContainerStyle={styles.timelineList}>
            {timelineEvents.map((ev, i) => (
              <View key={ev.id} style={styles.timelineItem}>
                <View style={styles.timelineLeft}>
                  <Text style={[styles.timelineTime, { color: colors.mutedForeground }]}>{ev.time}</Text>
                  <View style={[styles.timelineLine, { backgroundColor: colors.border }]} />
                </View>
                <View style={[styles.timelineRight, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  {ev.status === 'processing' ? (
                    <Text style={{ color: colors.mutedForeground, fontStyle: 'italic' }}>Processing chunk...</Text>
                  ) : (
                    <Text style={{ color: colors.foreground }}>{ev.text || '(No speech detected)'}</Text>
                  )}
                </View>
              </View>
            ))}
            {timelineEvents.length === 0 && (
              <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 40 }}>
                Transcripts will appear here every 60 seconds...
              </Text>
            )}
          </ScrollView>
        )}
      </View>

      {/* Persistent Bottom Bar */}
      {!isSessionComplete && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <Pressable style={styles.actionBtn} onPress={toggleChat}>
            <Ionicons name="chatbubbles-outline" size={24} color={isChatOpen ? colors.primary : colors.foreground} />
            <Text style={[styles.actionText, { color: isChatOpen ? colors.primary : colors.foreground }]}>AI Chat</Text>
          </Pressable>
          
          <Pressable style={styles.actionBtn} onPress={() => {
            if (isRecording) {
              if (chunkTimerRef.current) clearInterval(chunkTimerRef.current);
              recording?.pauseAsync();
              setIsRecording(false);
              // Transcribe current chunk so we don't lose it while paused
              processChunk(recording as Audio.Recording, false);
            } else {
              // start new recording
              Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY).then(({ recording: r }) => {
                setRecording(r);
                startChunkTimer(r);
                setIsRecording(true);
              });
            }
          }}>
            <Ionicons name={isRecording ? "pause" : "play"} size={24} color={colors.foreground} />
            <Text style={[styles.actionText, { color: colors.foreground }]}>
              {isRecording ? 'Pause' : 'Resume'}
            </Text>
          </Pressable>

          <Pressable 
            style={[styles.actionBtn, styles.stopBtn, { backgroundColor: colors.primary }]}
            onPress={() => stopRecording(true)}
            disabled={isFinishing}
          >
            {isFinishing ? (
              <ActivityIndicator color={colors.primaryForeground} size="small" />
            ) : (
              <>
                <Ionicons name="square" size={16} color={colors.primaryForeground} />
                <Text style={[styles.actionText, { color: colors.primaryForeground }]}>Finish</Text>
              </>
            )}
          </Pressable>
        </View>
      )}

      {isSessionComplete && (
        <View style={[styles.bottomBar, { paddingBottom: Math.max(insets.bottom, 16), backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <Pressable 
            style={[styles.stopBtn, { backgroundColor: colors.primary, width: '90%', justifyContent: 'center' }]}
            onPress={() => router.back()}
          >
            <Text style={[styles.actionText, { color: colors.primaryForeground, fontSize: 16 }]}>Done</Text>
          </Pressable>
        </View>
      )}

      {/* Chat Slide-up Modal */}
      <Animated.View style={[
        styles.chatModal, 
        { 
          backgroundColor: colors.card, 
          borderTopColor: colors.border,
          transform: [{
            translateY: chatAnim.interpolate({
              inputRange: [0, 1],
              outputRange: [600, 0]
            })
          }]
        }
      ]}>
        <View style={[styles.chatHeader, { borderBottomColor: colors.border }]}>
          <Text style={[styles.chatTitle, { color: colors.foreground }]}>Ask AI</Text>
          <Pressable onPress={toggleChat} hitSlop={12}>
            <Ionicons name="close" size={24} color={colors.foreground} />
          </Pressable>
        </View>
        <ScrollView style={styles.chatScroll} contentContainerStyle={{ padding: 16, gap: 12 }}>
          {chatLogs.length === 0 && (
            <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 20 }}>
              Ask questions while you work!
            </Text>
          )}
          {chatLogs.map((log, i) => (
            <View key={i} style={[
              styles.chatBubble, 
              log.role === 'user' ? { backgroundColor: colors.primary, alignSelf: 'flex-end' } 
                                  : { backgroundColor: colors.border, alignSelf: 'flex-start' }
            ]}>
              <Text style={{ color: log.role === 'user' ? colors.primaryForeground : colors.foreground }}>
                {log.content}
              </Text>
            </View>
          ))}
        </ScrollView>
        <View style={[styles.chatInputWrap, { borderTopColor: colors.border, paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TextInput
            value={chatInput}
            onChangeText={setChatInput}
            placeholder="Ask about your session..."
            placeholderTextColor={colors.mutedForeground}
            style={[styles.chatInputBox, { color: colors.foreground, backgroundColor: colors.background }]}
            onSubmitEditing={sendSessionChat}
            returnKeyType="send"
          />
        </View>
      </Animated.View>

    </KeyboardAvoidingView>
  );

  if (Platform.OS === 'web' && isWide) {
    return (
      <BlurView intensity={20} tint="dark" style={styles.modalBackdrop}>
        <View style={styles.modalCenterContainer}>
          <View style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]}>
             {content}
          </View>
        </View>
      </BlurView>
    );
  }

  return content;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    paddingHorizontal: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  backBtn: { padding: 4 },
  recordingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  redDot: {
    width: 8, height: 8, borderRadius: 4, backgroundColor: '#ef4444',
  },
  timerText: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 14,
    fontVariant: ['tabular-nums'],
  },
  sessionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    marginBottom: 16,
  },
  tabs: {
    flexDirection: 'row',
    gap: 20,
  },
  tab: {
    paddingBottom: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  tabText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 15,
  },
  content: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
  },
  processingWrap: {
    flex: 1,
    marginTop: 60,
    alignItems: 'center',
    justifyContent: 'center'
  },
  textArea: {
    flex: 1,
    padding: 20,
    fontSize: 18,
    fontFamily: 'Inter_400Regular',
    textAlignVertical: 'top',
  },
  placeholderView: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  placeholderText: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  timelineList: {
    padding: 16,
    gap: 16,
  },
  timelineItem: {
    flexDirection: 'row',
    gap: 12,
  },
  timelineLeft: {
    alignItems: 'center',
    width: 50,
  },
  timelineTime: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 12,
    marginBottom: 8,
  },
  timelineLine: {
    flex: 1,
    width: 2,
    borderRadius: 1,
  },
  timelineRight: {
    flex: 1,
    padding: 12,
    borderRadius: 12,
    borderWidth: StyleSheet.hairlineWidth,
  },
  bottomBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingTop: 16,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  actionBtn: {
    alignItems: 'center',
    gap: 4,
  },
  actionText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 12,
  },
  stopBtn: {
    flexDirection: 'row',
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 100,
  },
  chatModal: {
    position: 'absolute',
    bottom: 80,
    left: 0,
    right: 0,
    height: 400,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 10,
    zIndex: 100,
  },
  chatHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  chatTitle: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 16,
  },
  chatScroll: {
    flex: 1,
  },
  chatBubble: {
    padding: 12,
    borderRadius: 12,
    maxWidth: '85%',
  },
  chatInputWrap: {
    padding: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  chatInputBox: {
    padding: 12,
    borderRadius: 20,
    fontFamily: 'Inter_400Regular',
    fontSize: 15,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.3)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalCenterContainer: {
    width: '100%',
    maxWidth: 900,
    height: '90%',
  },
  modalContent: {
    borderRadius: 24,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.15,
    shadowRadius: 40,
    elevation: 10,
    overflow: 'hidden',
    flex: 1,
  }
});

