import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';

interface StatWidgetProps {
  title: string;
  value: string | number;
  subText?: string;
  icon: any;
  color: string;
  colors: any;
  trend?: string;
}

export const StatWidget = ({ title, value, subText, icon: Icon, color, colors, trend }: StatWidgetProps) => (
  <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
    <LinearGradient
      colors={[color + '12', 'transparent']}
      style={StyleSheet.absoluteFill}
      start={{ x: 0, y: 0 }}
      end={{ x: 1, y: 1 }}
    />
    <View style={styles.header}>
      <View style={[styles.iconWrap, { backgroundColor: color + '18' }]}>
        <Icon size={16} color={color} strokeWidth={2.5} />
      </View>
      {trend && (
        <Text style={{ fontSize: 11, color: color, fontFamily: 'Inter_600SemiBold' }}>{trend}</Text>
      )}
    </View>
    <Text style={[styles.cardVal, { color: colors.foreground }]}>{value}</Text>
    <Text style={[styles.cardLabel, { color: colors.mutedForeground }]}>{title}</Text>
    {subText && <Text style={[styles.cardSubLabel, { color: color, opacity: 0.8 }]}>{subText}</Text>}
  </View>
);

const styles = StyleSheet.create({
  card: {
    flex: 1,
    padding: 18,
    borderRadius: 20,
    borderWidth: 1,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
    gap: 2,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardVal: {
    fontSize: 34,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.5,
  },
  cardLabel: {
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    marginTop: 4,
  },
  cardSubLabel: {
    fontSize: 13,
    marginTop: 6,
    fontFamily: 'Inter_600SemiBold',
  }
});
