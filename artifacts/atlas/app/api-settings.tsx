import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Save, Check } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { getCustomApiKeys, saveCustomApiKeys, CustomApiKeys } from '@/services/storage';
import { Fonts, UI } from '@/constants/theme';
import * as Haptics from 'expo-haptics';

const MODEL_OPTIONS = {
  githubModel: ['gpt-4o', 'gpt-4o-mini', 'Meta-Llama-3.1-70B-Instruct', 'Cohere-command-r-plus'],
  groqModel: ['llama-3.3-70b-versatile', 'mixtral-8x7b-32768', 'gemma2-9b-it'],
  openRouterModel: ['tencent/hy3:free', 'google/gemma-2-9b-it:free', 'meta-llama/llama-3.1-70b-instruct:free', 'deepseek/deepseek-chat:free'],
  nvidiaModel: ['meta/llama-3.3-70b-instruct', 'nvidia/nemotron-3-super', 'meta/llama-3.1-70b-instruct']
};

export default function ApiSettingsScreen() {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [keys, setKeys] = useState<CustomApiKeys & { groqModel?: string }>({});

  useEffect(() => {
    loadKeys();
  }, []);

  const loadKeys = async () => {
    const loaded = await getCustomApiKeys();
    setKeys(loaded);
    setLoading(false);
  };

  const handleSave = async () => {
    setSaving(true);
    await saveCustomApiKeys(keys);
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    setSaving(false);
    router.back();
  };

  if (loading) {
    return (
      <View style={[styles.root, { backgroundColor: colors.background, justifyContent: 'center', alignItems: 'center' }]}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  const renderInput = (label: string, field: keyof CustomApiKeys, placeholder: string) => (
    <View style={styles.inputGroup}>
      <Text style={[styles.label, { color: colors.foreground }]}>{label}</Text>
      <TextInput
        style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground }]}
        placeholder={placeholder}
        placeholderTextColor={colors.mutedForeground}
        value={keys[field] || ''}
        onChangeText={(val) => setKeys(prev => ({ ...prev, [field]: val }))}
        secureTextEntry={field.toLowerCase().includes('key')}
        autoCapitalize="none"
        autoCorrect={false}
      />
    </View>
  );

  const renderModelSelector = (field: keyof typeof MODEL_OPTIONS, defaultVal: string) => {
    const options = MODEL_OPTIONS[field];
    const currentVal = keys[field] || defaultVal;
    
    return (
      <View style={styles.inputGroup}>
        <Text style={[styles.label, { color: colors.foreground }]}>Select Model</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          {options.map(opt => {
            const isSelected = currentVal === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => setKeys(prev => ({ ...prev, [field]: opt }))}
                style={[
                  styles.chip,
                  { 
                    backgroundColor: isSelected ? colors.primary : colors.card,
                    borderColor: isSelected ? colors.primary : colors.border
                  }
                ]}
              >
                {isSelected && <Check size={14} color={colors.primaryForeground} style={{ marginRight: 6 }} />}
                <Text style={{ 
                  color: isSelected ? colors.primaryForeground : colors.foreground,
                  fontFamily: isSelected ? Fonts.Body.semiBold : Fonts.Body.regular,
                  fontSize: 14
                }}>
                  {opt}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  return (
    <KeyboardAvoidingView 
      style={[styles.root, { backgroundColor: colors.background }]} 
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <View style={[styles.header, { paddingTop: insets.top, borderBottomColor: colors.border }]}>
        <Pressable onPress={() => router.back()} style={styles.backBtn} hitSlop={10}>
          <ChevronLeft size={28} color={colors.foreground} />
        </Pressable>
        <Text style={[styles.title, { color: colors.foreground }]}>API Configuration</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll}>
        <View style={[styles.infoBox, { backgroundColor: colors.primary + '15', borderColor: colors.primary + '30' }]}>
          <Text style={[styles.infoText, { color: colors.primary }]}>
            Values entered here will override the defaults in your .env file. Leave a field blank to use the .env default.
          </Text>
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Primary: RelayFreeLLM Server</Text>
          <Text style={[styles.infoText, { color: colors.mutedForeground, marginTop: -8 }]}>
            Point Atlas to your self-hosted RelayFreeLLM gateway for automatic fallback and smart routing.
          </Text>
          {renderInput('Relay Server URL (e.g., http://ip:8000/v1)', 'relayServerUrl', 'Leave blank to use Fallbacks')}
          {renderInput('Relay API Key', 'relayApiKey', 'relay-free')}
        </View>

        <View style={styles.divider} />
        
        <Text style={[styles.sectionTitle, { color: colors.mutedForeground, textAlign: 'center' }]}>Offline / Legacy Fallbacks</Text>
        <Text style={[styles.infoText, { color: colors.mutedForeground, textAlign: 'center', marginTop: -8, marginBottom: 16 }]}>
          Atlas will use these if your Relay server is unreachable.
        </Text>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.primary }]}>Fallback 1: GitHub Models</Text>
          {renderInput('GitHub Personal Access Token', 'githubKey', 'ghp_...')}
          {renderModelSelector('githubModel', 'gpt-4o')}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.craftColor }]}>Fallback 2: Custom Render / Groq</Text>
          {renderInput('Groq API Key', 'groqKey', 'gsk_...')}
          {renderModelSelector('groqModel', 'llama-3.3-70b-versatile')}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.businessColor }]}>Fallback 3: OpenRouter</Text>
          {renderInput('OpenRouter API Key', 'openRouterKey', 'sk-or-v1-...')}
          {renderModelSelector('openRouterModel', 'tencent/hy3:free')}
        </View>

        <View style={styles.section}>
          <Text style={[styles.sectionTitle, { color: colors.healthColor }]}>Fallback 4: NVIDIA NIM</Text>
          {renderInput('NVIDIA API Key', 'nvidiaKey', 'nvapi-...')}
          {renderModelSelector('nvidiaModel', 'meta/llama-3.3-70b-instruct')}
        </View>
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: Math.max(insets.bottom, 16), borderTopColor: colors.border }]}>
        <Pressable 
          onPress={handleSave} 
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <>
              <Save size={20} color={colors.primaryForeground} />
              <Text style={[styles.saveText, { color: colors.primaryForeground }]}>Save Configuration</Text>
            </>
          )}
        </Pressable>
      </View>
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
    borderBottomWidth: 1,
  },
  backBtn: { width: 40, alignItems: 'flex-start' },
  title: { fontSize: 20, fontFamily: Fonts.Heading.bold },
  scroll: { padding: UI.padding.screen, gap: 32, paddingBottom: 60 },
  infoBox: { padding: 16, borderRadius: UI.radius, borderWidth: 1, marginBottom: -16 },
  infoText: { fontSize: 14, fontFamily: Fonts.Body.medium, lineHeight: 20 },
  section: { gap: 16 },
  sectionTitle: { fontSize: 16, fontFamily: Fonts.Heading.semiBold, letterSpacing: 0.5, textTransform: 'uppercase' },
  inputGroup: { gap: 8 },
  label: { fontSize: 14, fontFamily: Fonts.Body.semiBold },
  input: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    fontFamily: Fonts.Body.regular,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: 1,
  },
  footer: {
    padding: 16,
    borderTopWidth: 1,
    backgroundColor: 'transparent',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 14,
    borderRadius: 12,
  },
  saveText: { fontSize: 16, fontFamily: Fonts.Heading.semiBold },
  divider: { height: 1, backgroundColor: '#333', marginVertical: 8 }
});
