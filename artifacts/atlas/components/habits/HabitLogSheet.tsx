import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TextInput, KeyboardAvoidingView, Platform, Dimensions } from 'react-native';
import { X, Check, Calendar, Activity, Edit3 } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { Habit, HabitLog } from '@/types/atlas';
import { Fonts } from '@/constants/theme';
import { useAtlas } from '@/context/AtlasContext';
import { useRouter } from 'expo-router';

interface HabitLogSheetProps {
  habit: Habit | null;
  visible: boolean;
  onClose: () => void;
  dateStr: string; // ISO string 'YYYY-MM-DD'
}

export default function HabitLogSheet({ habit, visible, onClose, dateStr }: HabitLogSheetProps) {
  const colors = useColors();
  const { habitLogs, saveHabitLog } = useAtlas();
  const router = useRouter();

  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');

  // Find existing log for this day
  useEffect(() => {
    if (habit && visible) {
      const existingLog = habitLogs.find(l => l.habitId === habit.id && l.date.split('T')[0] === dateStr && l.completionStatus === 'completed');
      if (existingLog) {
        setValue(existingLog.actualDurationMinutes ? existingLog.actualDurationMinutes.toString() : habit.durationMinutes?.toString() || '1');
        setNotes(existingLog.notes || '');
      } else {
        setValue(habit.durationMinutes?.toString() || '1');
        setNotes('');
      }
    }
  }, [habit, visible, dateStr, habitLogs]);

  if (!habit) return null;

  const isQuit = habit.habitType === 'quit';
  const themeColor = isQuit ? (colors.destructive || '#FF3B30') : (habit.Color || colors.primary);

  const handleSave = async (status: 'completed' | 'missed' = 'completed') => {
    const numValue = parseInt(value) || habit.durationMinutes || 1;
    await saveHabitLog({
      habitId: habit.id,
      date: new Date(dateStr).toISOString(),
      completionStatus: status,
      actualDurationMinutes: status === 'missed' ? 0 : numValue,
      notes: notes,
    });
    onClose();
  };

  const navigateToDetails = () => {
    onClose();
    router.push(`/habit/${habit.id}`);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View style={[styles.sheet, { backgroundColor: colors.background, paddingBottom: 40 }]}>
          
          <View style={styles.header}>
            <View>
              <Text style={[styles.title, { color: colors.foreground }]}>{habit.habitName}</Text>
              <Text style={[styles.date, { color: colors.primary }]}>{new Date(dateStr).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</Text>
            </View>
            <Pressable onPress={onClose} style={styles.closeBtn}>
              <X size={24} color={colors.foreground} />
            </Pressable>
          </View>

          {/* Only show Log Amount for Build habits */}
          {!isQuit && (
            <View style={styles.inputGroup}>
              <View style={styles.labelRow}>
                <Activity size={16} color={colors.mutedForeground} />
                <Text style={[styles.label, { color: colors.mutedForeground }]}>Log Amount {habit.durationMinutes ? `(Target: ${habit.durationMinutes})` : ''}</Text>
              </View>
              <TextInput
                style={[styles.input, { color: colors.foreground, borderColor: colors.border }]}
                value={value}
                onChangeText={setValue}
                keyboardType="numeric"
                placeholder="e.g. 10"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          )}

          <View style={styles.inputGroup}>
            <View style={styles.labelRow}>
              <Edit3 size={16} color={colors.mutedForeground} />
              <Text style={[styles.label, { color: colors.mutedForeground }]}>Add Note</Text>
            </View>
            <TextInput
              style={[styles.input, styles.textArea, { color: colors.foreground, borderColor: colors.border }]}
              value={notes}
              onChangeText={setNotes}
              multiline
              placeholder="How did it go?"
              placeholderTextColor={colors.mutedForeground}
            />
          </View>

          <View style={styles.actions}>
            <Pressable style={[styles.btn, styles.secondaryBtn, { borderColor: colors.border }]} onPress={() => handleSave('missed')}>
              <Text style={[styles.btnText, { color: colors.destructive || '#FF3B30' }]}>
                {isQuit ? 'Relapsed' : 'Missed It'}
              </Text>
            </Pressable>
            
            <Pressable style={[styles.btn, { backgroundColor: themeColor }]} onPress={() => handleSave('completed')}>
              <Check size={20} color="#fff" style={{ marginRight: 8 }} />
              <Text style={[styles.btnText, { color: '#fff' }]}>
                {isQuit ? 'Stayed Clean' : 'Save Log'}
              </Text>
            </Pressable>
          </View>
          
          <Pressable style={styles.detailsBtn} onPress={navigateToDetails}>
             <Text style={[styles.detailsBtnText, { color: colors.mutedForeground }]}>View Full Details</Text>
          </Pressable>

        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  backdrop: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.5)',
  },
  sheet: {
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.1,
    shadowRadius: 12,
    elevation: 20,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 24,
  },
  title: {
    fontSize: 20,
    fontFamily: Fonts.Heading.semiBold,
  },
  date: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    marginTop: 4,
  },
  closeBtn: {
    padding: 8,
    borderRadius: 20,
    backgroundColor: 'rgba(0,0,0,0.05)',
  },
  inputGroup: {
    marginBottom: 20,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 8,
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter_400Regular',
  },
  textArea: {
    height: 100,
    textAlignVertical: 'top',
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  btn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 16,
  },
  secondaryBtn: {
    borderWidth: 1,
    backgroundColor: 'transparent',
  },
  btnText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  detailsBtn: {
    marginTop: 16,
    alignItems: 'center',
    paddingVertical: 12,
  },
  detailsBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
    textDecorationLine: 'underline',
  }
});
