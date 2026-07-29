import React, { useState, useMemo } from 'react';
import { View, Text, ScrollView, StyleSheet, Platform, Modal, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as storage from '@/services/storage';
import * as Haptics from 'expo-haptics';
import { Review } from '@/types/atlas';
import { format, startOfDay, subDays } from 'date-fns';
import { AnimatedPressable } from '@/components/AnimatedPressable';
import { BlurView } from 'expo-blur';

const MOODS = [
  { value: 1, icon: 'sad-outline', label: 'Rough', color: '#ef4444' },
  { value: 2, icon: 'sad-outline', label: 'Low', color: '#f97316' },
  { value: 3, icon: 'happy-outline', label: 'Okay', color: '#eab308' },
  { value: 4, icon: 'happy-outline', label: 'Good', color: '#84cc16' },
  { value: 5, icon: 'heart-outline', label: 'Great', color: '#22c55e' },
] as const;

export default function ReflectDashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { reviews, refresh } = useAtlas();
  const { width: windowWidth } = useWindowDimensions();
  
  const isWide = windowWidth > 900;

  const [selectedHistoryReview, setSelectedHistoryReview] = useState<Review | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const topPad = Platform.OS === 'web' ? 64 : insets.top + 24;

  const handleDeleteHistory = async (id: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await storage.deleteReview(id);
    await refresh();
    if (selectedHistoryReview && selectedHistoryReview.id === id) {
       setSelectedHistoryReview(null);
    }
  };

  const getDynamicPrompt = () => {
    const hour = new Date().getHours();
    if (hour < 12) return "Ready to reflect on your morning?";
    if (hour < 18) return "How is your day unfolding?";
    return "Time to close out the day.";
  };

  // --- Business Logic for Insights ---
  const insights = useMemo(() => {
    if (!reviews || reviews.length === 0) return { streak: 0, averageMoodObj: null, reviewsThisWeek: 0 };
    
    // 1. Streak Calculation
    const uniqueDates = Array.from(new Set(reviews.map(r => startOfDay(new Date(r.date)).getTime())))
      .sort((a, b) => b - a);
      
    let streak = 0;
    const today = startOfDay(new Date()).getTime();
    const yesterday = startOfDay(subDays(new Date(), 1)).getTime();
    
    if (uniqueDates.length > 0) {
      if (uniqueDates[0] === today || uniqueDates[0] === yesterday) {
        streak = 1;
        let currentDate = uniqueDates[0];
        for (let i = 1; i < uniqueDates.length; i++) {
           const prevDate = uniqueDates[i];
           if (currentDate - prevDate === 86400000) {
             streak++;
             currentDate = prevDate;
           } else {
             break;
           }
        }
      }
    }

    // 2. Average Mood (Last 7 days)
    const sevenDaysAgo = startOfDay(subDays(new Date(), 7)).getTime();
    const recentReviews = reviews.filter(r => new Date(r.date).getTime() >= sevenDaysAgo);
    const moodValues = recentReviews.filter(r => r.mood !== undefined).map(r => r.mood!);
    
    let averageMoodObj = null;
    if (moodValues.length > 0) {
      const sum = moodValues.reduce((a, b) => a + b, 0);
      const avg = Math.round(sum / moodValues.length);
      averageMoodObj = MOODS.find(m => m.value === avg) || null;
    }
    
    return {
      streak,
      averageMoodObj,
      reviewsThisWeek: recentReviews.length
    };
  }, [reviews]);

  const renderInsightsSidebar = () => (
    <View style={styles.sidebarContainer}>
      <Text style={[styles.sidebarTitle, { color: colors.foreground }]}>Insights</Text>
      
      {/* Streak Widget */}
      <View style={[styles.insightWidget, { backgroundColor: colors.card, borderColor: colors.border }]}>
         <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 }}>Reflection Streak</Text>
            <Ionicons name="flame" size={18} color="#f97316" />
         </View>
         <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 6 }}>
            <Text style={{ color: colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 32 }}>{insights.streak}</Text>
            <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_500Medium', fontSize: 15 }}>Days</Text>
         </View>
         {insights.streak === 0 && <Text style={{ color: colors.mutedForeground, fontSize: 12, marginTop: 8 }}>Log a review to start your streak.</Text>}
      </View>

      {/* Mood Widget */}
      <View style={[styles.insightWidget, { backgroundColor: colors.card, borderColor: colors.border }]}>
         <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 }}>Avg Mood (7d)</Text>
            <Ionicons name="pulse" size={18} color={colors.primary} />
         </View>
         
         {insights.averageMoodObj ? (
           <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
              <Ionicons name={insights.averageMoodObj.icon} size={28} color={insights.averageMoodObj.color} />
              <Text style={{ color: colors.foreground, fontFamily: 'Inter_700Bold', fontSize: 24 }}>{insights.averageMoodObj.label}</Text>
           </View>
         ) : (
           <Text style={{ color: colors.mutedForeground, fontSize: 14 }}>Not enough data this week.</Text>
         )}
      </View>

      {/* Daily Quote / Prompt Widget */}
      <View style={[styles.insightWidget, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30' }]}>
         <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
            <Ionicons name="bulb" size={16} color={colors.primary} />
            <Text style={{ color: colors.primary, fontFamily: 'Inter_600SemiBold', fontSize: 13, textTransform: 'uppercase', letterSpacing: 0.5 }}>Daily Prompt</Text>
         </View>
         <Text style={{ color: colors.foreground, fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22, fontStyle: 'italic' }}>
           "What is one thing you would do differently tomorrow if you were given a second chance at today?"
         </Text>
      </View>
    </View>
  );

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: 100, flexGrow: 1 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.centerContainer, { flexDirection: isWide ? 'row' : 'column' }]}>
           
           {/* LEFT COLUMN: Actions & Journey Path */}
           <View style={{ flex: isWide ? 7 : 1, paddingRight: isWide ? 48 : 0, paddingTop: topPad }}>
             
             {/* Journal Header (Moved here for alignment) */}
             <View style={styles.headerContainer}>
               <Text style={[styles.dateSub, { color: colors.primary }]}>
                 {format(new Date(), 'EEEE, MMMM do').toUpperCase()}
               </Text>
               <Text style={[styles.pageTitle, { color: colors.foreground }]}>
                 {getDynamicPrompt()}
               </Text>
             </View>

             {/* Mobile Insights (Renders above path if not wide) */}
             {!isWide && (
               <View style={{ marginBottom: 40 }}>
                  {renderInsightsSidebar()}
               </View>
             )}

             {/* Action Grid */}
             <View style={[styles.actionGrid, { flexDirection: isWide ? 'row' : 'column' }]}>
                <AnimatedPressable 
                  style={[styles.actionCard, { backgroundColor: colors.primary + '10', borderColor: colors.primary + '30', flex: isWide ? 1 : undefined }]}
                  onPress={() => {
                     Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                     router.push('/reflect/entry?type=daily');
                  }}
                  scaleTo={0.97}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: colors.primary }]}>
                     <Ionicons name="moon" size={24} color={colors.primaryForeground} />
                  </View>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Daily Review</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>Close out your day</Text>
                </AnimatedPressable>

                <AnimatedPressable 
                  style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border, flex: isWide ? 1 : undefined }]}
                  onPress={() => {
                     Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                     router.push('/reflect/entry?type=weekly');
                  }}
                  scaleTo={0.97}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: colors.mutedForeground }]}>
                     <Ionicons name="calendar" size={24} color={colors.background} />
                  </View>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Weekly Review</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>Evaluate your week</Text>
                </AnimatedPressable>

                <AnimatedPressable 
                  style={[styles.actionCard, { backgroundColor: colors.card, borderColor: colors.border, flex: isWide ? 1 : undefined }]}
                  onPress={() => {
                     Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                     router.push('/reflect/entry?type=monthly');
                  }}
                  scaleTo={0.97}
                >
                  <View style={[styles.actionIconBox, { backgroundColor: colors.mutedForeground }]}>
                     <Ionicons name="calendar-outline" size={24} color={colors.background} />
                  </View>
                  <Text style={[styles.actionTitle, { color: colors.foreground }]}>Monthly Review</Text>
                  <Text style={{ color: colors.mutedForeground, fontSize: 13, textAlign: 'center' }}>Big picture planning</Text>
                </AnimatedPressable>
             </View>

             {/* Journey Path History */}
             <View style={styles.pathSection}>
               <Text style={[styles.pathTitle, { color: colors.foreground }]}>Your Journey</Text>
               
               {reviews.length === 0 ? (
                 <View style={[styles.emptyState, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1, borderRadius: 16 }]}>
                   <Ionicons name="footsteps-outline" size={48} color={colors.mutedForeground} style={{ opacity: 0.5 }} />
                   <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 16 }}>Your path begins here. Start a review.</Text>
                 </View>
               ) : (
                 <View style={[styles.pathContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
                   {reviews.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((r, index) => {
                     const isLeft = index % 2 === 0; // Alternate sides on wide screens
                     
                     const renderCard = () => (
                       <AnimatedPressable 
                         onPress={() => setSelectedHistoryReview(r)}
                         scaleTo={0.98}
                         style={[styles.pathCard, { backgroundColor: colors.card, borderColor: colors.border, width: '100%' }]}
                       >
                          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
                            <Text style={{ color: colors.mutedForeground, fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                              {r.type} • {r.date}
                            </Text>
                            {r.mood && <Ionicons name={MOODS.find(m => m.value === r.mood)?.icon || 'ellipse'} size={14} color={colors.mutedForeground} />}
                          </View>
                          {r.title && <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 8 }} numberOfLines={1}>{r.title}</Text>}
                          <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_400Regular', opacity: 0.8, lineHeight: 22 }} numberOfLines={3}>
                            {r.journalContent}
                          </Text>
                       </AnimatedPressable>
                     );

                     if (isWide) {
                       // Center-aligned timeline for web
                       return (
                         <View key={index} style={{ flexDirection: 'row', width: '100%', marginBottom: 32 }}>
                           {/* Left Side */}
                           <View style={{ flex: 1, paddingRight: 32, alignItems: 'flex-end' }}>
                             {isLeft && renderCard()}
                           </View>
                           
                           {/* Center Spine */}
                           <View style={{ width: 2, backgroundColor: colors.border, alignItems: 'center' }}>
                             <View style={[styles.pathDot, { backgroundColor: colors.background, borderColor: colors.primary }]} />
                           </View>
                           
                           {/* Right Side */}
                           <View style={{ flex: 1, paddingLeft: 32, alignItems: 'flex-start' }}>
                             {!isLeft && renderCard()}
                           </View>
                         </View>
                       );
                     } else {
                       // Left-aligned timeline for mobile
                       return (
                         <View key={index} style={{ flexDirection: 'row', width: '100%', marginBottom: 32 }}>
                           {/* Left Spine */}
                           <View style={{ width: 24, alignItems: 'center', marginRight: 16 }}>
                             <View style={{ width: 2, height: '100%', backgroundColor: colors.border, position: 'absolute' }} />
                             <View style={[styles.pathDot, { backgroundColor: colors.background, borderColor: colors.primary }]} />
                           </View>
                           
                           {/* Card */}
                           <View style={{ flex: 1 }}>
                             {renderCard()}
                           </View>
                         </View>
                       );
                     }
                   })}
                 </View>
               )}
             </View>
           </View>

           {/* RIGHT COLUMN: Insights Sidebar (Desktop) */}
           {isWide && (
             <View style={[styles.rightColumn, { borderLeftColor: colors.border, paddingTop: topPad }]}>
                <View style={{ position: 'sticky' as any, top: topPad }}>
                   {renderInsightsSidebar()}
                </View>
             </View>
           )}

        </View>
      </ScrollView>

      {/* PREMIUM DETAILS MODAL (Backdrop Blur) */}
      <Modal
        visible={!!selectedHistoryReview}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setSelectedHistoryReview(null)}
      >
        <BlurView intensity={Platform.OS === 'web' ? 20 : 60} tint="dark" style={styles.modalBackdrop}>
          <View style={styles.modalCenterContainer}>
             <View style={[styles.modalContent, { backgroundColor: colors.card, borderColor: colors.border }]}>
               
               {/* Modal Header */}
               <View style={[styles.modalHeader, { borderBottomColor: colors.border }]}>
                 <Text style={{ fontSize: 20, fontFamily: 'Inter_700Bold', color: colors.foreground }}>Journal Entry</Text>
                 <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                   <AnimatedPressable 
                     onPress={() => {
                        if (selectedHistoryReview) {
                           const id = selectedHistoryReview.id;
                           setSelectedHistoryReview(null);
                           router.push(`/reflect/edit?id=${id}`);
                        }
                     }} 
                     style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.primary, borderRadius: 12 }}
                   >
                     <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Edit</Text>
                   </AnimatedPressable>

                   <AnimatedPressable 
                     onPress={() => {
                        if (selectedHistoryReview) setDeleteConfirmId(selectedHistoryReview.id);
                     }} 
                     style={{ paddingHorizontal: 12, paddingVertical: 8, backgroundColor: colors.destructive + '15', borderRadius: 12 }}
                   >
                     <Text style={{ color: colors.destructive, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Delete</Text>
                   </AnimatedPressable>
                   
                   <AnimatedPressable 
                     onPress={() => setSelectedHistoryReview(null)}
                     style={{ padding: 8, marginLeft: 8 }}
                   >
                     <Ionicons name="close" size={24} color={colors.foreground} />
                   </AnimatedPressable>
                 </View>
               </View>

               {/* Modal Scroll Content */}
               <ScrollView contentContainerStyle={{ padding: 24, gap: 24 }} showsVerticalScrollIndicator={false}>
                 {selectedHistoryReview && (
                    <>
                      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                        <Text style={{ color: colors.mutedForeground, fontSize: 13, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 1 }}>
                          {selectedHistoryReview.type} • {selectedHistoryReview.date}
                        </Text>
                        {selectedHistoryReview.mood && <Ionicons name={MOODS.find(m => m.value === selectedHistoryReview.mood)?.icon || 'ellipse'} size={20} color={colors.mutedForeground} />}
                      </View>
                      
                      {selectedHistoryReview.title && <Text style={{ color: colors.foreground, fontSize: 28, fontFamily: 'Inter_700Bold', letterSpacing: -0.5 }}>{selectedHistoryReview.title}</Text>}
                      
                      <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_400Regular', lineHeight: 28 }}>
                        {selectedHistoryReview.journalContent}
                      </Text>
                      
                      <View style={{ backgroundColor: colors.mindColor + '15', padding: 20, borderRadius: 16 }}>
                        <Text style={{ color: colors.mindColor, fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 }}>Atlas Recap</Text>
                        <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 24 }}>{selectedHistoryReview.atlasRecap}</Text>
                      </View>
                      
                      {selectedHistoryReview.aiAnalysis ? (
                        <View style={{ backgroundColor: colors.primary + '15', padding: 20, borderRadius: 16 }}>
                          <Text style={{ color: colors.primary, fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 }}>AI Pattern Analysis</Text>
                          <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: 'Inter_400Regular', fontStyle: 'italic', lineHeight: 24 }}>"{selectedHistoryReview.aiAnalysis}"</Text>
                        </View>
                      ) : null}
                      
                      {(selectedHistoryReview.draftLessons?.length > 0 || (selectedHistoryReview as any).draftGoals?.length > 0) && (
                        <View style={{ gap: 16 }}>
                          {selectedHistoryReview.draftLessons?.map((l, i) => (
                            <View key={`dl-${i}`} style={{ flexDirection: 'row', gap: 12 }}>
                              <Ionicons name="bulb" size={20} color={colors.primary} style={{ marginTop: 2 }} />
                              <Text style={{ color: colors.foreground, fontSize: 15, flex: 1, lineHeight: 24 }}>{l.content}</Text>
                            </View>
                          ))}
                          {(selectedHistoryReview as any).draftGoals?.map((g: any, i: number) => (
                            <View key={`dg-${i}`} style={{ flexDirection: 'row', gap: 12 }}>
                              <Ionicons name="flag" size={20} color={colors.primary} style={{ marginTop: 2 }} />
                              <Text style={{ color: colors.foreground, fontSize: 15, flex: 1, lineHeight: 24 }}>{g.title}</Text>
                            </View>
                          ))}
                        </View>
                      )}
                    </>
                 )}
               </ScrollView>
             </View>
          </View>
        </BlurView>
      </Modal>

      {/* CUSTOM DELETE CONFIRMATION MODAL */}
      <Modal
        visible={deleteConfirmId !== null}
        transparent={true}
        animationType="fade"
        onRequestClose={() => setDeleteConfirmId(null)}
      >
        <View style={{ flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 24 }}>
           <View style={{ width: '100%', maxWidth: 400, backgroundColor: colors.card, borderRadius: 16, padding: 24, shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10 }}>
              <Text style={{ fontSize: 18, fontFamily: 'Inter_700Bold', color: colors.foreground, marginBottom: 8 }}>Delete Journal Entry?</Text>
              <Text style={{ fontSize: 15, fontFamily: 'Inter_400Regular', color: colors.mutedForeground, marginBottom: 24, lineHeight: 22 }}>
                Are you sure you want to delete this journal entry? This action cannot be undone.
              </Text>
              <View style={{ flexDirection: 'row', justifyContent: 'flex-end', gap: 12 }}>
                 <AnimatedPressable 
                   style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}
                   onPress={() => setDeleteConfirmId(null)}
                 >
                   <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Cancel</Text>
                 </AnimatedPressable>
                 <AnimatedPressable 
                   style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.destructive }}
                   onPress={() => {
                      if (deleteConfirmId) {
                         handleDeleteHistory(deleteConfirmId);
                         setDeleteConfirmId(null);
                      }
                   }}
                 >
                   <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold' }}>Delete</Text>
                 </AnimatedPressable>
              </View>
           </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  centerContainer: {
    maxWidth: 1200,
    width: '100%',
    alignSelf: 'center',
    paddingHorizontal: 32,
  },
  
  /* Header moved into the main scroll column */
  headerContainer: {
    marginBottom: 48,
  },
  dateSub: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 1.2,
    marginBottom: 8,
  },
  pageTitle: {
    fontSize: 28,
    fontFamily: 'Inter_400Regular',
    letterSpacing: -0.5,
  },
  
  /* Action Grid */
  actionGrid: {
    gap: 16,
    marginBottom: 64,
  },
  actionCard: {
    alignItems: 'center',
    padding: 24,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.03,
    shadowRadius: 12,
    elevation: 2,
  },
  actionIconBox: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  actionTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 17,
    marginBottom: 4,
  },

  /* Journey Path */
  pathSection: {
    marginTop: 0,
  },
  pathTitle: {
    fontSize: 28,
    fontFamily: 'Inter_400Regular',
    marginBottom: 32,
    letterSpacing: -0.5,
    textAlign: 'left', // Aligned left now for strong structure
  },
  pathContainer: {
    width: '100%',
    backgroundColor: '#ffffff', // using standard card bg, will override with dynamic colors in component if needed, but since styles is static, we can use card style
    borderRadius: 24,
    borderWidth: 1,
    borderColor: 'rgba(0,0,0,0.05)',
    padding: 32,
    paddingVertical: 48,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.03,
    shadowRadius: 20,
    elevation: 3,
  },
  pathDot: {
    position: 'absolute',
    top: 32,
    left: -7, 
    width: 16,
    height: 16,
    borderRadius: 8,
    borderWidth: 4,
    zIndex: 2,
  },
  pathCard: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 2,
  },

  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 64,
  },

  /* Sidebar Styles */
  rightColumn: {
    flex: 3, 
    borderLeftWidth: 1, // Creates structural separation
    paddingLeft: 48,
  },
  sidebarContainer: {
    gap: 16,
  },
  sidebarTitle: {
    fontSize: 28,
    fontFamily: 'Inter_400Regular',
    marginBottom: 16,
    letterSpacing: -0.5,
  },
  insightWidget: {
    padding: 20,
    borderRadius: 20,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },

  /* Modal Styles */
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
    maxHeight: '90%',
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
  modalHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 24,
    paddingVertical: 16,
    borderBottomWidth: 1,
  }
});
