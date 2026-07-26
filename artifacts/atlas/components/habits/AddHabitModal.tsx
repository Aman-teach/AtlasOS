import React, { useState } from 'react';
import { View, Text, StyleSheet, Modal, Pressable, TextInput, ScrollView, ActivityIndicator } from 'react-native';
import { X } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';

interface AddHabitModalProps {
  visible: boolean;
  onClose: () => void;
}

export function AddHabitModal({ visible, onClose }: AddHabitModalProps) {
  const colors = useColors();
  const { addHabit, lifeAreas } = useAtlas();
  
  const [habitName, setHabitName] = useState('');
  const [description, setDescription] = useState('');
  const [lifeAreaId, setLifeAreaId] = useState('');
  const [habitType, setHabitType] = useState<'build' | 'quit'>('build');
  const [loading, setLoading] = useState(false);
  const [selectedColor, setSelectedColor] = useState(colors.primary);

  // New configuration options
  const [targetValue, setTargetValue] = useState('1');
  const [freqType, setFreqType] = useState<'daily' | 'specific'>('daily');
  const [selectedDays, setSelectedDays] = useState<string[]>(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);

  const predefinedColors = [
    '#3B82F6', // Electric Blue
    '#10B981', // Emerald Green
    '#F59E0B', // Sunset Amber
    '#EC4899', // Hot Pink
    '#8B5CF6', // Royal Violet
    '#EF4444', // Crimson Red
    '#06B6D4', // Cool Cyan
    '#EAB308', // Sunflower Yellow
    '#64748B', // Slate Gray
  ];

  const themeColor = habitType === 'quit' ? (colors.destructive || '#FF3B30') : colors.primary;

  const handleSave = async () => {
    if (!habitName.trim()) return;
    setLoading(true);
    
    const finalFreq = freqType === 'daily' ? 'Daily' : selectedDays.join(', ');
    
    try {
      await addHabit({
        habitName: habitName.trim(),
        description: description.trim() || undefined,
        frequency: finalFreq,
        durationMinutes: parseInt(targetValue) || 1,
        habitType,
        Color: selectedColor,
        lifeAreaId: lifeAreaId || undefined,
      });
      setHabitName('');
      setDescription('');
      setLifeAreaId('');
      setTargetValue('1');
      setFreqType('daily');
      setSelectedDays(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']);
      onClose();
    } catch (e: any) {
      console.error(e);
      alert('Failed to create habit: ' + (e.message || JSON.stringify(e)));
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      animationType="fade"
      transparent
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <View style={[styles.modalContent, { backgroundColor: colors.background, borderColor: colors.border }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.foreground }]}>New Habit</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <X size={24} color={colors.foreground} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={styles.content}>
          <Text style={[styles.label, { color: colors.foreground }]}>Habit Name</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
            placeholder="e.g. Read 10 pages"
            placeholderTextColor={colors.mutedForeground}
            value={habitName}
            onChangeText={setHabitName}
            autoFocus
          />

          <View style={styles.typeSelector}>
            <Pressable
              onPress={() => setHabitType('build')}
              style={[
                styles.typeBtn,
                habitType === 'build' ? { backgroundColor: colors.primary, borderColor: colors.primary } : { backgroundColor: colors.card, borderColor: colors.border }
              ]}
            >
              <Text style={{ color: habitType === 'build' ? colors.primaryForeground : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Build</Text>
            </Pressable>
            <Pressable
              onPress={() => setHabitType('quit')}
              style={[
                styles.typeBtn,
                habitType === 'quit' ? { backgroundColor: colors.destructive || '#FF3B30', borderColor: colors.destructive || '#FF3B30' } : { backgroundColor: colors.card, borderColor: colors.border }
              ]}
            >
              <Text style={{ color: habitType === 'quit' ? '#FFF' : colors.foreground, fontFamily: 'Inter_600SemiBold' }}>Quit</Text>
            </Pressable>
          </View>

          <Text style={[styles.label, { color: colors.foreground, marginTop: 20 }]}>Description</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
            placeholder="e.g. Focus on non-fiction"
            placeholderTextColor={colors.mutedForeground}
            value={description}
            onChangeText={setDescription}
          />

          {habitType !== 'quit' && (
            <>
              <Text style={[styles.label, { color: colors.foreground, marginTop: 20 }]}>Daily Target Amount (Number)</Text>
              <TextInput
                style={[styles.input, { backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
                placeholder="e.g. 1"
                placeholderTextColor={colors.mutedForeground}
                value={targetValue}
                onChangeText={setTargetValue}
                keyboardType="numeric"
              />
            </>
          )}

          <Text style={[styles.label, { color: colors.foreground, marginTop: 20 }]}>Frequency Schedule</Text>
          <View style={styles.freqTypeRow}>
            <Pressable 
              style={[styles.freqTypeBtn, freqType === 'daily' ? { backgroundColor: themeColor, borderColor: themeColor } : { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => setFreqType('daily')}
            >
              <Text style={[styles.freqTypeText, { color: freqType === 'daily' ? '#FFF' : colors.foreground }]}>Everyday</Text>
            </Pressable>
            <Pressable 
              style={[styles.freqTypeBtn, freqType === 'specific' ? { backgroundColor: themeColor, borderColor: themeColor } : { backgroundColor: colors.card, borderColor: colors.border }]}
              onPress={() => setFreqType('specific')}
            >
              <Text style={[styles.freqTypeText, { color: freqType === 'specific' ? '#FFF' : colors.foreground }]}>Specific Days</Text>
            </Pressable>
          </View>

          {freqType === 'specific' && (
            <View style={styles.daysSelectorRow}>
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(day => {
                const isSelected = selectedDays.includes(day);
                return (
                  <Pressable
                    key={day}
                    style={[
                      styles.daySelectBtn,
                      isSelected ? { backgroundColor: themeColor + '20', borderColor: themeColor } : { backgroundColor: colors.card, borderColor: colors.border }
                    ]}
                    onPress={() => {
                      if (isSelected) {
                        setSelectedDays(prev => prev.filter(d => d !== day));
                      } else {
                        setSelectedDays(prev => [...prev, day]);
                      }
                    }}
                  >
                    <Text style={[styles.daySelectText, { color: isSelected ? themeColor : colors.mutedForeground }]}>
                      {day.charAt(0)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          )}

          <Text style={[styles.label, { color: colors.foreground, marginTop: 20 }]}>Color Theme</Text>
          <View style={styles.colorRow}>
            {predefinedColors.map(c => {
              const isSelected = selectedColor === c;
              return (
                <Pressable
                  key={c}
                  onPress={() => setSelectedColor(c)}
                  style={[
                    styles.colorCircle,
                    { backgroundColor: c },
                    isSelected && { borderWidth: 3, borderColor: colors.card, shadowColor: c, shadowOpacity: 0.4, shadowRadius: 6, elevation: 4 }
                  ]}
                />
              );
            })}
          </View>

          <Text style={[styles.label, { color: colors.foreground, marginTop: 20 }]}>Link to Life Area</Text>
          <View style={styles.areaRow}>
            <Pressable
              onPress={() => setLifeAreaId('')}
              style={[
                styles.areaChip, 
                { backgroundColor: !lifeAreaId ? themeColor : colors.card, borderColor: colors.border }
              ]}
            >
              <Text style={{ color: !lifeAreaId ? '#FFF' : colors.foreground, fontSize: 13 }}>None</Text>
            </Pressable>
            {lifeAreas.map(la => (
              <Pressable
                key={la.id}
                onPress={() => setLifeAreaId(la.id)}
                style={[
                  styles.areaChip, 
                  { backgroundColor: lifeAreaId === la.id ? themeColor : colors.card, borderColor: colors.border }
                ]}
              >
                <Text style={{ color: lifeAreaId === la.id ? '#FFF' : colors.foreground, fontSize: 13 }}>
                  {la.name}
                </Text>
              </Pressable>
            ))}
          </View>

          <Pressable
            onPress={handleSave}
            disabled={!habitName.trim() || loading}
            style={[
              styles.saveBtn,
              { backgroundColor: !habitName.trim() || loading ? colors.mutedForeground : themeColor, marginTop: 40 }
            ]}
          >
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <Text style={[styles.saveText, { color: '#FFF' }]}>Create Habit</Text>
            )}
          </Pressable>
        </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'center', alignItems: 'center', padding: 24 },
  modalContent: { width: '100%', maxWidth: 600, maxHeight: '90%', borderRadius: 24, borderWidth: 1, overflow: 'hidden', shadowColor: '#000', shadowOffset: { width: 0, height: 20 }, shadowOpacity: 0.15, shadowRadius: 40, elevation: 10 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 24,
    borderBottomWidth: 1,
  },
  title: { fontSize: 22, fontFamily: 'Inter_700Bold' },
  content: { padding: 24 },
  label: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  input: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 16,
    fontSize: 16,
    fontFamily: 'Inter_500Medium',
  },
  colorRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  colorCircle: { width: 36, height: 36, borderRadius: 18 },
  areaRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  areaChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 16,
    borderWidth: 1,
  },
  saveBtn: {
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
  },
  saveText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
  typeSelector: {
    flexDirection: 'row',
    marginTop: 20,
    gap: 12,
  },
  typeBtn: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  freqTypeRow: {
    flexDirection: 'row',
    gap: 12,
  },
  freqTypeBtn: {
    flex: 1,
    paddingVertical: 16,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
  },
  freqTypeText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  daysSelectorRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginTop: 12,
  },
  daySelectBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  daySelectText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  }
});
