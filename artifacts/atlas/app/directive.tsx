import React, { useEffect, useState } from 'react';
import { View, Text, ScrollView, StyleSheet, Pressable, ActivityIndicator, Platform, KeyboardAvoidingView, useWindowDimensions } from 'react-native';
import { BlurView } from 'expo-blur';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { useColors } from '@/hooks/useColors';
import { useAtlas } from '@/context/AtlasContext';
import { Fonts } from '@/constants/theme';
import type { DailyDirective } from '@/types/atlas';
import { MarkdownRenderer } from '@/components/MarkdownRenderer';

export default function DirectiveScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { dailyDirective, markDirectiveRead, getDirectiveByDate } = useAtlas();

  const [viewDate, setViewDate] = useState<Date>(new Date());
  const [displayedDirective, setDisplayedDirective] = useState<DailyDirective | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    markDirectiveRead();
  }, []);

  useEffect(() => {
    const fetchDate = async () => {
      setLoading(true);
      const dateStr = viewDate.toISOString().split('T')[0];
      const todayStr = new Date().toISOString().split('T')[0];
      
      if (dateStr === todayStr && dailyDirective) {
        setDisplayedDirective(dailyDirective);
      } else {
        const d = await getDirectiveByDate!(dateStr);
        setDisplayedDirective(d);
      }
      setLoading(false);
    };
    fetchDate();
  }, [viewDate, dailyDirective]);

  const changeDate = (days: number) => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
    const newDate = new Date(viewDate);
    newDate.setDate(newDate.getDate() + days);
    // Don't allow going into the future
    if (newDate > new Date()) return;
    setViewDate(newDate);
  };

  const renderBulletPoint = (text: string) => {
    const parts = text.split('. ');
    if (parts.length > 1) {
      return (
        <View style={styles.bulletRow}>
          <View style={[styles.bulletDot, { backgroundColor: colors.foreground }]} />
          <Text style={{ flex: 1, color: colors.foreground, fontFamily: Fonts.Body.regular, fontSize: 14, lineHeight: 22 }}>
            <Text style={{ fontFamily: Fonts.Body.semiBold }}>{parts[0]}. </Text>
            {parts.slice(1).join('. ')}
          </Text>
        </View>
      );
    }
    return (
      <View style={styles.bulletRow}>
        <View style={[styles.bulletDot, { backgroundColor: colors.foreground }]} />
        <Text style={{ flex: 1, color: colors.foreground, fontFamily: Fonts.Body.regular, fontSize: 14, lineHeight: 22 }}>
          {text}
        </Text>
      </View>
    );
  };

  const renderCard = (title: string, content: string | string[] | undefined, bgLight: string, borderDark: string, titleColor: string) => {
    if (!content || (Array.isArray(content) && content.length === 0)) return null;

    return (
      <View style={[styles.card, { backgroundColor: bgLight, borderColor: borderDark }]}>
        <Text style={[styles.cardTitle, { color: titleColor }]}>{title}</Text>
        {Array.isArray(content) ? (
          <View style={styles.cardContent}>
            {content.map((item, i) => <React.Fragment key={i}>{renderBulletPoint(item)}</React.Fragment>)}
          </View>
        ) : (
          <Text style={[styles.cardText, { color: colors.foreground }]}>{content}</Text>
        )}
      </View>
    );
  };

  const { width: windowWidth } = useWindowDimensions();
  const isWide = windowWidth > 750;

  const content = (
    <View style={[styles.root, { backgroundColor: Platform.OS === 'web' && isWide ? 'transparent' : colors.background }]}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'web' && isWide ? 24 : insets.top + 16 }]}>
        <Pressable onPress={() => router.back()} hitSlop={10} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color={colors.primary} />
        </Pressable>
        <Text style={[styles.headerTitle, { color: colors.primary }]}>Daily Directive</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView 
        contentContainerStyle={{ paddingBottom: insets.bottom + 40, paddingHorizontal: 20, paddingTop: 16 }}
        showsVerticalScrollIndicator={false}
      >
        <View style={{ height: 1, backgroundColor: colors.border, marginBottom: 16, marginHorizontal: -20 }} />
        <View style={styles.dateHeader}>
          <Pressable onPress={() => changeDate(-1)} hitSlop={10}>
            <Ionicons name="chevron-back" size={20} color={colors.mutedForeground} />
          </Pressable>
          <View style={styles.dateCenter}>
            <Ionicons name="calendar-outline" size={16} color={colors.primary} />
            <Text style={[styles.dateText, { color: colors.primary }]}>
              {viewDate.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' })}
            </Text>
          </View>
          <Pressable 
            onPress={() => changeDate(1)} 
            hitSlop={10} 
            disabled={viewDate.toISOString().split('T')[0] === new Date().toISOString().split('T')[0]}
            style={{ opacity: viewDate.toISOString().split('T')[0] === new Date().toISOString().split('T')[0] ? 0.3 : 1 }}
          >
            <Ionicons name="chevron-forward" size={20} color={colors.mutedForeground} />
          </Pressable>
        </View>

        {loading ? (
          <ActivityIndicator color={colors.primary} style={{ marginTop: 40 }} />
        ) : !displayedDirective ? (
          <View style={{ alignItems: 'center', marginTop: 40, paddingHorizontal: 20 }}>
            <Ionicons name="document-text-outline" size={48} color={colors.border} style={{ marginBottom: 16 }} />
            <Text style={{ color: colors.foreground, fontFamily: Fonts.Heading.semiBold, fontSize: 18, marginBottom: 8 }}>No Digest Recorded</Text>
            <Text style={{ color: colors.mutedForeground, fontFamily: Fonts.Body.regular, textAlign: 'center', lineHeight: 22 }}>
              There is no daily digest history saved for {viewDate.toLocaleDateString()}. Future digests will be saved here automatically!
            </Text>
          </View>
        ) : (
          <View style={styles.cardsContainer}>
            {renderCard('Good Morning', displayedDirective.goodMorning || displayedDirective.directive, '#F0F4FA', '#D9E2F2', '#1E4C7A')}
            {renderCard('Week Ahead — North Star', displayedDirective.weekAhead, '#F0F4FA', '#D9E2F2', '#1E4C7A')}
            {renderCard('Top Things to Do Today', displayedDirective.topThingsToDo, '#F7F7F7', '#E5E5E5', '#333333')}
            {renderCard('Big Rocks & Risks (This Week)', displayedDirective.bigRocksAndRisks, '#FFF0F0', '#F2D9D9', '#8C2B2B')}
            {renderCard('Relationships & Energy — Tiny Wins', displayedDirective.relationshipsAndEnergy, '#F7F0FA', '#EAD9F2', '#613B7A')}
            {renderCard('Memorable Moments', displayedDirective.memorableMoments || displayedDirective.patterns, '#F0FAF0', '#D9F2D9', '#2B7A2B')}
          </View>
        )}
      </ScrollView>
    </View>
  );

  return (
    <KeyboardAvoidingView 
      style={{ flex: 1 }} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      {Platform.OS === 'web' && isWide ? (
        <BlurView intensity={80} tint="dark" style={StyleSheet.absoluteFill}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => router.back()} />
          <View style={{ flex: 1, alignItems: 'center', paddingTop: 60 }} pointerEvents="box-none">
            <View style={{ 
              width: 750, 
              maxHeight: '85%',
              backgroundColor: colors.background, 
              borderRadius: 24, 
              overflow: 'hidden',
              borderWidth: 1,
              borderColor: colors.border,
              shadowColor: '#000',
              shadowOffset: { width: 0, height: 20 },
              shadowOpacity: 0.15,
              shadowRadius: 40,
              elevation: 10
            }}>
              {content}
            </View>
          </View>
        </BlurView>
      ) : content}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  headerTitle: {
    fontSize: 24,
    fontFamily: Fonts.Heading.semiBold,
  },
  backBtn: { width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
  dateHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 24,
    paddingHorizontal: 12,
  },
  dateCenter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dateText: {
    fontSize: 15,
    fontFamily: Fonts.Body.semiBold,
  },
  cardsContainer: {
    gap: 16,
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 16,
  },
  cardTitle: {
    fontSize: 17,
    fontFamily: Fonts.Heading.semiBold,
    marginBottom: 12,
  },
  cardContent: {
    gap: 12,
  },
  cardText: {
    fontSize: 14,
    fontFamily: Fonts.Body.regular,
    lineHeight: 22,
  },
  bulletRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 2,
  },
  bulletDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    marginTop: 8,
    opacity: 0.7,
  }
});
