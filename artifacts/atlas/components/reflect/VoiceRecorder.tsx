import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, StyleSheet, ActivityIndicator } from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { useColors } from '@/hooks/useColors';
import * as Haptics from 'expo-haptics';

interface VoiceRecorderProps {
  onTranscriptionComplete: (text: string) => void;
  compact?: boolean;
}

export function VoiceRecorder({ onTranscriptionComplete }: VoiceRecorderProps) {
  const colors = useColors();
  const [recording, setRecording] = useState<Audio.Recording | null>(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [permissionResponse, requestPermission] = Audio.usePermissions();
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    let timer: ReturnType<typeof setInterval>;
    if (recording) {
      timer = setInterval(() => {
        setDuration(prev => prev + 1);
      }, 1000);
    } else {
      setDuration(0);
    }
    return () => clearInterval(timer);
  }, [recording]);

  const startRecording = async () => {
    try {
      if (permissionResponse?.status !== 'granted') {
        const resp = await requestPermission();
        if (resp.status !== 'granted') return;
      }
      
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      const { recording } = await Audio.Recording.createAsync(Audio.RecordingOptionsPresets.HIGH_QUALITY);
      setRecording(recording);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    } catch (err) {
      console.error('Failed to start recording', err);
    }
  };

  const stopRecording = async () => {
    if (!recording) return;
    try {
      setRecording(null);
      await recording.stopAndUnloadAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: false,
      });
      const uri = recording.getURI();
      if (uri) {
        processAudio(uri);
      }
    } catch (error) {
      console.error('Failed to stop recording', error);
    }
  };

  const processAudio = async (uri: string) => {
    setIsProcessing(true);
    try {
      const apiKey = process.env.EXPO_PUBLIC_DEEPGRAM_API_KEY;
      if (!apiKey) {
        alert("EXPO_PUBLIC_DEEPGRAM_API_KEY is not set in .env");
        setIsProcessing(false);
        return;
      }

      // Fetch the audio file as blob
      const response = await fetch(uri);
      const blob = await response.blob();

      const dgResponse = await fetch('https://api.deepgram.com/v1/listen?model=nova-2&smart_format=true', {
        method: 'POST',
        headers: {
          'Authorization': `Token ${apiKey}`,
          'Content-Type': 'audio/m4a' // Expo AV defaults to m4a on iOS/Android
        },
        body: blob
      });

      const data = await dgResponse.json();
      if (data.results?.channels[0]?.alternatives[0]?.transcript) {
        onTranscriptionComplete(data.results.channels[0].alternatives[0].transcript);
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      } else {
        alert("Transcription failed or was empty.");
      }
    } catch (e) {
      console.error("Transcription error:", e);
      alert("Error transcribing audio.");
    } finally {
      setIsProcessing(false);
    }
  };

  const formatDuration = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  const { compact } = arguments[0] as VoiceRecorderProps;

  if (compact) {
    return (
      <Pressable
        style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: recording ? colors.destructive : colors.card, alignItems: 'center', justifyContent: 'center', borderWidth: 1, borderColor: recording ? colors.destructive : colors.border }}
        onPress={recording ? stopRecording : startRecording}
        disabled={isProcessing}
      >
        {isProcessing ? (
           <ActivityIndicator color={colors.primary} size="small" />
        ) : (
           <Ionicons name={recording ? 'stop' : 'mic'} size={20} color={recording ? '#fff' : colors.primary} />
        )}
      </Pressable>
    );
  }

  return (
    <View style={[styles.container, { backgroundColor: colors.card, borderColor: colors.border }]}>
      {isProcessing ? (
        <View style={styles.processing}>
          <ActivityIndicator color={colors.primary} />
          <Text style={[styles.processingText, { color: colors.foreground }]}>Turning idea into text...</Text>
        </View>
      ) : (
        <View style={styles.row}>
          <Pressable
            style={[styles.recordBtn, { backgroundColor: recording ? colors.destructive + '20' : colors.primary + '20' }]}
            onPress={recording ? stopRecording : startRecording}
          >
            <Ionicons name={recording ? 'stop' : 'mic'} size={24} color={recording ? colors.destructive : colors.primary} />
          </Pressable>
          <View style={styles.info}>
            <Text style={[styles.status, { color: recording ? colors.destructive : colors.foreground }]}>
              {recording ? 'Recording...' : 'Tap to speak'}
            </Text>
            {recording && (
              <Text style={[styles.timer, { color: colors.mutedForeground }]}>{formatDuration(duration)}</Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  recordBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    justifyContent: 'center',
    alignItems: 'center',
  },
  info: {
    flex: 1,
  },
  status: {
    fontFamily: 'Inter_600SemiBold',
    fontSize: 15,
  },
  timer: {
    fontFamily: 'Inter_400Regular',
    fontSize: 13,
    marginTop: 2,
  },
  processing: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingVertical: 12,
  },
  processingText: {
    fontFamily: 'Inter_500Medium',
    fontSize: 14,
  }
});
