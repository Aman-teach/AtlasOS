import React, { useEffect } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';

export default function DirectiveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { dailyDirective, markDirectiveRead } = useAtlas();

  useEffect(() => {
    markDirectiveRead();
  }, []);

  if (!dailyDirective) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, paddingTop: insets.top, paddingHorizontal: 16 }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.foreground} />
        </Pressable>
        <Text style={{ color: colors.foreground, marginTop: 40 }}>No directive available for today.</Text>
      </View>
    );
  }

  return (
    <ScrollView 
      style={[styles.root, { backgroundColor: colors.background }]}
      contentContainerStyle={{ paddingTop: insets.top + 16, paddingBottom: insets.bottom + 40, paddingHorizontal: 20 }}
    >
      <Pressable onPress={() => router.back()} style={styles.backBtn}>
        <Ionicons name="arrow-back" size={24} color={colors.mutedForeground} />
      </Pressable>

      <View style={{ marginTop: 24, marginBottom: 40 }}>
        <Text style={{ color: colors.primary, fontFamily: 'Inter_700Bold', fontSize: 13, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8 }}>
          Atlas Daily Directive
        </Text>
        <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 14 }}>
          {new Date(dailyDirective.date).toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}
        </Text>
      </View>

      <View style={{ marginBottom: 48 }}>
        <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 26, lineHeight: 34 }}>
          {dailyDirective.directive}
        </Text>
      </View>

      {dailyDirective.patterns && dailyDirective.patterns.length > 0 && (
        <View style={{ gap: 16 }}>
          <Text style={{ color: colors.foreground, fontFamily: 'Inter_600SemiBold', fontSize: 18, marginBottom: 4 }}>
            Identified Patterns
          </Text>
          {dailyDirective.patterns.map((p, i) => (
            <View key={i} style={{ 
              backgroundColor: colors.card, 
              padding: 16, 
              borderRadius: 12,
              borderWidth: StyleSheet.hairlineWidth,
              borderColor: colors.border
            }}>
              <Text style={{ color: colors.mutedForeground, fontFamily: 'Inter_400Regular', fontSize: 15, lineHeight: 22 }}>
                {p}
              </Text>
            </View>
          ))}
        </View>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  backBtn: { width: 40, height: 40, justifyContent: 'center' }
});
