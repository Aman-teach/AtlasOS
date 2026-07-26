import React, { useState, useRef, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert, Platform, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as storage from '@/services/storage';
import * as Haptics from 'expo-haptics';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { VoiceRecorder } from '@/components/reflect/VoiceRecorder';
import { BlurView } from 'expo-blur';
import { Frown, Annoyed, Meh, Smile, Laugh } from 'lucide-react-native';
import { DraftLesson, DraftTask, ReviewType } from '@/types/atlas';

export default function ReflectEntryScreen() {
  const { type } = useLocalSearchParams<{ type: string }>();
  const reviewType = (type as ReviewType) || 'daily';
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { generateGuidedQuestion, draftReflectionInsights, refresh, generateAtlasRecap, tasks, addTask } = useAtlas();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 900;

  const today = new Date().toISOString().slice(0, 10);
  const formattedDate = new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  const completedTasksToday = tasks.filter(t => t.status === 'done' && t.completedAt && t.completedAt.startsWith(today));
  const pendingTasksToday = tasks.filter(t => t.status !== 'done' && t.scheduledFor && t.scheduledFor.startsWith(today));
  const todayFocusMinutes = completedTasksToday.reduce((sum, t) => sum + (t.accumulatedFocusMin || 0), 0);
  
  const [title, setTitle] = useState('');
  const [journalText, setJournalText] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [energy, setEnergy] = useState<number | null>(null);

  const [titlePlaceholder] = useState(() => {
     const options = [
        "Name this chapter...",
        "Today's theme...",
        "Title this reflection...",
        "Today in brief...",
        "Give a headline...",
        "What's the story?"
     ];
     return options[Math.floor(Math.random() * options.length)];
  });

  const [bodyPlaceholder] = useState(() => {
     const options = [
        "Empty your mind here...",
        "What went well today? What didn't?",
        "Write whatever is on your mind...",
        "How are you feeling right now?",
        "Brain dump your thoughts...",
        "Let the words flow..."
     ];
     return options[Math.floor(Math.random() * options.length)];
  });
  
  // Guided Journal Flow
  // We store the conversation pairs. An AI question followed by a user answer.
  const [chatHistory, setChatHistory] = useState<{ id: string; role: 'ai' | 'user', content: string }[]>([]);
  const [suggestedQuestions, setSuggestedQuestions] = useState<string[]>([]);
  
  const [isProcessing, setIsProcessing] = useState(false);
  const [isGeneratingQuestions, setIsGeneratingQuestions] = useState(false);
  
  const [draftAnalysis, setDraftAnalysis] = useState('');
  const [draftLessons, setDraftLessons] = useState<DraftLesson[]>([]);
  const [draftTasks, setDraftTasks] = useState<DraftTask[]>([]);
  const [selectedTaskIds, setSelectedTaskIds] = useState<Set<string>>(new Set());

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
    if (energy) context += `Energy Level (1-5): ${energy}\n`;
    if (mood) context += `Mood (1-5): ${mood}\n`;
    context += `Focus Time Today: ${todayFocusMinutes} minutes\n`;

    if (completedTasksToday.length > 0) {
       context += `\nCompleted Tasks Today:\n`;
       completedTasksToday.forEach(t => {
          context += `- ${t.title}\n`;
       });
    }

    if (pendingTasksToday.length > 0) {
       context += `\nTasks Planned But Not Completed (Rolled Over):\n`;
       pendingTasksToday.forEach(t => {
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
      const { analysis, lessons, tasks } = await draftReflectionInsights(aggregateContext(), today, reviewType);
      setDraftAnalysis(analysis || '');
      setDraftLessons(lessons || []);
      setDraftTasks(tasks || []);
      setSelectedTaskIds(new Set((tasks || []).map(t => t.id)));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (e) {
      console.error(e);
      Alert.alert('Error', 'Failed to draft insights.');
    } finally {
      setIsProcessing(false);
    }
  };

  const commitReview = async (approvedLessons: DraftLesson[], approvedTasks: DraftTask[]) => {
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
        draftTasks: approvedTasks,
        status: 'approved',
      });

      for (const lesson of approvedLessons) {
        await storage.addMemory({ type: 'lesson', content: lesson.content, mode: 'identity', importance: 80, tags: ['lesson', 'reflection'] });
      }

      const scheduleDate = new Date();
      scheduleDate.setDate(scheduleDate.getDate() + 1); // Tomorrow
      const scheduledForStr = scheduleDate.toISOString().split('T')[0];

      for (const t of approvedTasks) {
        if (selectedTaskIds.has(t.id)) {
          await addTask({ 
            title: t.title, 
            priority: t.priority || 'medium', 
            scheduledFor: scheduledForStr, 
            status: 'todo', 
            leverageScore: 50,
            lifeAreaId: t.lifeAreaId ?? 'mind' 
          });
        }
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

  const content = (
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

              {draftTasks.length > 0 && (
                <View style={[styles.draftCard, { borderColor: colors.businessColor + '40', backgroundColor: colors.businessColor + '10' }]}>
                  <Text style={[styles.draftTitle, { color: colors.businessColor }]}>Proposed Tasks</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, marginBottom: 8 }}>Select the tasks you want to commit to for the next 48 hours.</Text>
                  {draftTasks.map((t) => {
                    const isSelected = selectedTaskIds.has(t.id);
                    return (
                      <Pressable 
                        key={t.id} 
                        onPress={() => {
                          setSelectedTaskIds(prev => {
                            const next = new Set(prev);
                            if (next.has(t.id)) next.delete(t.id);
                            else next.add(t.id);
                            return next;
                          });
                          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        }}
                        style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 12 }}
                      >
                        <Ionicons name={isSelected ? "checkbox" : "square-outline"} size={22} color={isSelected ? colors.businessColor : colors.mutedForeground} />
                        <Text style={{ color: colors.foreground, flex: 1, fontSize: 15, lineHeight: 22, opacity: isSelected ? 1 : 0.5 }}>{t.title}</Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}
            </View>
          ) : (
            <>
              {/* PAGE STYLE EDITOR */}
              <TextInput
                // @ts-ignore
                style={{ fontSize: 32, fontFamily: 'Inter_700Bold', color: colors.foreground, padding: 0, margin: 0, outlineStyle: 'none' }}
                placeholder={titlePlaceholder}
                placeholderTextColor={colors.mutedForeground + '60'}
                value={title}
                onChangeText={setTitle}
                editable={!isProcessing}
              />

              <View style={{ height: 1, backgroundColor: colors.border, opacity: 0.5, marginTop: 4, marginBottom: 16 }} />

              {/* MOOD & ENERGY */}
              <View style={{ flexDirection: 'row', gap: 12, marginBottom: 24 }}>
                 {/* Energy Selector */}
                 <View style={{ flex: 1, backgroundColor: colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ fontSize: 11, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', marginBottom: 16 }}>Energy Level</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                       {[1,2,3,4,5].map(val => (
                          <Pressable key={val} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setEnergy(val); }} style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: energy === val ? colors.primary : colors.background, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: energy === val ? colors.primary : colors.border, shadowColor: energy === val ? colors.primary : 'transparent', shadowOpacity: 0.3, shadowRadius: 4, shadowOffset: {width: 0, height: 2} }}>
                             <Text style={{ fontSize: 14, fontFamily: 'Inter_600SemiBold', color: energy === val ? '#fff' : colors.mutedForeground }}>{val}</Text>
                          </Pressable>
                       ))}
                    </View>
                 </View>
                 
                 {/* Mood Selector */}
                 <View style={{ flex: 1, backgroundColor: colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border }}>
                    <Text style={{ fontSize: 11, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', marginBottom: 16 }}>Overall Mood</Text>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                       {[
                         { Icon: Frown, color: '#ef4444' },
                         { Icon: Annoyed, color: '#f97316' },
                         { Icon: Meh, color: '#eab308' },
                         { Icon: Smile, color: '#84cc16' },
                         { Icon: Laugh, color: '#22c55e' }
                       ].map((item, idx) => {
                          const isSelected = mood === idx + 1;
                          const IconComponent = item.Icon;
                          return (
                            <Pressable 
                              key={idx} 
                              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setMood(idx+1); }} 
                              style={{ 
                                width: 36, height: 36, borderRadius: 18, 
                                backgroundColor: isSelected ? item.color + '15' : colors.background,
                                alignItems: 'center', justifyContent: 'center',
                                borderWidth: 1, borderColor: isSelected ? item.color + '40' : colors.border,
                                opacity: isSelected ? 1 : 0.6,
                                transform: [{ scale: isSelected ? 1.15 : 1 }],
                                shadowColor: isSelected ? item.color : 'transparent', shadowOpacity: 0.2, shadowRadius: 6, shadowOffset: {width: 0, height: 2}
                              }}
                            >
                               <IconComponent size={20} color={isSelected ? item.color : colors.mutedForeground} strokeWidth={isSelected ? 2.5 : 2} />
                            </Pressable>
                          )
                       })}
                    </View>
                 </View>
              </View>

              {/* DASHBOARD STATS */}
              {(completedTasksToday.length > 0 || pendingTasksToday.length > 0 || todayFocusMinutes > 0) && (
                 <View style={{ marginBottom: 24, gap: 16 }}>
                    
                    {/* Focus Stats */}
                    {todayFocusMinutes > 0 && (
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, backgroundColor: colors.businessColor + '10', borderRadius: 12, borderWidth: 1, borderColor: colors.businessColor + '30' }}>
                         <Ionicons name="time" size={20} color={colors.businessColor} />
                         <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_500Medium', flex: 1 }}>
                            Invested <Text style={{ fontFamily: 'Inter_700Bold', color: colors.businessColor }}>{todayFocusMinutes} minutes</Text> of focus today.
                         </Text>
                      </View>
                    )}
                    
                    {/* Completed Tasks */}
                    {completedTasksToday.length > 0 && (
                      <View>
                        <Text style={{ fontSize: 12, fontFamily: 'Inter_600SemiBold', color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Completed Today</Text>
                        <View style={{ gap: 6 }}>
                          {completedTasksToday.map(t => (
                            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Ionicons name="checkmark-circle" size={16} color={colors.primary} />
                              <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: 'Inter_400Regular', textDecorationLine: 'line-through' }}>{t.title}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                    {/* Pending Tasks */}
                    {pendingTasksToday.length > 0 && (
                      <View style={{ marginTop: 8 }}>
                        <Text style={{ fontSize: 12, fontFamily: 'Inter_600SemiBold', color: colors.craftColor, textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8 }}>Rolled Over / Unfinished</Text>
                        <View style={{ gap: 6 }}>
                          {pendingTasksToday.map(t => (
                            <View key={t.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                              <Ionicons name="ellipse-outline" size={16} color={colors.craftColor} />
                              <Text style={{ color: colors.mutedForeground, fontSize: 14, fontFamily: 'Inter_400Regular' }}>{t.title}</Text>
                            </View>
                          ))}
                        </View>
                      </View>
                    )}

                 </View>
              )}

              <AutoExpandingTextInput
                // @ts-ignore
                style={{ fontSize: 16, fontFamily: 'Inter_400Regular', color: colors.foreground, lineHeight: 26, padding: 0, margin: 0, outlineStyle: 'none', ...(Platform.OS === 'web' ? { overflow: 'hidden' } : {}) }}
                placeholder={bodyPlaceholder}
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
        
        {/* DOCKED TOOLBAR */}
        {!draftAnalysis && (
           <View style={{ 
               flexDirection: 'row', 
               alignItems: 'center', 
               justifyContent: 'space-between', 
               paddingHorizontal: 16, 
               paddingTop: 12, 
               paddingBottom: Math.max(insets.bottom, 12),
               borderTopWidth: 1, 
               borderTopColor: colors.border,
               backgroundColor: colors.background 
           }}>
              <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center' }}>
                  <View style={{ width: 44, height: 44, borderRadius: 22, overflow: 'hidden' }}>
                      <VoiceRecorder 
                         compact={true}
                         onTranscriptionComplete={(text) => {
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
                  <Pressable
                    onPress={handleDigDeeper}
                    disabled={isProcessing || isGeneratingQuestions || (chatHistory.length > 0 && !chatHistory[chatHistory.length-1].content.trim())}
                    style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: colors.border }}
                  >
                    <Ionicons name="sparkles" size={20} color={colors.primary} />
                  </Pressable>
              </View>

              <Pressable
                onPress={handleProcessAndClose}
                disabled={isProcessing || !journalText.trim()}
                style={{ height: 44, paddingHorizontal: 20, borderRadius: 22, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
              >
                {isProcessing ? <ActivityIndicator color="#fff" size="small" /> : (
                   <>
                     <Ionicons name="moon" size={18} color="#fff" />
                     <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>Process</Text>
                   </>
                )}
              </Pressable>
           </View>
        )}
        
        {/* FINAL COMMIT BAR */}
        {draftAnalysis && (
           <View style={{ padding: 16, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.background }}>
               <Pressable
                 onPress={() => commitReview(draftLessons, draftTasks)}
                 disabled={isProcessing}
                 style={{ height: 52, paddingHorizontal: 24, borderRadius: 26, backgroundColor: colors.primary, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }}
               >
                 {isProcessing ? <ActivityIndicator color="#fff" size="small" /> : (
                    <>
                      <Ionicons name="checkmark" size={20} color="#fff" />
                      <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold', fontSize: 15 }}>Save to Atlas</Text>
                    </>
                 )}
               </Pressable>
           </View>
        )}

      </KeyboardAvoidingView>
    </View>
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

const AutoExpandingTextInput = (props: any) => {
  const [height, setHeight] = useState(props.minHeight || 40);
  return (
    <TextInput
      {...props}
      multiline={true}
      scrollEnabled={false}
      textAlignVertical="top"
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
    maxWidth: 700,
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
  },
});

