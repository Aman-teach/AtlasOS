const fs = require('fs');
const path = require('path');

try {
    const filePath = path.join(__dirname, 'context', 'AtlasContext.tsx');
    let code = fs.readFileSync(filePath, 'utf8');

    if (!code.includes("import NetInfo")) {
        code = code.replace("import { Platform } from 'react-native';", "import { Platform } from 'react-native';\nimport NetInfo from '@react-native-community/netinfo';\nimport { processQueue } from '@/services/syncQueue';");
    }

    if (!code.includes("isSyncing: boolean;")) {
        code = code.replace("getDirectiveByDate?: (dateStr: string) => Promise<DailyDirective | null>;", "getDirectiveByDate?: (dateStr: string) => Promise<DailyDirective | null>;\n  isSyncing: boolean;");
    }

    if (!code.includes("const [isSyncing, setIsSyncing] = useState(false);")) {
        code = code.replace("const [isLoading, setIsLoading] = useState(true);", "const [isLoading, setIsLoading] = useState(true);\n  const [isSyncing, setIsSyncing] = useState(false);");
    }

    if (!code.includes("NetInfo.addEventListener")) {
        const useEffectHook = `
  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(state => {
      if (state.isConnected && user) {
        processQueue(setIsSyncing);
      }
    });
    NetInfo.fetch().then(state => {
      if (state.isConnected && user) {
        processQueue(setIsSyncing);
      }
    });
    return () => unsubscribe();
  }, [user]);
`;
        code = code.replace("useEffect(() => {\n    if (user) {\n      loadAll();", useEffectHook + "\n  useEffect(() => {\n    if (user) {\n      loadAll();");
    }

    if (!code.includes("isSyncing,")) {
        code = code.replace("<AtlasContext.Provider value={{", "<AtlasContext.Provider value={{\n      isSyncing,");
    }

    fs.writeFileSync(filePath, code);
    console.log("AtlasContext patched successfully");
} catch (e) {
    console.error('Error during Context patch:', e);
}
