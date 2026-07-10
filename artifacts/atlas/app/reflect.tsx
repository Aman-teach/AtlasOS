import React, { useState } from 'react';
import { View, Text, ScrollView, Pressable, StyleSheet, Platform, Alert, Modal } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as storage from '@/services/storage';
import * as Haptics from 'expo-haptics';
import { Review } from '@/types/atlas';

const MOODS = [
  { value: 1, icon: 'sad-outline', label: 'Rough' },
  { value: 2, icon: 'sad-outline', label: 'Low' },
  { value: 3, icon: 'happy-outline', label: 'Okay' },
  { value: 4, icon: 'happy-outline', label: 'Good' },
  { value: 5, icon: 'heart-outline', label: 'Great' },
] as const;

export default function ReflectDashboardScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { reviews, refresh } = useAtlas();

  const [selectedHistoryReview, setSelectedHistoryReview] = useState<Review | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const handleDeleteHistory = async (id: string) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning);
    await storage.deleteReview(id);
    await refresh();
    if (selectedHistoryReview && selectedHistoryReview.id === id) {
       setSelectedHistoryReview(null);
    }
  };

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <View style={{ paddingTop: topPad, paddingHorizontal: 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <Pressable onPress={() => router.back()} style={{ padding: 4, marginLeft: -4 }} hitSlop={10}>
            <Ionicons name="chevron-back" size={24} color={colors.foreground} />
          </Pressable>
          <Text style={{ fontSize: 24, fontFamily: 'Inter_700Bold', color: colors.foreground }}>Reflect</Text>
      </View>

      <ScrollView
        contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 100, gap: 24 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ gap: 12 }}>
           <Pressable 
             style={[styles.startCard, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]}
             onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/reflect/entry?type=daily');
             }}
           >
             <View style={[styles.startIconBox, { backgroundColor: colors.primary }]}>
                <Ionicons name="moon" size={20} color={colors.primaryForeground} />
             </View>
             <View style={{ flex: 1 }}>
                <Text style={[styles.startTitle, { color: colors.foreground }]}>Start Daily Review</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Close out your day and dig deeper.</Text>
             </View>
             <Ionicons name="arrow-forward" size={20} color={colors.primary} />
           </Pressable>

           <Pressable 
             style={[styles.startCard, { backgroundColor: colors.card, borderColor: colors.border }]}
             onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/reflect/entry?type=weekly');
             }}
           >
             <View style={[styles.startIconBox, { backgroundColor: colors.mutedForeground }]}>
                <Ionicons name="calendar" size={20} color={colors.background} />
             </View>
             <View style={{ flex: 1 }}>
                <Text style={[styles.startTitle, { color: colors.foreground }]}>Start Weekly Review</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Zoom out and evaluate your week.</Text>
             </View>
             <Ionicons name="arrow-forward" size={20} color={colors.mutedForeground} />
           </Pressable>

           <Pressable 
             style={[styles.startCard, { backgroundColor: colors.card, borderColor: colors.border }]}
             onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                router.push('/reflect/entry?type=monthly');
             }}
           >
             <View style={[styles.startIconBox, { backgroundColor: colors.mutedForeground }]}>
                <Ionicons name="calendar-outline" size={20} color={colors.background} />
             </View>
             <View style={{ flex: 1 }}>
                <Text style={[styles.startTitle, { color: colors.foreground }]}>Start Monthly Review</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 13 }}>Big picture reflection and planning.</Text>
             </View>
             <Ionicons name="arrow-forward" size={20} color={colors.mutedForeground} />
           </Pressable>
        </View>

        <View style={{ marginTop: 8 }}>
          <Text style={{ fontSize: 18, fontFamily: 'Inter_700Bold', color: colors.foreground, marginBottom: 16 }}>Log History</Text>
          
          <View style={{ gap: 12 }}>
             {reviews.length === 0 ? (
               <Text style={{ color: colors.mutedForeground, textAlign: 'center', marginTop: 20 }}>No log history yet.</Text>
             ) : (
               reviews.sort((a,b) => new Date(b.date).getTime() - new Date(a.date).getTime()).map((r, index) => (
                 <View key={index} style={{ flexDirection: 'row', backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' }}>
                    <Pressable 
                      onPress={() => setSelectedHistoryReview(r)}
                      style={{ flex: 1, padding: 16 }}
                    >
                       <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                         <Text style={{ color: colors.mutedForeground, fontSize: 11, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 0.5 }}>
                           {r.type} • {r.date}
                         </Text>
                         {r.mood && <Ionicons name={MOODS.find(m => m.value === r.mood)?.icon || 'ellipse'} size={14} color={colors.mutedForeground} />}
                       </View>
                       {r.title && <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: 'Inter_700Bold', marginBottom: 4 }} numberOfLines={1}>{r.title}</Text>}
                       <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_400Regular', opacity: 0.8 }} numberOfLines={2}>
                         {r.journalContent}
                       </Text>
                    </Pressable>
                    <Pressable 
                      onPress={() => setDeleteConfirmId(r.id)}
                      style={{ width: 50, backgroundColor: colors.destructive + '15', alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.border }}
                    >
                      <Ionicons name="trash-outline" size={20} color={colors.destructive} />
                    </Pressable>
                 </View>
               ))
             )}
          </View>
        </View>
      </ScrollView>

      {/* DETAIL MODAL WITH EDIT BUTTON */}
      <Modal
        visible={!!selectedHistoryReview}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setSelectedHistoryReview(null)}
      >
        <View style={{ flex: 1, backgroundColor: colors.background }}>
           <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderBottomWidth: 1, borderBottomColor: colors.border, paddingTop: Platform.OS === 'ios' ? 16 : 40 }}>
             <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
               <Pressable onPress={() => setSelectedHistoryReview(null)} hitSlop={10}>
                 <Ionicons name="chevron-back" size={24} color={colors.foreground} />
               </Pressable>
               <Text style={{ fontSize: 20, fontFamily: 'Inter_700Bold', color: colors.foreground }}>Journal Entry</Text>
             </View>
             
             <View style={{ flexDirection: 'row', alignItems: 'center' }}>
               <Pressable onPress={() => {
                  if (selectedHistoryReview) {
                     const id = selectedHistoryReview.id;
                     setSelectedHistoryReview(null);
                     router.push(`/reflect/edit?id=${id}`);
                  }
               }} style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.primary, borderRadius: 16 }}>
                 <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Edit</Text>
               </Pressable>

               <Pressable onPress={() => {
                  if (selectedHistoryReview) {
                     setDeleteConfirmId(selectedHistoryReview.id);
                  }
               }} style={{ paddingHorizontal: 12, paddingVertical: 6, backgroundColor: colors.destructive + '15', borderRadius: 16, marginLeft: 8 }}>
                 <Text style={{ color: colors.destructive, fontFamily: 'Inter_600SemiBold', fontSize: 13 }}>Delete</Text>
               </Pressable>
             </View>
           </View>

           <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 16 }}>
             {selectedHistoryReview && (
                <View style={{ backgroundColor: colors.card, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.border, gap: 16 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
                    <Text style={{ color: colors.mutedForeground, fontSize: 12, fontFamily: 'Inter_600SemiBold', textTransform: 'uppercase', letterSpacing: 1 }}>
                      {selectedHistoryReview.type} • {selectedHistoryReview.date}
                    </Text>
                    {selectedHistoryReview.mood && <Ionicons name={MOODS.find(m => m.value === selectedHistoryReview.mood)?.icon || 'ellipse'} size={16} color={colors.mutedForeground} />}
                  </View>
                  
                  {selectedHistoryReview.title && <Text style={{ color: colors.foreground, fontSize: 20, fontFamily: 'Inter_700Bold' }}>{selectedHistoryReview.title}</Text>}
                  
                  <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: 'Inter_400Regular', lineHeight: 24 }}>
                    {selectedHistoryReview.journalContent}
                  </Text>
                  
                  <View style={{ backgroundColor: colors.mindColor + '15', padding: 16, borderRadius: 12 }}>
                    <Text style={{ color: colors.mindColor, fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 6 }}>Atlas Recap</Text>
                    <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 22 }}>{selectedHistoryReview.atlasRecap}</Text>
                  </View>
                  
                  {selectedHistoryReview.aiAnalysis ? (
                    <View style={{ backgroundColor: colors.primary + '15', padding: 16, borderRadius: 12 }}>
                      <Text style={{ color: colors.primary, fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 6 }}>AI Pattern Analysis</Text>
                      <Text style={{ color: colors.foreground, fontSize: 14, fontFamily: 'Inter_400Regular', fontStyle: 'italic', lineHeight: 22 }}>"{selectedHistoryReview.aiAnalysis}"</Text>
                    </View>
                  ) : null}
                  
                  {(selectedHistoryReview.draftLessons.length > 0 || selectedHistoryReview.draftGoals.length > 0) && (
                    <View style={{ marginTop: 8, gap: 12 }}>
                      {selectedHistoryReview.draftLessons.map((l, i) => (
                        <View key={`dl-${i}`} style={{ flexDirection: 'row', gap: 10 }}>
                          <Ionicons name="bulb" size={16} color={colors.primary} style={{ marginTop: 2 }} />
                          <Text style={{ color: colors.foreground, fontSize: 14, flex: 1, lineHeight: 22 }}>{l.content}</Text>
                        </View>
                      ))}
                      {selectedHistoryReview.draftGoals.map((g, i) => (
                        <View key={`dg-${i}`} style={{ flexDirection: 'row', gap: 10 }}>
                          <Ionicons name="flag" size={16} color={colors.primary} style={{ marginTop: 2 }} />
                          <Text style={{ color: colors.foreground, fontSize: 14, flex: 1, lineHeight: 22 }}>{g.title}</Text>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
             )}
           </ScrollView>
        </View>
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
                 <Pressable 
                   style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}
                   onPress={() => setDeleteConfirmId(null)}
                 >
                   <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Cancel</Text>
                 </Pressable>
                 <Pressable 
                   style={{ paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, backgroundColor: colors.destructive }}
                   onPress={() => {
                      if (deleteConfirmId) {
                         handleDeleteHistory(deleteConfirmId);
                         setDeleteConfirmId(null);
                      }
                   }}
                 >
                   <Text style={{ color: '#fff', fontFamily: 'Inter_600SemiBold' }}>Delete</Text>
                 </Pressable>
              </View>
           </View>
        </View>
      </Modal>

    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  startCard: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    gap: 16
  },
  startIconBox: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center'
  },
  startTitle: {
    fontFamily: 'Inter_700Bold',
    fontSize: 16,
    marginBottom: 2
  }
});
