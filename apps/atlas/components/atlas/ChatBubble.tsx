import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Animated, Image } from 'react-native';
import { ChevronDown, ChevronRight, BrainCircuit, Terminal } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import type { ChatMessage } from '@/types/atlas';
import { Fonts } from '@/constants/theme';
import { LinearGradient } from 'expo-linear-gradient';

interface Props {
  message: ChatMessage & { systemLogs?: string[] };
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
    <View style={{ marginBottom: 24 }}>
      <View style={[styles.row, isAtlas ? styles.rowLeft : styles.rowRight]}>
      {isAtlas ? (
        <View style={[styles.bubbleWrapperLeft, { maxWidth: '100%' }]}>
             {thinkContent && <ThinkBlock content={thinkContent} colors={colors} timestamp={message.timestamp} />}
             {displayContent.length > 0 && (
               <AnimatedTypewriter 
                 text={displayContent} 
                 timestamp={message.timestamp}
                 style={[styles.text, { color: colors.foreground, fontFamily: Fonts.Body.regular }]} 
               />
             )}
             {message.systemLogs && message.systemLogs.length > 0 && (
               <SystemLogBlock logs={message.systemLogs} colors={colors} />
             )}
             <Text style={[styles.time, { color: colors.mutedForeground, fontFamily: Fonts.Body.medium, alignSelf: 'flex-start', marginTop: 4, opacity: 0.5 }]}>
               {timeStr}
             </Text>
        </View>
      ) : (
        <View style={[
          styles.bubble,
          styles.bubbleRight, 
          { backgroundColor: colors.border + '50' }
        ]}>
          <Text style={[styles.text, { color: colors.foreground, fontFamily: Fonts.Body.regular }]}>
            {message.content}
          </Text>
        </View>
      )}
      </View>
      <View style={{ height: 1, backgroundColor: colors.border, opacity: 0.4, marginTop: 16 }} />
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

function SystemLogBlock({ logs, colors }: { logs: string[], colors: any }) {
  const [expanded, setExpanded] = useState(false);
  return (
    <View style={{ marginTop: 8, marginBottom: 4 }}>
      <Pressable onPress={() => setExpanded(!expanded)} style={{ flexDirection: 'row', alignItems: 'center', gap: 6, opacity: 0.6, alignSelf: 'flex-start' }}>
        <Terminal size={12} color={colors.destructive} />
        <Text style={{ fontSize: 12, color: colors.destructive, fontFamily: Fonts.Body.medium }}>
          {logs.length} system {logs.length === 1 ? 'log' : 'logs'}
        </Text>
        {expanded ? <ChevronDown size={14} color={colors.destructive} /> : <ChevronRight size={14} color={colors.destructive} />}
      </Pressable>
      {expanded && (
        <View style={{ marginTop: 8, padding: 10, borderRadius: 8, backgroundColor: colors.destructive + '08', borderWidth: 1, borderColor: colors.destructive + '15' }}>
          {logs.map((log, i) => (
            <Text key={i} style={{ color: colors.destructive, opacity: 0.8, fontFamily: Fonts.Body.regular, fontSize: 11, lineHeight: 16, marginBottom: 4 }}>
              • {log}
            </Text>
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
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
    maxWidth: '100%',
    flex: 1,
  },
  bubble: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 4,
  },
  bubbleLeft: {
    width: '100%',
    borderRadius: 20,
    borderBottomLeftRadius: 4,
    borderWidth: 1,
    overflow: 'hidden',
  },
  bubbleRight: { 
    maxWidth: '70%',
    borderRadius: 20,
  },
  text: { fontSize: 18, lineHeight: 28, letterSpacing: 0.2 },
  time: { fontSize: 13, alignSelf: 'flex-end' },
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
