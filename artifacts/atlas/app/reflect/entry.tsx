import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert, Platform } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as storage from '@/services/storage';
import * as Haptics from 'expo-haptics';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { VoiceRecorder } from '@/components/reflect/VoiceRecorder';
import { DraftLesson, DraftGoal, ReviewType } from '@/types/atlas';

export default function ReflectEntryScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const reviewType = (type as ReviewType) || 'daily';
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { generateGuidedQuestion, draftReflectionInsights, refresh, generateAtlasRecap, tasks } = useAtlas();

  const today = new Date().toISOString().slice(0, 10);
  const formattedDate = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const completedTasksToday = tasks.filter(t => t.status === 'done' && t.completedAt && t.completedAt.startsWith(today));
  
  const [title, setTitle] = useState('');
  const [journalText, setJournalText] = useState('');
  
  // Guided Journal Flow
  // We store the conversation pairs. An AI question followed by a user answer.
  const [chatHistory, setChatHistory] = useState<{ id: string; role: 'ai' | 'user', content: string }[]>([]);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  
  const [draftAnalysis, setDraftAnalysis] = useState('');
  const [draftLessons, setDraftLessons] = useState<DraftLesson[]>([]);
  const [draftGoals, setDraftGoals] = useState<DraftGoal[]>([]);

  const scrollViewRef = useRef<ScrollView>(null);
  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  // Scroll to bottom when new items are added
  useEffect(() => {
     setTimeout(() => {
        scrollViewRef.current?.scrollToEnd({ animated: true });
     }, 100);
  }, [chatHistory.length, suggestedQuestions.length]);

  const aggregateContext = () => {
    let context = `Date: ${formattedDate}\nReview Type: ${reviewType}\n`;
    if (title) context += `Title: ${title}\n`;

    if (completedTasksToday.length > 0) {
       context += `\nCompleted Tasks Today:\n`;
       completedTasksToday.forEach(t => {
          context += `- ${t.title}\n`;
       });
    }

    context += `\nInitial Journal Entry:\n${journalText}\n`;
    
    if (chatHistory.length > 0) {
      context += `\nGuided Dig Deeper Session:\n`;
      chatHistory.forEach(msg => {
        context += `${msg.role === 'ai' ? 'Atlas' : 'Me'}: ${msg.content}\n`;
      });
    }
    return context;
  };

  const handleDigDeeper = async () => {
    if (!journalText.trim()) {
      Alert.alert("Empty Entry", "Please write your initial thoughts first before digging deeper.");
      return;
    }
    
    // Check if the last block is an empty user answer
    if (chatHistory.length > 0) {
       const lastBlock = chatHistory[chatHistory.length - 1];
       if (lastBlock.role === 'user' && !lastBlock.content.trim()) {
          Alert.alert("Please answer", "Answer the current question before digging deeper.");
          return;
       }
    }

    setIsGeneratingQuestions(true);
    setSuggestedQuestions([]);
    try {
      const questions = await generateGuidedQuestion(aggregateContext());
      if (questions && questions.length > 0) {
         setSuggestedQuestions(questions);
         Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
         Alert.alert("Error", "Could not generate questions right now.");
      }
    } finally {
      setIsGeneratingQuestions(false);
    }
  };

  const handleSelectQuestion = (q: string) => {
      setSuggestedQuestions([]);
      setChatHistory(prev => [
         ...prev, 
         { id: Date.now().toString() + '-ai', role: 'ai', content: q },
         { id: Date.now().toString() + '-user', role: 'user', content: '' } // Empty block for their answer
      ]);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  };

  const updateChatAnswer = (id: string, text: string) => {
      setChatHistory(prev => prev.map(msg => msg.id === id ? { ...msg, content: text } : msg));
  };

  const handleProcessAndClose = async () => {
    if (!journalText.trim()) {
      Alert.alert('Empty journal', 'Please write something before processing.');
      return;
    }
    
    setIsProcessing(true);
    try {
      const { analysis, lessons, goals } = await draftReflectionInsights(aggregateContext(), today, reviewType);
      setDraftAnalysis(analysis || '');
      setDraftLessons(lessons || []);
      setDraftGoals(goals || []);
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to draft insights.');
    } finally {
      setIsProcessing(false);
    }
  };

  const commitReview = async (approvedLessons: DraftLesson[], approvedGoals: DraftGoal[]) => {
    setIsProcessing(true);
    try {
      const finalContext = aggregateContext();
      const finalTitle = title.trim() || `${formattedDate} Reflection`;
      const recap = await generateAtlasRecap(today, reviewType);

      const targetDate = new Date(today);
      const startDate = new Date(targetDate);
      if (reviewType === 'weekly') startDate.setDate(targetDate.getDate() - 7);
      else if (reviewType === 'monthly') startDate.setMonth(targetDate.getMonth() - 1);
      
      const startIso = startDate.toISOString().slice(0, 10);

      await storage.addReview({
        type: reviewType,
        date: today,
        periodStart: startIso,
        periodEnd: today,
        title: finalTitle,
        atlasRecap: recap,
        journalContent: finalContext,
        aiAnalysis: draftAnalysis,
        draftLessons: approvedLessons,
        draftGoals: approvedGoals,
        status: 'approved',
      });

      for (const lesson of approvedLessons) {
        await storage.addMemory({ type: 'lesson', content: lesson.content, mode: 'identity', importance: 80, tags: ['lesson', 'reflection'] });
      }

      for (const goal of approvedGoals) {
        await storage.addGoal({ title: goal.title, targetDate: '', status: 'active', progress: 0, milestones: [], lifeAreaId: goal.lifeAreaId ?? 'mind' });
      }

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      router.back();
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to save review');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={20}>
        
        {/* Header */}
        <View style={{ paddingHorizontal: 16, paddingBottom: 8, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} style={{ padding: 4, marginLeft: -4 }} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={{ fontSize: 14, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 1 }}>
            {reviewType} Journal • {formattedDate}
          </Text>
        </View>

        <ScrollView
          ref={scrollViewRef}
          contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 160, gap: 16, paddingTop: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {draftAnalysis ? (
            <View style={{ gap: 24 }}>
              <Text style={{ fontSize: 24, fontFamily: 'Inter_700Bold', color: colors.foreground }}>Atlas Insights</Text>
              
              <View style={[styles.draftCard, { borderColor: colors.primary, backgroundColor: colors.primary + '10' }]}>
                 <Text style={[styles.draftTitle, { color: colors.primary }]}>Pattern Synthesis</Text>
                 <Text style={{ color: colors.foreground, fontSize: 15, fontStyle: 'italic', lineHeight: 24 }}>"{draftAnalysis}"</Text>
              </View>

              {draftLessons.length > 0 && (
                <View style={[styles.draftCard, { borderColor: colors.craftColor + '40', backgroundColor: colors.craftColor + '10' }]}>
                  <Text style={[styles.draftTitle, { color: colors.craftColor }]}>Extracted Lessons</Text>
                  {draftLessons.map((l, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12 }}>
                      <Ionicons name="bulb" size={18} color={colors.craftColor} style={{ marginTop: 2 }} />
                      <Text style={{ color: colors.foreground, flex: 1, fontSize: 15, lineHeight: 22 }}>{l.content}</Text>
                    </View>
                  ))}
                </View>
              )}

              {draftGoals.length > 0 && (
                <View style={[styles.draftCard, { borderColor: colors.businessColor + '40', backgroundColor: colors.businessColor + '10' }]}>
                  <Text style={[styles.draftTitle, { color: colors.businessColor }]}>Proposed Goals</Text>
                  {draftGoals.map((g, idx) => (
                    <View key={idx} style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, marginTop: 12 }}>
                      <Ionicons name="flag" size={18} color={colors.businessColor} style={{ marginTop: 2 }} />
                      <Text style={{ color: colors.foreground, flex: 1, fontSize: 15, lineHeight: 22 }}>{g.title}</Text>
                    </View>
                  ))}
                </View>
              )}
            </View>
          ) : (
            <>
              {/* PAGE STYLE EDITOR */}
              <TextInput
                // @ts-ignore
                style={{ fontSize: 32, fontFamily: 'Inter_700Bold', color: colors.foreground, padding: 0, margin: 0, outlineStyle: 'none' }}
                placeholder="Title your entry"
                placeholderTextColor={colors.mutedForeground + '60'}
                value={title}
                onChangeText={setTitle}
                editable={!isProcessing}
              />

              <View style={{ height: 1, backgroundColor: colors.border, opacity: 0.5, marginTop: 4, marginBottom: 12 }} />

              {completedTasksToday.length > 0 && (
                <View style={{ marginBottom: 16 }}>
                  <Text style={{ fontSize: 12, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Completed Today</Text>
                  <View style={{ gap: 6 }}>
                    {completedTasksToday.map(t => (
                      <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                        <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: 'Inter_400Regular' }}>{t.title}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              )}

              <AutoExpandingTextInput
                // @ts-ignore
                style={{ fontSize: 16, fontFamily: 'Inter_400Regular', color: colors.foreground, lineHeight: 26, padding: 0, margin: 0, outlineStyle: 'none', ...(Platform.OS === 'web' ? { overflow: 'hidden' } : {}) }}
                placeholder="Start writing your thoughts here..."
                placeholderTextColor={colors.mutedForeground + '60'}
                minHeight={120}
                value={journalText}
                onChangeText={setJournalText}
                editable={!isProcessing && chatHistory.length === 0}
              />

              {/* Chat History Flow */}
              {chatHistory.map((msg, index) => {
                 if (msg.role === 'ai') {
                    return (
                       <View key={msg.id} style={{ marginTop: 24, borderLeftWidth: 3, borderLeftColor: colors.primary, paddingLeft: 16 }}>
                          <Text style={{ color: colors.primary, fontSize: 13, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Atlas Asks</Text>
                          <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_500Medium', lineHeight: 24, fontStyle: 'italic' }}>
                             "{msg.content}"
                          </Text>
                       </View>
                    );
                 } else {
                    return (
                       <View key={msg.id} style={{ marginTop: 16 }}>
                          <AutoExpandingTextInput
                            // @ts-ignore
                            style={{ fontSize: 16, fontFamily: 'Inter_400Regular', color: colors.foreground, lineHeight: 26, padding: 0, margin: 0, outlineStyle: 'none', ...(Platform.OS === 'web' ? { overflow: 'hidden' } : {}) }}
                            placeholder="Write your answer here..."
                            placeholderTextColor={colors.mutedForeground + '60'}
                            minHeight={40}
                            value={msg.content}
                            onChangeText={(text: string) => updateChatAnswer(msg.id, text)}
                            editable={!isProcessing && index === chatHistory.length - 1} // Only last answer is editable
                          />
                       </View>
                    );
                 }
              })}

              {/* Generating State */}
              {isGeneratingQuestions && (
                 <View style={{ marginTop: 32, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <ActivityIndicator size="small" color={colors.primary} />
                    <Text style={{ color: colors.mutedForeground, fontStyle: 'italic' }}>Atlas is reading...</Text>
                 </View>
              )}

              {/* Question Suggestions */}
              {suggestedQuestions.length > 0 && (
                 <View style={{ marginTop: 32, gap: 12 }}>
                    <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase' }}>Choose a direction to dig deeper:</Text>
                    {suggestedQuestions.map((q, idx) => (
                       <Pressable 
                         key={idx} 
                         onPress={() => handleSelectQuestion(q)}
                         style={{ padding: 16, backgroundColor: colors.primary + '10', borderRadius: 12, borderWidth: 1, borderColor: colors.primary + '30' }}
                       >
                          <Text style={{ color: colors.primary, fontSize: 15, lineHeight: 22 }}>{q}</Text>
                       </Pressable>
                    ))}
                 </View>
              )}
            </>
          )}
        </ScrollView>
        
        {/* FLOATING ACTION MENU */}
        {!draftAnalysis && (
           <View style={{ position: 'absolute', bottom: Platform.OS === 'ios' ? 16 : 24, right: 16, gap: 12, alignItems: 'flex-end' }}>
              
              {/* Voice Button (Uses the standard VoiceRecorder logic but styled as a FAB) */}
              <View style={{ width: 48, height: 48, borderRadius: 24, overflow: 'hidden', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 }}>
                <VoiceRecorder 
                   compact={true}
                   onTranscriptionComplete={(text) => {
                      // If there is a chat history, append to the last user block
                      if (chatHistory.length > 0) {
                         const lastMsg = chatHistory[chatHistory.length - 1];
                         if (lastMsg.role === 'user') {
                            updateChatAnswer(lastMsg.id, lastMsg.content ? lastMsg.content + ' ' + text : text);
                         }
                      } else {
                         setJournalText(prev => prev ? prev + ' ' + text : text);
                      }
                   }}
                />
              </View>

              <View style={{ flexDirection: 'row', gap: 12 }}>
                 <Pressable
                   onPress={handleDigDeeper}
                   disabled={isProcessing || isGeneratingQuestions || (chatHistory.length > 0 && !chatHistory[chatHistory.length-1].content.trim())}
                   style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8, borderWidth: 1, borderColor: colors.border }}
                 >
                   <Ionicons name="sparkles" size={20} color={colors.primary} />
                 </Pressable>

                 <Pressable
                   onPress={handleProcessAndClose}
                   disabled={isProcessing || !journalText.trim()}
                   style={{ height: 48, paddingHorizontal: 20, borderRadius: 24, backgroundColor: colors.businessColor, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 }}
                 >
                   {isProcessing ? <ActivityIndicator color="#fff" size="small" /> : (
                      <>
                        <Ionicons name="moon" size={18} color="#fff" />
                        <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>Process</Text>
                      </>
                   )}
                 </Pressable>
              </View>
           </View>
        )}
        
        {/* Final Commit FAB */}
        {draftAnalysis && (
           <Pressable
             onPress={() => commitReview(draftLessons, draftGoals)}
             disabled={isProcessing}
             style={{ position: 'absolute', bottom: Platform.OS === 'ios' ? 16 : 24, right: 16, height: 52, paddingHorizontal: 24, borderRadius: 26, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.15, shadowRadius: 8 }}
           >
             {isProcessing ? <ActivityIndicator color="#fff" size="small" /> : (
                <>
                  <Ionicons name="checkmark" size={20} color="#fff" />
                  <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>Save to Atlas</Text>
                </>
             )}
           </Pressable>
        )}

      </KeyboardAvoidingView>
    </View>
  );
}

const AutoExpandingTextInput = (props: any) => {
  const [height, setHeight] = useState(props.minHeight || 40);
  return (
    <TextInput
      {...props}
      multiline={true}
      scrollEnabled={false}
      style={[props.style, { height: Math.max(props.minHeight || 40, height) }]}
      onContentSizeChange={(e) => {
        setHeight(e.nativeEvent.contentSize.height);
        if (props.onContentSizeChange) {
           props.onContentSizeChange(e);
        }
      }}
    />
  );
};

const styles = StyleSheet.create({
  root: { flex: 1 },
  draftCard: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 20,
    marginTop: 8,
  },
  draftTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    marginBottom: 8,
    textTransform: 'uppercase',
    letterSpacing: 0.5
  }
});

