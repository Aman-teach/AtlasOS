import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, TouchableWithoutFeedback, TextInput } from 'react-native';

interface TimePickerModalProps {
  isVisible: boolean;
  onClose: () => void;
  onSelectTime: (time: string) => void;
  initialTime: string;
  colors: any;
}

export const TimePickerModal = ({
  isVisible,
  onClose,
  onSelectTime,
  initialTime,
  colors,
}: TimePickerModalProps) => {
  const [tempHour, setTempHour] = useState('12');
  const [tempMinute, setTempMinute] = useState('00');
  const [tempAmPm, setTempAmPm] = useState<'AM' | 'PM'>('PM');

  useEffect(() => {
    if (isVisible) {
      if (initialTime) {
        const [hh, mm] = initialTime.split(':');
        const h = parseInt(hh, 10);
        setTempAmPm(h >= 12 ? 'PM' : 'AM');
        setTempHour(String(h % 12 || 12).padStart(2, '0'));
        setTempMinute(mm);
      } else {
        setTempHour('12');
        setTempMinute('00');
        setTempAmPm('PM');
      }
    }
  }, [isVisible, initialTime]);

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
        
        <View style={[styles.modalContent, { backgroundColor: colors.background, alignItems: 'center' }]}>
          <Text style={[styles.modalTitle, { color: colors.foreground }]}>Set Reminder Time</Text>
          
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginVertical: 24 }}>
            <TextInput 
              value={tempHour}
              onChangeText={t => setTempHour(t.replace(/[^0-9]/g, '').slice(0, 2))}
              keyboardType="number-pad"
              style={[styles.input, { width: 60, height: 60, fontSize: 24, textAlign: 'center', backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
              onBlur={() => {
                let val = parseInt(tempHour || '12', 10);
                if (val > 12) val = 12;
                if (val < 1) val = 1;
                setTempHour(String(val).padStart(2, '0'));
              }}
            />
            <Text style={{ fontSize: 24, color: colors.foreground, fontFamily: 'Inter_700Bold' }}>:</Text>
            <TextInput 
              value={tempMinute}
              onChangeText={t => setTempMinute(t.replace(/[^0-9]/g, '').slice(0, 2))}
              keyboardType="number-pad"
              style={[styles.input, { width: 60, height: 60, fontSize: 24, textAlign: 'center', backgroundColor: colors.card, color: colors.foreground, borderColor: colors.border }]}
              onBlur={() => {
                let val = parseInt(tempMinute || '0', 10);
                if (val > 59) val = 59;
                setTempMinute(String(val).padStart(2, '0'));
              }}
            />
            
            <View style={{ marginLeft: 12, gap: 8 }}>
              <Pressable 
                onPress={() => setTempAmPm('AM')}
                style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: tempAmPm === 'AM' ? colors.primary : colors.card, borderWidth: 1, borderColor: tempAmPm === 'AM' ? colors.primary : colors.border }}
              >
                <Text style={{ color: tempAmPm === 'AM' ? '#fff' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>AM</Text>
              </Pressable>
              <Pressable 
                onPress={() => setTempAmPm('PM')}
                style={{ paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, backgroundColor: tempAmPm === 'PM' ? colors.primary : colors.card, borderWidth: 1, borderColor: tempAmPm === 'PM' ? colors.primary : colors.border }}
              >
                <Text style={{ color: tempAmPm === 'PM' ? '#fff' : colors.mutedForeground, fontFamily: 'Inter_600SemiBold', fontSize: 12 }}>PM</Text>
              </Pressable>
            </View>
          </View>

          <View style={[styles.modalActions, { width: '100%' }]}>
            <Pressable 
              style={[styles.modalBtn, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}
              onPress={() => {
                 onSelectTime('');
              }}
            >
              <Text style={[styles.modalBtnText, { color: colors.foreground }]}>Clear</Text>
            </Pressable>
            
            <Pressable 
              style={[styles.modalBtn, { backgroundColor: colors.primary }]}
              onPress={() => {
                let h = parseInt(tempHour || '12', 10);
                if (tempAmPm === 'PM' && h !== 12) h += 12;
                if (tempAmPm === 'AM' && h === 12) h = 0;
                const hh = String(h).padStart(2, '0');
                const mm = String(parseInt(tempMinute || '0', 10)).padStart(2, '0');
                onSelectTime(`${hh}:${mm}`);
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
  input: { 
    height: 46, 
    borderRadius: 11, 
    borderWidth: 1, 
    paddingHorizontal: 14, 
    fontSize: 15 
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
