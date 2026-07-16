import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, TouchableWithoutFeedback } from 'react-native';
import { Calendar, DateData } from 'react-native-calendars';
import { Ionicons } from '@expo/vector-icons';

interface DatePickerModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSelectDate: (date: string) => void;
  initialDate: string;
  colors: any;
  todayStr: string;
  tomorrowStr: string;
  in7DaysStr: string;
  getDisplayDate: (dateStr: string) => string;
}

export const DatePickerModal = ({
  isVisible,
  onClose,
  onSelectDate,
  initialDate,
  colors,
  todayStr,
  tomorrowStr,
  in7DaysStr,
  getDisplayDate,
}: DatePickerModalProps) => {
  const [tempDate, setTempDate] = useState(initialDate);

  useEffect(() => {
    if (isVisible) {
      setTempDate(initialDate || todayStr);
    }
  }, [isVisible, initialDate, todayStr]);

  return (
    <Modal
      visible={isVisible}
      transparent={true}
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.modalOverlay}>
        <TouchableWithoutFeedback onPress={onClose}>
          <View style={StyleSheet.absoluteFill} />
        </TouchableWithoutFeedback>
        
        <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Due Date</Text>
          <Text style={[styles.modalSubtitle, { color: colors.mutedForeground }]}>
            {getDisplayDate(tempDate)}
          </Text>
          
          <View style={styles.quickSelectRow}>
            <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(todayStr)}>
              <View style={[styles.quickSelectIcon, { backgroundColor: colors.healthColor }]}>
                <Ionicons name="sunny-outline" size={24} color="#fff" />
              </View>
              <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Today</Text>
            </Pressable>
            
            <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(tomorrowStr)}>
              <View style={[styles.quickSelectIcon, { backgroundColor: colors.craftColor }]}>
                <Ionicons name="partly-sunny-outline" size={24} color="#fff" />
              </View>
              <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Tomorrow</Text>
            </Pressable>
            
            <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate(in7DaysStr)}>
              <View style={[styles.quickSelectIcon, { backgroundColor: '#3498DB' }]}>
                <Ionicons name="calendar-outline" size={24} color="#fff" />
              </View>
              <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>In 7 Days</Text>
            </Pressable>
            
            <Pressable style={styles.quickSelectBtn} onPress={() => setTempDate('someday')}>
              <View style={[styles.quickSelectIcon, { backgroundColor: '#9B59B6' }]}>
                <Ionicons name="cube-outline" size={24} color="#fff" />
              </View>
              <Text style={[styles.quickSelectLabel, { color: colors.foreground }]}>Someday</Text>
            </Pressable>
          </View>

          <View style={{ marginHorizontal: -16 }}>
            <Calendar
              current={tempDate !== 'someday' ? tempDate : todayStr}
              onDayPress={(day: DateData) => setTempDate(day.dateString)}
              markedDates={tempDate && tempDate !== 'someday' ? {
                [tempDate]: { selected: true, selectedColor: colors.primary, selectedTextColor: '#fff' }
              } : {}}
              theme={{
                backgroundColor: colors.background,
                calendarBackground: colors.background,
                textSectionTitleColor: colors.mutedForeground,
                selectedDayBackgroundColor: colors.primary,
                selectedDayTextColor: colors.primaryForeground,
                todayTextColor: colors.primary,
                dayTextColor: colors.foreground,
                textDisabledColor: colors.mutedForeground + '50',
                monthTextColor: colors.foreground,
                arrowColor: colors.primary,
                textDayFontFamily: 'Inter_400Regular',
                textMonthFontFamily: 'Inter_600SemiBold',
                textDayHeaderFontFamily: 'Inter_500Medium',
              }}
            />
          </View>

          <View style={[styles.modalActions, { width: '100%' }]}>
            <Pressable 
              style={[styles.modalBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
              onPress={onClose}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Cancel</Text>
            </Pressable>
            
            <Pressable 
              style={[styles.modalBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                onSelectDate(tempDate === 'someday' ? '' : tempDate);
              }}
            >
              <Text style={[styles.modalBtnText, { color: '#fff' }]}>Done</Text>
            </Pressable>
          </View>

        </View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 16,
  },
  modalContent: {
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 10,
    width: '100%',
    maxWidth: 500,
    alignSelf: 'center',
  },
  modalTitle: {
    fontSize: 18,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
    marginBottom: 4,
  },
  modalSubtitle: {
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    marginBottom: 24,
  },
  quickSelectRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  quickSelectBtn: {
    alignItems: 'center',
    flex: 1,
  },
  quickSelectIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },
  quickSelectLabel: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  modalActions: {
    flexDirection: 'row',
    gap: 16,
    marginTop: 16,
  },
  modalBtn: {
    flex: 1,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalBtnText: {
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  }
});
