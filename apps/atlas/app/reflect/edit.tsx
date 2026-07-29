import React, { useState, useEffect } from 'react';
import { View, Text, ScrollView, TextInput, Pressable, StyleSheet, ActivityIndicator, Alert, Platform, useWindowDimensions } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as storage from '@/services/storage';
import * as Haptics from 'expo-haptics';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';
import { BlurView } from 'expo-blur';

export default function ReflectEditScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { reviews, draftReflectionInsights, refresh } = useAtlas();
  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 900;

  const existingReview = reviews.find(r => r.id === id);

  const [title, setTitle] = useState('');
  const [journalText, setJournalText] = useState('');
  const [isProcessing, setIsProcessing] = useState(false);

  useEffect(() => {
    if (existingReview) {
      setTitle(existingReview.title ?? '');
      setJournalText(existingReview.journalContent);
    }
  }, [existingReview]);

  const topPad = Platform.OS === 'web' ? 20 : insets.top;

  const handleSave = async () => {
    if (!existingReview) return;
    if (!journalText.trim()) {
      Alert.alert("Empty Entry", "Journal content cannot be empty.");
      return;
    }

    setIsProcessing(true);
    try {
      // Re-generate AI insights based on edited text
      const { analysis, lessons, goals } = await draftReflectionInsights(journalText.trim(), existingReview.date, existingReview.type);
      
      // Update the review in the database
      await storage.updateReview(existingReview.id, {
        title: title.trim(),
        journalContent: journalText.trim(),
        aiAnalysis: analysis || existingReview.aiAnalysis,
        draftLessons: lessons.length > 0 ? lessons : existingReview.draftLessons,
        draftGoals: goals.length > 0 ? goals : existingReview.draftGoals,
      });

      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      await refresh();
      router.back();
    } catch (e) {
      console.error(e);
      Alert.alert("Error", "Failed to update journal entry.");
    } finally {
      setIsProcessing(false);
    }
  };

  if (!existingReview) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <Text style={{ color: colors.foreground }}>Review not found.</Text>
        <Pressable onPress={() => router.back()} style={{ marginTop: 16, padding: 12, backgroundColor: colors.card, borderRadius: 8 }}>
           <Text style={{ color: colors.foreground }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const content = (
    <View style={[styles.root, { backgroundColor: colors.background, paddingTop: topPad }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={20}>
        <View style={{ paddingHorizontal: 16, paddingBottom: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
            <Pressable onPress={() => router.back()} style={{ padding: 4, marginLeft: -4 }} hitSlop={10}>
              <Ionicons name="chevron-back" size={24} color={colors.foreground} />
            </Pressable>
            <Text style={{ fontSize: 20, fontFamily: 'Inter_700Bold', color: colors.foreground }}>
              Edit Journal
            </Text>
          </View>
          <Pressable 
            onPress={handleSave} 
            disabled={isProcessing}
            style={{ paddingHorizontal: 16, paddingVertical: 8, backgroundColor: colors.primary, borderRadius: 20, opacity: isProcessing ? 0.7 : 1 }}
          >
            {isProcessing ? (
               <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
               <Text style={{ color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold', fontSize: 14 }}>Save</Text>
            )}
          </Pressable>
        </View>

        <ScrollView
          contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: insets.bottom + 40, gap: 16 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <Text style={{ color: colors.mutedForeground, fontSize: 13, marginBottom: -8 }}>
             Editing {existingReview.type} review for {existingReview.date}. 
             Saving will regenerate your AI analysis and lessons.
          </Text>

          <TextInput
            style={[styles.journalInput, { minHeight: 48, borderColor: colors.border, backgroundColor: colors.card, color: colors.foreground }]}
            placeholder="Title your entry"
            placeholderTextColor={colors.mutedForeground}
            value={title}
            onChangeText={setTitle}
          />

          <TextInput
            style={[styles.journalInput, { borderColor: colors.border, backgroundColor: colors.card, color: colors.foreground, minHeight: 300 }]}
            placeholder="Journal content..."
            placeholderTextColor={colors.mutedForeground}
            multiline
            value={journalText}
            onChangeText={setJournalText}
            editable={!isProcessing}
          />
        </ScrollView>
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

const styles = StyleSheet.create({
  root: { flex: 1 },
  journalInput: {
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    lineHeight: 24,
    textAlignVertical: 'top',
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

