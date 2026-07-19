import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, StyleSheet, ScrollView, Pressable, KeyboardAvoidingView, Platform, ActivityIndicator, Animated, Switch } from 'react-native';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChevronLeft, Save, Check, ChevronDown, ChevronRight, Server, Cpu, Box, Shield } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { getCustomApiKeys, saveCustomApiKeys, CustomApiKeys } from '@/services/storage';
import { Fonts, UI } from '@/constants/theme';
import * as Haptics from 'expo-haptics';
import { BlurView } from 'expo-blur';

const MODEL_OPTIONS = {
  naraModel: ['tencent-hy3', 'glm-5.2-free', 'mistral-medium', 'mistral-large'],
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
  const [expandedSection, setExpandedSection] = useState<string | null>('nara');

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
        style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border, color: colors.foreground, outlineStyle: 'none' } as any]}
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
        <Text style={[styles.label, { color: colors.foreground }]}>Model Selection</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -16 }} contentContainerStyle={{ paddingHorizontal: 16, gap: 8, paddingBottom: 8 }}>
          {options.map(opt => {
            const isSelected = currentVal === opt;
            return (
              <Pressable
                key={opt}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setKeys(prev => ({ ...prev, [field]: opt }));
                }}
                style={[
                  styles.chip,
                  { backgroundColor: isSelected ? colors.primary : colors.card, borderColor: isSelected ? colors.primary : colors.border }
                ]}
              >
                {isSelected && <Check size={14} color={colors.primaryForeground} style={{ marginRight: 6 }} />}
                <Text style={{ 
                  color: isSelected ? colors.primaryForeground : colors.foreground,
                  fontFamily: isSelected ? Fonts.Body.semiBold : Fonts.Body.regular,
                  fontSize: 13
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

  const Accordion = ({ id, title, sub, icon: Icon, color, children }: any) => {
    const isExpanded = expandedSection === id;
    
    return (
      <View style={[styles.accordionContainer, { backgroundColor: colors.card, borderColor: colors.border }]}>
        <Pressable 
          style={styles.accordionHeader} 
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
            setExpandedSection(isExpanded ? null : id);
          }}
        >
          <View style={styles.accordionLeft}>
            <View style={[styles.iconWrap, { backgroundColor: color + '15' }]}>
              <Icon size={20} color={color} />
            </View>
            <View>
              <Text style={[styles.accTitle, { color: colors.foreground }]}>{title}</Text>
              <Text style={[styles.accSub, { color: colors.mutedForeground }]}>{sub}</Text>
            </View>
          </View>
          {isExpanded ? <ChevronDown size={20} color={colors.mutedForeground} /> : <ChevronRight size={20} color={colors.mutedForeground} />}
        </Pressable>
        
        {isExpanded && (
          <View style={[styles.accordionContent, { borderTopColor: colors.border }]}>
            {children}
          </View>
        )}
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
        <Text style={[styles.title, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>API Settings</Text>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
        <View style={styles.headerInfo}>
          <Text style={[styles.infoText, { color: colors.mutedForeground }]}>
            Values entered here will securely override the defaults in your local environment. Select a provider below to configure.
          </Text>
        </View>

        <View style={styles.sectionGroup}>
          <Accordion id="ollama" title="Local LLM (Ollama)" sub="Free & completely private" icon={Server} color={colors.healthColor}>
            <View style={[styles.inputGroup, { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }]}>
              <View>
                <Text style={[styles.label, { color: colors.foreground, marginBottom: 4 }]}>Enable Local AI</Text>
                <Text style={{ color: colors.mutedForeground, fontSize: 12 }}>Route all AI requests to localhost</Text>
              </View>
              <Switch
                value={keys.useLocalLLM || false}
                onValueChange={(val) => setKeys(prev => ({ ...prev, useLocalLLM: val }))}
                trackColor={{ false: colors.border, true: colors.primary }}
              />
            </View>
            {renderInput('Server URL', 'localServerUrl', 'http://localhost:11434')}
            {renderInput('Model Name', 'localModelName', 'qwen2.5')}
          </Accordion>

          <Accordion id="nara" title="Nara Router" sub="Primary Routing API" icon={Cpu} color={colors.primary}>
            {renderInput('Nara API Key', 'naraKey', 'sk-nry-...')}
            {renderModelSelector('naraModel', 'tencent-hy3')}
          </Accordion>

          <Accordion id="relay" title="RelayFreeLLM" sub="Secondary routing server" icon={Cpu} color={colors.primary}>
            {renderInput('Relay Server URL', 'relayServerUrl', 'e.g. http://ip:8000/v1')}
            {renderInput('Relay API Key', 'relayApiKey', 'Leave blank for default')}
          </Accordion>

          <Accordion id="github" title="GitHub Models" sub="Fallback Option 1" icon={Cpu} color={colors.foreground}>
            {renderInput('Personal Access Token', 'githubKey', 'ghp_...')}
            {renderModelSelector('githubModel', 'gpt-4o')}
          </Accordion>

          <Accordion id="groq" title="Groq API" sub="Fallback Option 2" icon={Cpu} color={colors.craftColor}>
            {renderInput('Groq API Key', 'groqKey', 'gsk_...')}
            {renderModelSelector('groqModel', 'llama-3.3-70b-versatile')}
          </Accordion>

          <Accordion id="openrouter" title="OpenRouter" sub="Fallback Option 3" icon={Cpu} color={colors.businessColor}>
            {renderInput('OpenRouter API Key', 'openRouterKey', 'sk-or-v1-...')}
            {renderModelSelector('openRouterModel', 'tencent/hy3:free')}
          </Accordion>

          <Accordion id="nvidia" title="NVIDIA NIM" sub="Fallback Option 4" icon={Cpu} color={colors.healthColor}>
            {renderInput('NVIDIA API Key', 'nvidiaKey', 'nvapi-...')}
            {renderModelSelector('nvidiaModel', 'meta/llama-3.3-70b-instruct')}
          </Accordion>
        </View>
      </ScrollView>

      {/* Floating Save Button */}
      <View style={[styles.floatingFooter, { paddingBottom: Math.max(insets.bottom, 24) }]}>
        <BlurView intensity={80} tint="light" style={StyleSheet.absoluteFill} />
        <Pressable 
          onPress={handleSave} 
          style={[styles.saveBtn, { backgroundColor: colors.primary }]}
          disabled={saving}
        >
          {saving ? (
            <ActivityIndicator color={colors.primaryForeground} />
          ) : (
            <Text style={[styles.saveText, { color: colors.primaryForeground }]}>Save Changes</Text>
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
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  backBtn: { width: 40, alignItems: 'flex-start' },
  title: { fontSize: 20, letterSpacing: -0.5 },
  scroll: { padding: 20, paddingBottom: 120 },
  headerInfo: { marginBottom: 24, paddingHorizontal: 4 },
  infoText: { fontSize: 14, fontFamily: Fonts.Body.regular, lineHeight: 22 },
  sectionGroup: { gap: 16 },
  accordionContainer: {
    borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
  },
  accordionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 16,
  },
  accordionLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  accTitle: { fontSize: 16, fontFamily: Fonts.Body.semiBold, marginBottom: 2 },
  accSub: { fontSize: 13, fontFamily: Fonts.Body.regular },
  accordionContent: {
    padding: 16,
    paddingTop: 12,
    borderTopWidth: StyleSheet.hairlineWidth,
    gap: 16,
  },
  inputGroup: { gap: 8 },
  label: { fontSize: 13, fontFamily: Fonts.Body.medium, marginLeft: 4 },
  input: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: 10,
    padding: 14,
    fontSize: 15,
    fontFamily: Fonts.Body.regular,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 20,
    borderWidth: StyleSheet.hairlineWidth,
  },
  floatingFooter: {
    position: 'absolute',
    bottom: 0, left: 0, right: 0,
    padding: 20,
    paddingTop: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: '#e5e5e5',
    backgroundColor: 'transparent',
  },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 16,
    borderRadius: 100,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 4,
  },
  saveText: { fontSize: 16, fontFamily: Fonts.Heading.semiBold },
});
