import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Fonts } from '@/constants/theme';
import { RadarChart } from '@/components/brain/RadarChart';

interface LifeTabProps {
  colors: any;
  dynamicAreas: any[];
  diagnosticText: string;
}

export const LifeTab = ({ colors, dynamicAreas, diagnosticText }: LifeTabProps) => {
  return (
    <View style={styles.tabContent}>
      <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, paddingVertical: 24, paddingHorizontal: 16 }]}>
        <Text style={[styles.sectionTitle, { color: colors.foreground, fontFamily: Fonts.Heading.semiBold, textAlign: 'center', marginBottom: 24 }]}>
          Life Progress
        </Text>
        
        {dynamicAreas.length > 0 ? (
          <>
            <RadarChart areas={dynamicAreas} />
            <Text style={{ color: colors.mutedForeground, textAlign: 'center', fontSize: 13, paddingHorizontal: 16, marginTop: 24, lineHeight: 20 }}>
              {diagnosticText}
            </Text>
          </>
        ) : (
          <Text style={{ color: colors.mutedForeground, textAlign: 'center', paddingVertical: 40 }}>
            No life areas yet — they'll be seeded as you start using the app.
          </Text>
        )}
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  tabContent: {
    gap: 16,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.02,
    shadowRadius: 12,
    elevation: 1,
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: Fonts.Heading.semiBold,
    letterSpacing: 0.2,
  },
});
