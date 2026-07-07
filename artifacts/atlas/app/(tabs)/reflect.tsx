import React, { useState, useEffect } from 'react';
import {
  View, Text, ScrollView, TextInput, Pressable, StyleSheet,
  Platform, ActivityIndicator, Alert,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import * as Haptics from 'expo-haptics';
import { KeyboardAvoidingView } from 'react-native-keyboard-controller';

const TAB_BAR_HEIGHT = 80;

const MOODS = [
  { value: 1, icon: 'sad-outline', label: 'Rough' },
  { value: 2, icon: 'sad-outline', label: 'Low' },
  { value: 3, icon: 'happy-outline', label: 'Okay' },
  { value: 4, icon: 'happy-outline', label: 'Good' },
  { value: 5, icon: 'heart-outline', label: 'Great' },
] as const;

export default function ReflectScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { tasks, memories, saveJournalEntry, fetchDailyBrief } = useAtlas();

  const today = new Date().toISOString().slice(0, 10);
  const [journalText, setJournalText] = useState('');
  const [mood, setMood] = useState<number | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [recap, setRecap] = useState('');
  const [recapLoading, setRecapLoading] = useState(true);

  const topPad = Platform.OS === 'web' ? 67 : insets.top;

  const doneToday = tasks.filter(t => {
    if (!t.completedAt) return false;
    return t.completedAt.startsWith(today);
  });

  useEffect(() => {
    loadRecap();
  }, [doneToday.length]);

  const loadRecap = async () => {
    setRecapLoading(true);
    try {
      const brief = await fetchDailyBrief();
      setRecap(brief);
    } catch {
      setRecap(`You completed ${doneToday.length} task${doneToday.length !== 1 ? 's' : ''} today.`);
    } finally {
      setRecapLoading(false);
    }
  };

  const handleSave = async () => {
    if (!journalText.trim()) {
      Alert.alert('Empty journal', 'Write something — even a few words about today.');
      return;
    }
    setIsSaving(true);
    try {
      await saveJournalEntry({
        date: today,
        content: journalText.trim(),
        mood: mood ?? undefined,
        linkedMemoryIds: [],
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      setSaved(true);
    } finally {
      setIsSaving(false);
    }
  };

  const hour = new Date().getHours();
  const greeting = hour < 17 ? 'Reflect on today' : hour < 21 ? 'Daily close' : 'End of day';

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }} keyboardVerticalOffset={TAB_BAR_HEIGHT}>
        <ScrollView
          contentContainerStyle={{
            paddingTop: topPad + 16,
            paddingBottom: TAB_BAR_HEIGHT + insets.bottom + 20,
            paddingHorizontal: 16,
            gap: 22,
          }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header */}
          <View style={styles.header}>
            <Text style={[styles.title, { color: colors.foreground, fontFamily: 'Inter_700Bold' }]}>
              {greeting}
            </Text>
            <Text style={[styles.date, { color: colors.mutedForeground }]}>
              {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
            </Text>
          </View>

          {/* Atlas Recap */}
          <View style={[styles.recapCard, { backgroundColor: colors.mindColor + '12', borderColor: colors.mindColor + '30' }]}>
            <View style={styles.recapHeader}>
              <View style={[styles.atlasAvatar, { backgroundColor: colors.mindColor }]}>
                <Text style={[styles.atlasAvatarText, { color: '#fff' }]}>A</Text>
              </View>
              <Text style={[styles.recapLabel, { color: colors.mindColor, fontFamily: 'Inter_600SemiBold' }]}>
                Today in review
              </Text>
            </View>
            {recapLoading
              ? <ActivityIndicator color={colors.mindColor} style={{ alignSelf: 'flex-start' }} />
              : <Text style={[styles.recapText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]}>
                  {recap}
                </Text>
            }
          </View>

          {/* Done today */}
          {doneToday.length > 0 && (
            <View style={styles.section}>
              <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
                Completed today
              </Text>
              <View style={styles.doneList}>
                {doneToday.map(task => (
                  <View key={task.id} style={[styles.doneItem, { backgroundColor: colors.craftColor + '12', borderColor: colors.craftColor + '25' }]}>
                    <Ionicons name="checkmark-circle" size={15} color={colors.craftColor} />
                    <Text style={[styles.doneText, { color: colors.foreground, fontFamily: 'Inter_400Regular' }]} numberOfLines={1}>
                      {task.title}
                    </Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          {/* Mood */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              How did today feel?
            </Text>
            <View style={styles.moodRow}>
              {MOODS.map(m => (
                <Pressable
                  key={m.value}
                  onPress={() => {
                    setMood(m.value);
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  }}
                  style={[styles.moodBtn, {
                    backgroundColor: mood === m.value ? colors.primary + '18' : colors.card,
                    borderColor: mood === m.value ? colors.primary : colors.border,
                  }]}
                >
                  <Ionicons
                    name={m.icon as Parameters<typeof Ionicons>[0]['name']}
                    size={22}
                    color={mood === m.value ? colors.primary : colors.mutedForeground}
                  />
                  <Text style={[styles.moodLabel, { color: mood === m.value ? colors.primary : colors.mutedForeground }]}>
                    {m.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>

          {/* Journal */}
          <View style={styles.section}>
            <Text style={[styles.sectionLabel, { color: colors.mutedForeground }]}>
              Your words
            </Text>
            <TextInput
              value={journalText}
              onChangeText={setJournalText}
              placeholder="What happened today? What's on your mind?"
              placeholderTextColor={colors.mutedForeground}
              multiline
              editable={!saved}
              style={[styles.journalInput, {
                backgroundColor: colors.card,
                borderColor: colors.border,
                color: colors.foreground,
                fontFamily: 'Inter_400Regular',
              }]}
            />
          </View>

          {/* Save */}
          {saved ? (
            <View style={[styles.savedState, { backgroundColor: colors.craftColor + '15' }]}>
              <Ionicons name="checkmark-circle" size={20} color={colors.craftColor} />
              <Text style={[styles.savedText, { color: colors.craftColor, fontFamily: 'Inter_600SemiBold' }]}>
                Journal saved. Good work today.
              </Text>
            </View>
          ) : (
            <Pressable
              onPress={handleSave}
              disabled={isSaving}
              style={[styles.saveBtn, { backgroundColor: colors.primary }]}
            >
              {isSaving
                ? <ActivityIndicator color={colors.primaryForeground} />
                : <>
                    <Ionicons name="moon" size={17} color={colors.primaryForeground} />
                    <Text style={[styles.saveBtnText, { color: colors.primaryForeground, fontFamily: 'Inter_600SemiBold' }]}>
                      Close today
                    </Text>
                  </>
              }
            </Pressable>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { gap: 3 },
  title: { fontSize: 24 },
  date: { fontSize: 14, fontFamily: 'Inter_400Regular' },
  recapCard: { borderRadius: 14, borderWidth: 1, padding: 16, gap: 10 },
  recapHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  atlasAvatar: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  atlasAvatarText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  recapLabel: { fontSize: 13, letterSpacing: 0.2 },
  recapText: { fontSize: 14, lineHeight: 22 },
  section: { gap: 10 },
  sectionLabel: { fontSize: 12, fontFamily: 'Inter_600SemiBold', letterSpacing: 0.5, textTransform: 'uppercase' },
  doneList: { gap: 6 },
  doneItem: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 11, paddingVertical: 8, borderRadius: 9, borderWidth: 1 },
  doneText: { fontSize: 14, flex: 1 },
  moodRow: { flexDirection: 'row', gap: 8 },
  moodBtn: { flex: 1, alignItems: 'center', paddingVertical: 12, borderRadius: 11, borderWidth: 1, gap: 4 },
  moodLabel: { fontSize: 10, fontFamily: 'Inter_500Medium' },
  journalInput: {
    minHeight: 140,
    borderRadius: 14,
    borderWidth: 1,
    padding: 14,
    fontSize: 15,
    lineHeight: 24,
    textAlignVertical: 'top',
  },
  savedState: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 14, borderRadius: 12 },
  savedText: { fontSize: 15 },
  saveBtn: { height: 52, borderRadius: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  saveBtnText: { fontSize: 16 },
});
