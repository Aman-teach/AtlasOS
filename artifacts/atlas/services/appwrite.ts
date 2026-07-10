import { Client, Account, Databases, Storage } from 'react-native-appwrite';

// For Expo Go testing, add 'host.exp.Exponent' as a platform in your Appwrite Console.
// For production builds, change to your bundle ID: 'com.atlas.app'
const PLATFORM = 'host.exp.Exponent';

export const client = new Client()
  .setEndpoint(process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT ?? 'https://sgp.cloud.appwrite.io/v1')
  .setProject(process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID ?? '6a4b75b7003d538d3d92')
  .setPlatform(PLATFORM);

export const account = new Account(client);
export const databases = new Databases(client);
export const storage = new Storage(client);

// Constant for our Atlas database ID
export const DATABASE_ID = 'atlas_os_db';
export const VOICE_NOTES_BUCKET_ID = 'voice_notes';
