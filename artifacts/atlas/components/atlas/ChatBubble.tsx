import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';
import type { ChatMessage } from '@/types/atlas';

interface Props {
  message: ChatMessage;
  userName?: string;
}

export function ChatBubble({ message, userName }: Props) {
  const colors = useColors();
  const isAtlas = message.role === 'atlas';

  const timeStr = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit',
  });

  return (
    <View style={[styles.row, isAtlas ? styles.rowLeft : styles.rowRight]}>
      {isAtlas && (
        <View style={[styles.avatar, { backgroundColor: colors.primary }]}>
          <Text style={[styles.avatarText, { color: colors.primaryForeground }]}>A</Text>
        </View>
      )}
      <View style={[
        styles.bubble,
        isAtlas
          ? [styles.bubbleLeft, { backgroundColor: colors.card, borderColor: colors.border }]
          : [styles.bubbleRight, { backgroundColor: colors.primary }],
        { maxWidth: '78%' }
      ]}>
        <Text style={[
          styles.text,
          {
            color: isAtlas ? colors.foreground : colors.primaryForeground,
            fontFamily: 'Inter_400Regular',
          }
        ]}>
          {message.content}
        </Text>
        <Text style={[styles.time, { color: isAtlas ? colors.mutedForeground : colors.primaryForeground + 'AA' }]}>
          {timeStr}
        </Text>
      </View>
      {!isAtlas && (
        <View style={[styles.avatar, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.avatarText, { color: colors.secondaryForeground }]}>
            {(userName?.[0] ?? 'U').toUpperCase()}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 12, gap: 8 },
  rowLeft: { justifyContent: 'flex-start' },
  rowRight: { justifyContent: 'flex-end' },
  avatar: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  avatarText: { fontSize: 12, fontFamily: 'Inter_700Bold' },
  bubble: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
    gap: 4,
  },
  bubbleLeft: { borderTopLeftRadius: 4, borderWidth: StyleSheet.hairlineWidth },
  bubbleRight: { borderTopRightRadius: 4 },
  text: { fontSize: 14, lineHeight: 21 },
  time: { fontSize: 10, fontFamily: 'Inter_400Regular', alignSelf: 'flex-end' },
});
