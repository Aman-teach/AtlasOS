import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useColors } from '@/hooks/useColors';

interface MarkdownProps {
  content: string;
}

export function MarkdownRenderer({ content }: MarkdownProps) {
  const colors = useColors();

  if (!content) return null;

  // Split by single newlines to handle LLM outputs better
  const lines = content.split('\n');

  return (
    <View style={styles.container}>
      {lines.map((line, index) => {
        const trimmed = line.trim();
        if (!trimmed) return null;

        // Divider
        if (trimmed.match(/^---|^___|^\*\*\*/)) {
          return <View key={index} style={[styles.divider, { borderBottomColor: colors.border }]} />;
        }

        // Header 1
        if (trimmed.startsWith('# ')) {
          return (
            <Text key={index} style={[styles.h1, { color: colors.foreground }]}>
              {parseInlineMarkdown(trimmed.substring(2))}
            </Text>
          );
        }
        // Header 2
        if (trimmed.startsWith('## ')) {
          return (
            <Text key={index} style={[styles.h2, { color: colors.foreground }]}>
              {parseInlineMarkdown(trimmed.substring(3))}
            </Text>
          );
        }
        // Header 3
        if (trimmed.startsWith('### ')) {
          return (
            <Text key={index} style={[styles.h3, { color: colors.foreground }]}>
              {parseInlineMarkdown(trimmed.substring(4))}
            </Text>
          );
        }

        // Unordered List Item
        if (trimmed.match(/^[-*]\s+/)) {
          return (
            <View key={index} style={styles.listItem}>
              <Text style={[styles.bullet, { color: colors.foreground }]}>•</Text>
              <Text style={[styles.paragraph, { color: colors.foreground, flex: 1 }]}>
                {parseInlineMarkdown(trimmed.replace(/^[-*]\s+/, ''))}
              </Text>
            </View>
          );
        }

        // Ordered List Item (1. 2. 3.)
        const orderedMatch = trimmed.match(/^(\d+\.)\s+(.*)/);
        if (orderedMatch) {
          return (
            <View key={index} style={styles.listItem}>
              <Text style={[styles.listNumber, { color: colors.foreground }]}>{orderedMatch[1]}</Text>
              <Text style={[styles.paragraph, { color: colors.foreground, flex: 1 }]}>
                {parseInlineMarkdown(orderedMatch[2])}
              </Text>
            </View>
          );
        }

        // Default Paragraph
        return (
          <Text key={index} style={[styles.paragraph, { color: colors.foreground }]}>
            {parseInlineMarkdown(trimmed)}
          </Text>
        );
      })}
    </View>
  );
}

// Parses **bold** and *italic* within a string and returns an array of Text components
function parseInlineMarkdown(text: string) {
  // A simple regex to find bold (**text**)
  const parts = text.split(/(\*\*.*?\*\*)/g);
  
  return parts.map((part, index) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <Text key={index} style={{ fontFamily: 'Inter_700Bold' }}>
          {part.substring(2, part.length - 2)}
        </Text>
      );
    }
    return <Text key={index}>{part}</Text>;
  });
}

const styles = StyleSheet.create({
  container: {
    gap: 12,
  },
  divider: {
    borderBottomWidth: 1,
    marginVertical: 16,
  },
  h1: {
    fontFamily: 'Inter_700Bold',
    fontSize: 24,
    marginTop: 12,
    marginBottom: 4,
  },
  h2: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 20,
    marginTop: 10,
    marginBottom: 4,
  },
  h3: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 18,
    marginTop: 8,
    marginBottom: 2,
  },
  paragraph: {
    fontFamily: 'Inter_400Regular',
    fontSize: 16,
    lineHeight: 24,
  },
  listContainer: {
    gap: 4,
  },
  listItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  bullet: {
    fontSize: 16,
    lineHeight: 24,
    marginRight: 8,
    fontFamily: 'Inter_700Bold',
  },
  listNumber: {
    fontSize: 16,
    lineHeight: 24,
    marginRight: 8,
    fontFamily: 'Inter_600SemiBold',
  }
});
