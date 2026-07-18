import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Image } from 'react-native';
import { ChevronDown, ChevronRight, BrainCircuit } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import type { ChatMessage } from '@/types/atlas';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  message: ChatMessage;
  userName?: string;
}

export const ChatBubble = React.memo(function ChatBubble({ message, userName }: Props) {
  const colors = useColors();
  const isAtlas = message.role === 'atlas';

  const timeStr = new Date(message.timestamp).toLocaleTimeString([], {
    hour: '2-digit', minute: '2-digit',
  });

  let displayContent = message.content;
  let thinkContent = null;
  const thinkMatch = displayContent.match(/<think>([\s\S]*?)(?:<\/think>|$)/);
  if (thinkMatch) {
    thinkContent = thinkMatch[1].trim();
    displayContent = displayContent.replace(/<think>[\s\S]*?(?:<\/think>|$)/, '').trim();
  }

  return (
    <View style={[styles.row, isAtlas ? styles.rowLeft : styles.rowRight]}>
      {isAtlas && (
        <View style={styles.avatar}>
          <Image source={require('@/assets/images/icon.png')} style={{ width: '100%', height: '100%', borderRadius: 10 }} resizeMode="cover" />
        </View>
      )}
      
      {isAtlas ? (
        <View style={styles.bubbleWrapperLeft}>
           <LinearGradient colors={[colors.primary + '15', colors.primary + '03']} style={[styles.bubble, styles.bubbleLeft]}>
             {thinkContent && <ThinkBlock content={thinkContent} colors={colors} timestamp={message.timestamp} />}
             {displayContent.length > 0 && (
               <AnimatedTypewriter 
                 text={displayContent} 
                 timestamp={message.timestamp}
                 style={[styles.text, { color: colors.foreground, fontFamily: Fonts.Body.regular }]} 
               />
             )}
             <Text style={[styles.time, { color: colors.mutedForeground, fontFamily: Fonts.Body.medium }]}>
               {timeStr}
             </Text>
           </LinearGradient>
        </View>
      ) : (
        <View style={[
          styles.bubble,
          styles.bubbleRight, 
          { backgroundColor: colors.primary, shadowColor: colors.primary }
        ]}>
          <Text style={[styles.text, { color: colors.primaryForeground, fontFamily: Fonts.Body.regular }]}>
            {message.content}
          </Text>
          <Text style={[styles.time, { color: colors.primaryForeground + 'CC', fontFamily: Fonts.Body.medium }]}>
            {timeStr}
          </Text>
        </View>
      )}

      {!isAtlas && (
        <View style={[styles.avatar, { backgroundColor: colors.secondary }]}>
          <Text style={[styles.avatarText, { color: colors.secondaryForeground, fontFamily: Fonts.Heading.bold }]}>
            {(userName?.[0] ?? 'U').toUpperCase()}
          </Text>
        </View>
      )}
    </View>
  );
});

function AnimatedTypewriter({ text, timestamp, style }: { text: string, timestamp: string, style: any }) {
  // Only animate if the message is less than 5 seconds old when rendered
  const isRecent = (Date.now() - new Date(timestamp).getTime()) < 5000;
  const [displayed, setDisplayed] = useState(isRecent ? '' : text);

  useEffect(() => {
    if (!isRecent) {
      setDisplayed(text);
      return;
    }
    let i = displayed.length;
    const timer = setInterval(() => {
      if (i < text.length) {
        // Type faster for longer texts so it doesn't take forever, but looks smooth
        i += Math.max(1, Math.ceil((text.length - i) / 20));
        setDisplayed(text.slice(0, i));
      } else {
        clearInterval(timer);
      }
    }, 16); // ~60fps smooth reveal

    return () => clearInterval(timer);
  }, [text, isRecent]);

  return <Text style={style}>{displayed}</Text>;
}

function ThinkBlock({ content, colors, timestamp }: { content: string, colors: any, timestamp: string }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={[styles.thinkBlock, { borderLeftColor: colors.primary + '40' }]}>
      <Pressable onPress={() => setExpanded(!expanded)} style={styles.thinkHeader}>
        <BrainCircuit size={14} color={colors.mutedForeground} />
        <Text style={[styles.thinkTitle, { color: colors.mutedForeground, fontFamily: Fonts.Body.semiBold }]}>Thought Process</Text>
        {expanded ? <ChevronDown size={14} color={colors.mutedForeground} /> : <ChevronRight size={14} color={colors.mutedForeground} />}
      </Pressable>
      {expanded && (
        <Text style={[styles.thinkContent, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>
          {content}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', marginBottom: 16, gap: 10 },
  rowLeft: { justifyContent: 'flex-start' },
  rowRight: { justifyContent: 'flex-end' },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
    overflow: 'hidden',
  },
  avatarText: { fontSize: 13 },
  bubbleWrapperLeft: {
    maxWidth: '78%',
    borderRadius: 20,
    borderBottomLeftRadius: 4,
    overflow: 'hidden',
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 6,
  },
  bubbleLeft: {
    width: '100%',
  },
  bubbleRight: { 
    maxWidth: '78%',
    borderRadius: 20,
    borderBottomRightRadius: 4, 
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 8,
    elevation: 3,
  },
  text: { fontSize: 15, lineHeight: 22 },
  time: { fontSize: 11, alignSelf: 'flex-end' },
  thinkBlock: {
    marginBottom: 8,
    borderLeftWidth: 2,
    paddingLeft: 8,
  },
  thinkHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 4,
  },
  thinkTitle: { fontSize: 13 },
  thinkContent: { fontSize: 14, lineHeight: 20, marginTop: 4, opacity: 0.8 },
});
