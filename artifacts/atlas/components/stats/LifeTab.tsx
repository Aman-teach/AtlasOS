import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Fonts } from '@/constants/theme';
import { RadarChart } from '@/components/brain/RadarChart';
import { LinearGradient } from 'expo-linear-gradient';
import { Activity, Zap, TrendingUp } from 'lucide-react-native';

interface LifeTabProps {
  colors: any;
  dynamicAreas: any[];
  diagnosticText: string;
  isDesktop?: boolean;
}

const AREA_COLORS: Record<string, string> = {
  Business: '#6366F1',
  Craft: '#F59E0B',
  Health: '#10B981',
  Mind: '#8B5CF6',
  Learning: '#3B82F6',
};

export const LifeTab = ({ colors, dynamicAreas, diagnosticText, isDesktop }: LifeTabProps) => {

  if (isDesktop && dynamicAreas.length > 0) {
    return (
      <View style={{ gap: 20 }}>
        {/* KPI row: one tile per area */}
        <View style={{ flexDirection: 'row', gap: 14 }}>
          {dynamicAreas.map(area => {
            const color = AREA_COLORS[area.name] ?? colors.primary;
            const momentum = Math.round(area.dynamicMomentum ?? 0);
            return (
              <View key={area.id} style={{ flex: 1, padding: 20, borderRadius: 16, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', gap: 6 }}>
                <LinearGradient colors={[color + '14', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
                <View style={{ width: 34, height: 34, borderRadius: 10, backgroundColor: color + '20', alignItems: 'center', justifyContent: 'center', marginBottom: 8 }}>
                  <TrendingUp size={15} color={color} />
                </View>
                <Text style={{ fontSize: 34, fontFamily: Fonts.Heading.bold, color: colors.foreground, letterSpacing: -0.5 }}>{momentum}%</Text>
                <Text style={{ fontSize: 13, color: colors.mutedForeground, textTransform: 'uppercase', letterSpacing: 0.6, fontFamily: Fonts.Body.medium }}>{area.name}</Text>
                <View style={{ height: 6, borderRadius: 3, backgroundColor: color + '20', overflow: 'hidden', marginTop: 6 }}>
                  <LinearGradient colors={[color, color + '80']} style={{ height: '100%', width: `${momentum}%`, borderRadius: 3 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                </View>
              </View>
            );
          })}
        </View>

        {/* Row 2: Radar (left) + AI diagnosis + momentum bars (right) */}
        <View style={{ flexDirection: 'row', gap: 20, alignItems: 'flex-start' }}>
          {/* Radar chart */}
          <View style={{ flex: 1.2, padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', alignItems: 'center' }}>
            <LinearGradient colors={[colors.primary + '08', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', marginBottom: 20 }}>
              <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: colors.primary + '18', alignItems: 'center', justifyContent: 'center' }}>
                <Activity size={14} color={colors.primary} />
              </View>
              <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground }}>Life Progress Radar</Text>
            </View>
            <RadarChart areas={dynamicAreas} />
          </View>

          {/* Right column: AI diagnosis + bars */}
          <View style={{ flex: 1, gap: 16 }}>
            {/* AI diagnosis card */}
            <View style={{ padding: 22, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.primary + '25', overflow: 'hidden' }}>
              <LinearGradient colors={[colors.primary + '08', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} />
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 }}>
                <View style={{ width: 30, height: 30, borderRadius: 9, backgroundColor: colors.primary + '18', alignItems: 'center', justifyContent: 'center' }}>
                  <Zap size={14} color={colors.primary} />
                </View>
                <Text style={{ fontSize: 15, fontFamily: Fonts.Body.semiBold, color: colors.primary, textTransform: 'uppercase', letterSpacing: 0.8 }}>AI Life Diagnosis</Text>
              </View>
              <Text style={{ color: colors.foreground, fontSize: 16, fontFamily: Fonts.Body.regular, lineHeight: 24 }}>{diagnosticText}</Text>
            </View>

            {/* Momentum bars */}
            <View style={{ padding: 22, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
              <Text style={{ fontSize: 17, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 18 }}>Area Momentum</Text>
              {dynamicAreas.map(area => {
                const color = AREA_COLORS[area.name] ?? colors.primary;
                const momentum = Math.round(area.dynamicMomentum ?? 0);
                return (
                  <View key={area.id} style={{ gap: 6, marginBottom: 16 }}>
                    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                        <Text style={{ color: colors.foreground, fontSize: 15, fontFamily: Fonts.Body.medium }}>{area.name}</Text>
                      </View>
                      <Text style={{ color, fontSize: 15, fontFamily: Fonts.Body.bold }}>{momentum}%</Text>
                    </View>
                    <View style={{ height: 8, borderRadius: 4, backgroundColor: color + '20', overflow: 'hidden' }}>
                      <LinearGradient colors={[color, color + '70']} style={{ height: '100%', width: `${momentum}%`, borderRadius: 4 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                    </View>
                  </View>
                );
              })}
            </View>
          </View>
        </View>
      </View>
    );
  }

  // Mobile / no data fallback
  return (
    <View style={{ gap: 14 }}>
      <View style={{ padding: 24, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, overflow: 'hidden', alignItems: 'center' }}>
        <LinearGradient colors={[colors.primary + '08', 'transparent']} style={StyleSheet.absoluteFill} start={{ x: 0.5, y: 0 }} end={{ x: 0.5, y: 1 }} />
        <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, alignSelf: 'flex-start', marginBottom: 20 }}>Life Progress Radar</Text>
        {dynamicAreas.length > 0 ? (
          <>
            <RadarChart areas={dynamicAreas} />
            <View style={{ marginTop: 16, backgroundColor: colors.primary + '08', borderRadius: 12, padding: 12, borderWidth: 1, borderColor: colors.primary + '20', flexDirection: 'row', alignItems: 'flex-start', gap: 8, width: '100%' }}>
              <Zap size={13} color={colors.primary} style={{ marginTop: 2 }} />
              <Text style={{ color: colors.foreground, fontSize: 13, lineHeight: 20, flex: 1 }}>{diagnosticText}</Text>
            </View>
          </>
        ) : (
          <Text style={{ color: colors.mutedForeground, textAlign: 'center', paddingVertical: 32, fontSize: 14 }}>No life areas yet — they'll appear as you use the app.</Text>
        )}
      </View>
      {dynamicAreas.length > 0 && (
        <View style={{ padding: 20, borderRadius: 18, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border }}>
          <Text style={{ fontSize: 15, fontFamily: Fonts.Heading.semiBold, color: colors.foreground, marginBottom: 18 }}>Area Momentum</Text>
          {dynamicAreas.map(area => {
            const color = AREA_COLORS[area.name] ?? colors.primary;
            const momentum = Math.round(area.dynamicMomentum ?? 0);
            return (
              <View key={area.id} style={{ gap: 6, marginBottom: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
                    <Text style={{ color: colors.foreground, fontSize: 13, fontFamily: Fonts.Body.medium }}>{area.name}</Text>
                  </View>
                  <Text style={{ color, fontSize: 13, fontFamily: Fonts.Body.bold }}>{momentum}%</Text>
                </View>
                <View style={{ height: 7, borderRadius: 4, backgroundColor: color + '20', overflow: 'hidden' }}>
                  <LinearGradient colors={[color, color + '70']} style={{ height: '100%', width: `${momentum}%`, borderRadius: 4 }} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
};
