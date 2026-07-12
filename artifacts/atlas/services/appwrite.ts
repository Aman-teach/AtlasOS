import { Client, Account, Databases, Storage } from 'react-native-appwrite';
import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Expo Go uses its own Android package; standalone/dev builds use this app's package.
// Add both values as Android platforms in the Appwrite Console.
const PLATFORM = Constants.appOwnership === 'expo' ? 'host.exp.exponent' : 'com.atlas.app';

export const client = new Client()
  .setEndpoint(process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT ?? 'https://sgp.cloud.appwrite.io/v1')
  .setProject(process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID ?? '6a4b75b7003d538d3d92');

if (Platform.OS !== 'web') {
  client.setPlatform(PLATFORM);
}

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);

// Constant for our Atlas database ID
export const DATABASE_ID = 'atlas_os_db';
export const VOICE_NOTES_BUCKET_ID = 'voice_notes';

