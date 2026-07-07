import { Client, Account } from 'react-native-appwrite';

// For Expo Go testing, add 'host.exp.Exponent' as a platform in your Appwrite Console.
// For production builds, change to your bundle ID: 'com.atlas.app'
const PLATFORM = 'host.exp.Exponent';

export const client = new Client()
  .setEndpoint(process.env.EXPO_PUBLIC_APPWRITE_ENDPOINT ?? 'https://cloud.appwrite.io/v1')
  .setProject(process.env.EXPO_PUBLIC_APPWRITE_PROJECT_ID ?? '')
  .setPlatform(PLATFORM);

export const account = new Account(client);
