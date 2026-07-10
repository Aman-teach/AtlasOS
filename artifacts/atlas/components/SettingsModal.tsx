import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, ActivityIndicator, Alert, Platform } from 'react-native';
import { X, Calendar, CheckCircle2, ActivitySquare, Cpu, AlertTriangle } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';

import { API_URL } from '@/constants/Api';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = '924328259548-jng9i6gn6nhfon44h7911g2i1qh67595.apps.googleusercontent.com';

const config = {
  clientId: WEB_CLIENT_ID,
  scopes: ['https://www.googleapis.com/auth/calendar'],
  redirectUri: AuthSession.makeRedirectUri({ scheme: 'atlas' }),
  responseType: AuthSession.ResponseType.Code,
  extraParams: {
    prompt: 'consent',
    access_type: 'offline',
  }
};

const discovery = {
  authorizationEndpoint: 'https://accounts.google.com/o/oauth2/v2/auth',
  tokenEndpoint: 'https://oauth2.googleapis.com/token',
  revocationEndpoint: 'https://oauth2.googleapis.com/revoke',
};

export function SettingsModal({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const colors = useColors();
  const { user, logout } = useAuth();
  const { factoryReset } = useAtlas();
  const [request, response, promptAsync] = AuthSession.useAuthRequest(config, discovery);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  
  const [isAwConnecting, setIsAwConnecting] = useState(false);
  const [isAwConnected, setIsAwConnected] = useState(false);

  useEffect(() => {
    // Check if ActivityWatch is running
    import('@/services/activityWatch').then(({ getWindowBucketId }) => {
      getWindowBucketId().then(id => {
        if (id) setIsAwConnected(true);
      });
    });
  }, []);

  const handleConnectAW = async () => {
    setIsAwConnecting(true);
    try {
      const { getWindowBucketId } = await import('@/services/activityWatch');
      const id = await getWindowBucketId();
      if (id) {
        setIsAwConnected(true);
      } else {
        alert('Could not find ActivityWatch server. Make sure it is running on your PC.');
      }
    } catch (e) {
      alert('Error connecting to ActivityWatch. Is it running?');
    } finally {
      setIsAwConnecting(false);
    }
  };

  useEffect(() => {
    if (response?.type === 'success' && response.params.code) {
      handleCode(response.params.code);
    }
  }, [response]);

  const handleCode = async (code: string) => {
    setIsConnecting(true);
    try {
      const res = await fetch(`${API_URL}/api/calendar/connect`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code,
          codeVerifier: request?.codeVerifier,
          redirectUri: config.redirectUri,
          userId: user?.$id,
        })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.refreshToken) {
            import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
                AsyncStorage.setItem('@atlas:google_refresh_token', data.refreshToken);
            });
        }
        setIsConnected(true);
      } else {
        console.error('Failed to connect', await res.text());
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsConnecting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.foreground }]}>Settings</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <X size={24} color={colors.foreground} strokeWidth={2} />
          </Pressable>
        </View>
        <View style={styles.content}>
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground }]}>Integrations</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Calendar size={24} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>Google Calendar</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
              Allow Atlas to read your schedule and time-block tasks for you.
            </Text>
            
            {isConnected ? (
              <View style={[styles.button, { backgroundColor: colors.craftColor + '20' }]}>
                <CheckCircle2 size={18} color={colors.craftColor} strokeWidth={2.5} />
                <Text style={[styles.btnText, { color: colors.craftColor, marginLeft: 6 }]}>Connected</Text>
              </View>
            ) : (
              <Pressable 
                onPress={() => promptAsync()} 
                style={[styles.button, { backgroundColor: colors.primary }]}
                disabled={!request || isConnecting}
              >
                {isConnecting ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.btnText, { color: colors.primaryForeground }]}>Connect Calendar</Text>
                )}
              </Pressable>
            )}
          </View>
          
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border, marginTop: 16 }]}>
            <View style={styles.cardHeader}>
              <ActivitySquare size={24} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>ActivityWatch</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
              Sync your digital activity from your PC to track deep work vs distractions automatically.
            </Text>
            
            {isAwConnected ? (
              <View style={[styles.button, { backgroundColor: colors.craftColor + '20' }]}>
                <CheckCircle2 size={18} color={colors.craftColor} strokeWidth={2.5} />
                <Text style={[styles.btnText, { color: colors.craftColor, marginLeft: 6 }]}>Connected</Text>
              </View>
            ) : (
              <Pressable 
                onPress={handleConnectAW} 
                style={[styles.button, { backgroundColor: colors.primary }]}
                disabled={isAwConnecting}
              >
                {isAwConnecting ? (
                  <ActivityIndicator color={colors.primaryForeground} />
                ) : (
                  <Text style={[styles.btnText, { color: colors.primaryForeground }]}>Connect ActivityWatch</Text>
                )}
              </Pressable>
            )}
          </View>

          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, marginTop: 24 }]}>Advanced</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.cardHeader}>
              <Cpu size={24} color={colors.primary} strokeWidth={2} />
              <Text style={[styles.cardTitle, { color: colors.foreground }]}>API Configuration</Text>
            </View>
            <Text style={[styles.cardDesc, { color: colors.mutedForeground }]}>
              Manage your API keys for GitHub Models, Groq, OpenRouter, and NVIDIA NIM.
            </Text>
            <Pressable 
              onPress={() => {
                onClose();
                import('expo-router').then(({ router }) => router.push('/api-settings'));
              }} 
              style={[styles.button, { backgroundColor: colors.primary }]}
            >
              <Text style={[styles.btnText, { color: colors.primaryForeground }]}>Configure APIs</Text>
            </Pressable>

            <Pressable 
              onPress={() => {
                if (Platform.OS === 'web') {
                   if (window.confirm('Are you sure you want to wipe all tasks, habits, and captures? This cannot be undone.')) {
                      factoryReset().then(onClose);
                   }
                } else {
                   Alert.alert('Factory Reset', 'Are you sure you want to wipe all testing data? This cannot be undone.', [
                     { text: 'Cancel', style: 'cancel' },
                     { text: 'Wipe Data', style: 'destructive', onPress: () => { factoryReset().then(onClose); } }
                   ]);
                }
              }} 
              style={[styles.button, { backgroundColor: colors.destructive || '#FF3B30', marginTop: 12 }]}
            >
              <AlertTriangle size={18} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={[styles.btnText, { color: '#FFFFFF' }]}>Factory Reset (Wipe Data)</Text>
            </Pressable>
          </View>
          
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, marginTop: 24 }]}>Account</Text>
          <Pressable 
            onPress={async () => {
              await logout();
              onClose();
            }} 
            style={[styles.button, { backgroundColor: colors.destructive || '#FF3B30' }]}
          >
            <Text style={[styles.btnText, { color: '#FFFFFF' }]}>Log Out</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  title: { fontSize: 20, fontFamily: 'Inter_700Bold' },
  content: { padding: 16 },
  sectionTitle: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginBottom: 12, textTransform: 'uppercase', letterSpacing: 0.5 },
  card: { padding: 16, borderRadius: 12, borderWidth: 1, gap: 12 },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cardTitle: { fontSize: 18, fontFamily: 'Inter_600SemiBold' },
  cardDesc: { fontSize: 14, fontFamily: 'Inter_400Regular', lineHeight: 20 },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  btnText: { fontSize: 16, fontFamily: 'Inter_600SemiBold' },
});
