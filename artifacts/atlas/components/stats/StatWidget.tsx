import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StatWidgetProps {
  title: string;
  value: string | number;
  subText?: string;
  icon: any;
  color: string;
  colors: any;
}

export const StatWidget = ({ title, value, subText, icon: Icon, color, colors }: StatWidgetProps) => (
  <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <View style={styles.header}>
      <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>{title}</Text>
      <Icon size={18} color={color} strokeWidth={2.5} />
    </View>
    <Text style={[styles.cardVal, { color: colors.foreground }]}>{value}</Text>
    {subText && <Text style={[styles.cardSubLabel, { color: colors.mutedForeground }]}>{subText}</Text>}
  </View>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 1,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  cardLabel: {
    fontSize: 11,
    fontFamily: 'Inter_500Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  cardVal: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    marginTop: 8,
  },
  cardSubLabel: {
    fontSize: 10,
    marginTop: 4,
    fontFamily: 'Inter_400Regular',
  }
});
