import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, Pressable, Modal, ActivityIndicator, Alert, Platform, ScrollView, TextInput } from 'react-native';
import { X, Calendar, ActivitySquare, Cpu, AlertTriangle, ChevronRight, Clock } from 'lucide-react-native';
import { useColors } from '@/hooks/useColors';
import { useAuth } from '@/context/AuthContext';
import { useAtlas } from '@/context/AtlasContext';
import * as WebBrowser from 'expo-web-browser';
import * as AuthSession from 'expo-auth-session';
import { Fonts } from '@/constants/theme';
import { API_URL } from '@/constants/Api';

WebBrowser.maybeCompleteAuthSession();

const WEB_CLIENT_ID = '924328259548-jng9i6gn6nhfon44h7911g2i1qh67595.apps.googleusercontent.com';
const ANDROID_CLIENT_ID = '924328259548-vjl1rjisqqrrjbv3bit056msovbejjm4.apps.googleusercontent.com';

const getRedirectUri = () => {
  if (Platform.OS === 'web' && typeof window !== 'undefined') {
    return window.location.origin; // Highly predictable: e.g. "http://localhost:8082" or "https://app.vercel.app"
  }
  return AuthSession.makeRedirectUri({ scheme: 'atlas' });
};

const exactRedirectUri = getRedirectUri();
console.log('>>> EXACT REDIRECT URI FOR GOOGLE CLOUD:', exactRedirectUri);

const config = {
  clientId: Platform.OS === 'android' ? ANDROID_CLIENT_ID : WEB_CLIENT_ID,
  scopes: ['https://www.googleapis.com/auth/calendar'],
  redirectUri: exactRedirectUri,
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
  const { factoryReset, dayStartTime, dayEndTime, updateDayStartTime, updateDayEndTime } = useAtlas();
  const [request, response, promptAsync] = AuthSession.useAuthRequest(config, discovery);
  const [isConnecting, setIsConnecting] = useState(false);
  const [isConnected, setIsConnected] = useState(false);
  
  const [isAwConnecting, setIsAwConnecting] = useState(false);
  const [isAwConnected, setIsAwConnected] = useState(false);

  useEffect(() => {
    if ((user?.prefs as any)?.googleRefreshToken) {
      setIsConnected(true);
      import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
        AsyncStorage.setItem('@atlas:google_refresh_token', (user!.prefs as any).googleRefreshToken);
      });
    } else {
      import('@react-native-async-storage/async-storage').then(({ default: AsyncStorage }) => {
        AsyncStorage.getItem('@atlas:google_refresh_token').then(token => {
          if (token) setIsConnected(true);
        });
      });
    }

    import('@/services/activityWatch').then(({ getWindowBucketId }) => {
      getWindowBucketId().then(id => {
        if (id) setIsAwConnected(true);
      });
    });
  }, [user]);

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
          <Text style={[styles.title, { color: colors.foreground, fontFamily: Fonts.Heading.bold }]}>Settings</Text>
          <Pressable onPress={onClose} hitSlop={10} style={styles.closeBtn}>
            <X size={22} color={colors.mutedForeground} strokeWidth={2.5} />
          </Pressable>
        </View>
        
        <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 60, padding: 24, maxWidth: 700, width: '100%', alignSelf: 'center' }}>
          
          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: Fonts.Heading.semiBold }]}>INTEGRATIONS</Text>
          <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }]}>
            
            {/* Google Calendar */}
            <View style={[styles.item, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: colors.primary + '15' }]}>
                  <Calendar size={20} color={colors.primary} />
                </View>
                <View>
                  <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: Fonts.Body.semiBold }]}>Google Calendar</Text>
                  <Text style={[styles.itemSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>Sync your schedule</Text>
                </View>
              </View>
              {isConnected ? (
                <Pressable onPress={() => promptAsync()} disabled={!request || isConnecting} style={[styles.actionBtn, { backgroundColor: colors.primary + '20' }]}>
                  {isConnecting ? <ActivityIndicator size="small" color={colors.primary} /> : <Text style={[styles.actionText, { color: colors.primary, fontFamily: Fonts.Body.semiBold }]}>Reconnect</Text>}
                </Pressable>
              ) : (
                <Pressable onPress={() => promptAsync()} disabled={!request || isConnecting} style={[styles.actionBtn, { backgroundColor: colors.primary }]}>
                  {isConnecting ? <ActivityIndicator size="small" color={colors.primaryForeground} /> : <Text style={[styles.actionText, { color: colors.primaryForeground, fontFamily: Fonts.Body.semiBold }]}>Connect</Text>}
                </Pressable>
              )}
            </View>

            {/* ActivityWatch */}
            <View style={styles.item}>
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: colors.craftColor + '15' }]}>
                  <ActivitySquare size={20} color={colors.craftColor} />
                </View>
                <View>
                  <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: Fonts.Body.semiBold }]}>ActivityWatch</Text>
                  <Text style={[styles.itemSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>Track digital activity</Text>
                </View>
              </View>
              {isAwConnected ? (
                <Text style={[styles.connectedText, { color: colors.craftColor, fontFamily: Fonts.Body.medium }]}>Connected</Text>
              ) : (
                <Pressable onPress={handleConnectAW} disabled={isAwConnecting} style={[styles.actionBtn, { backgroundColor: colors.craftColor }]}>
                  {isAwConnecting ? <ActivityIndicator size="small" color="#fff" /> : <Text style={[styles.actionText, { color: '#fff', fontFamily: Fonts.Body.semiBold }]}>Connect</Text>}
                </Pressable>
              )}
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: Fonts.Heading.semiBold, marginTop: 32 }]}>TIME MANAGEMENT</Text>
          <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }]}>
            <View style={[styles.item, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}>
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: colors.mindColor + '15' }]}>
                  <Clock size={20} color={colors.mindColor} />
                </View>
                <View>
                  <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: Fonts.Body.semiBold }]}>Day Start Time</Text>
                  <Text style={[styles.itemSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>e.g. 4:00 AM</Text>
                </View>
              </View>
              <TextInput
                style={{ fontSize: 16, fontFamily: Fonts.Body.medium, color: colors.foreground, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, width: 100, textAlign: 'center' }}
                value={dayStartTime}
                onChangeText={updateDayStartTime}
                placeholder="4:00 AM"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
            <View style={styles.item}>
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: colors.mindColor + '15' }]}>
                  <Clock size={20} color={colors.mindColor} />
                </View>
                <View>
                  <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: Fonts.Body.semiBold }]}>Day End Time</Text>
                  <Text style={[styles.itemSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>e.g. 10:00 PM</Text>
                </View>
              </View>
              <TextInput
                style={{ fontSize: 16, fontFamily: Fonts.Body.medium, color: colors.foreground, backgroundColor: colors.background, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 8, borderWidth: 1, borderColor: colors.border, width: 100, textAlign: 'center' }}
                value={dayEndTime}
                onChangeText={updateDayEndTime}
                placeholder="10:00 PM"
                placeholderTextColor={colors.mutedForeground}
              />
            </View>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: Fonts.Heading.semiBold, marginTop: 32 }]}>ADVANCED</Text>
          <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }]}>
            
            {/* API Config */}
            <Pressable 
              style={[styles.item, { borderBottomColor: colors.border, borderBottomWidth: 1 }]}
              onPress={() => {
                onClose();
                import('expo-router').then(({ router }) => router.push('/api-settings'));
              }}
            >
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: colors.businessColor + '15' }]}>
                  <Cpu size={20} color={colors.businessColor} />
                </View>
                <View>
                  <Text style={[styles.itemTitle, { color: colors.foreground, fontFamily: Fonts.Body.semiBold }]}>API Configuration</Text>
                  <Text style={[styles.itemSub, { color: colors.mutedForeground, fontFamily: Fonts.Body.regular }]}>Manage LLM providers</Text>
                </View>
              </View>
              <ChevronRight size={20} color={colors.mutedForeground} />
            </Pressable>
            
            {/* Factory Reset */}
            <Pressable 
              style={styles.item}
              onPress={() => {
                if (Platform.OS === 'web') {
                   if (window.confirm('Are you sure you want to wipe all testing data? This cannot be undone.')) {
                      factoryReset().then(onClose);
                   }
                } else {
                   Alert.alert('Factory Reset', 'Are you sure you want to wipe all testing data? This cannot be undone.', [
                     { text: 'Cancel', style: 'cancel' },
                     { text: 'Wipe Data', style: 'destructive', onPress: () => { factoryReset().then(onClose); } }
                   ]);
                }
              }}
            >
              <View style={styles.itemLeft}>
                <View style={[styles.iconWrap, { backgroundColor: '#FF3B3015' }]}>
                  <AlertTriangle size={20} color="#FF3B30" />
                </View>
                <Text style={[styles.itemTitle, { color: '#FF3B30', fontFamily: Fonts.Body.semiBold }]}>Wipe All Data</Text>
              </View>
            </Pressable>
          </View>

          <Text style={[styles.sectionTitle, { color: colors.mutedForeground, fontFamily: Fonts.Heading.semiBold, marginTop: 32 }]}>ACCOUNT</Text>
          <View style={[styles.group, { backgroundColor: colors.card, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.03, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 }]}>
            <Pressable 
              style={[styles.item, { justifyContent: 'center' }]}
              onPress={async () => {
                await logout();
                onClose();
              }}
            >
              <Text style={[styles.itemTitle, { color: '#FF3B30', fontFamily: Fonts.Body.semiBold }]}>Log Out</Text>
            </Pressable>
          </View>

        </ScrollView>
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
    paddingHorizontal: 20,
    paddingVertical: 18,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: { fontSize: 24, letterSpacing: -0.5 },
  closeBtn: { padding: 4, backgroundColor: 'transparent', borderRadius: 16 },
  content: { flex: 1 },
  sectionTitle: { 
    fontSize: 12, 
    letterSpacing: 0.8, 
    marginBottom: 10,
    marginLeft: 6,
  },
  group: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 14,
    paddingHorizontal: 16,
  },
  itemLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  iconWrap: {
    width: 36,
    height: 36,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemTitle: { fontSize: 16, marginBottom: 2 },
  itemSub: { fontSize: 13 },
  actionBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 100,
    minWidth: 80,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { fontSize: 14 },
  connectedText: { fontSize: 15, paddingRight: 4 },
});
