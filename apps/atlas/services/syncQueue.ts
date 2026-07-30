import AsyncStorage from '@react-native-async-storage/async-storage';
import { databases, DATABASE_ID } from './appwrite';
import { isLocalUser, getUserPerms } from './storage';

export type SyncAction = 'CREATE' | 'UPDATE' | 'DELETE';

export interface SyncOperation {
    id: string; // unique ID for the queue item
    action: SyncAction;
    collectionId: string;
    documentId: string;
    payload?: any;
    timestamp: number;
}

const QUEUE_KEY = '@atlas:sync_queue';
let isProcessing = false;

export const enqueueOperation = async (operation: Omit<SyncOperation, 'id' | 'timestamp'>) => {
    if (isLocalUser()) return; // Don't enqueue for local-only users

    try {
        const currentQueueStr = await AsyncStorage.getItem(QUEUE_KEY);
        const currentQueue: SyncOperation[] = currentQueueStr ? JSON.parse(currentQueueStr) : [];
        
        const newOp: SyncOperation = {
            ...operation,
            id: Math.random().toString(36).substring(2, 9) + Date.now().toString(36),
            timestamp: Date.now(),
        };
        
        currentQueue.push(newOp);
        await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(currentQueue));
        console.log(`[SyncQueue] Enqueued operation: ${operation.action} on ${operation.collectionId}/${operation.documentId}`);
    } catch (error) {
        console.error('[SyncQueue] Failed to enqueue operation:', error);
    }
};

export const processQueue = async (onProcessingStateChange?: (isSyncing: boolean) => void) => {
    if (isProcessing || isLocalUser()) return;
    isProcessing = true;
    onProcessingStateChange?.(true);

    try {
        const currentQueueStr = await AsyncStorage.getItem(QUEUE_KEY);
        if (!currentQueueStr) {
            isProcessing = false;
            onProcessingStateChange?.(false);
            return;
        }

        let queue: SyncOperation[] = JSON.parse(currentQueueStr);
        if (queue.length === 0) {
            isProcessing = false;
            onProcessingStateChange?.(false);
            return;
        }

        console.log(`[SyncQueue] Starting to process ${queue.length} items.`);

        while (queue.length > 0) {
            const op = queue[0];
            try {
                console.log(`[SyncQueue] Processing ${op.action} on ${op.collectionId}/${op.documentId}`);
                
                if (op.action === 'CREATE') {
                    await databases.createDocument(DATABASE_ID, op.collectionId, op.documentId, op.payload, getUserPerms());
                } else if (op.action === 'UPDATE') {
                    await databases.updateDocument(DATABASE_ID, op.collectionId, op.documentId, op.payload);
                } else if (op.action === 'DELETE') {
                    await databases.deleteDocument(DATABASE_ID, op.collectionId, op.documentId);
                }
                
                // Successfully processed, remove from queue
                queue.shift();
                await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
            } catch (error: any) {
                // Check if it's a network error or an Appwrite constraint error
                // Appwrite often returns 404 (document not found) or 409 (document already exists)
                // If it's 409 on CREATE, we can safely ignore and remove from queue
                if (op.action === 'CREATE' && error?.code === 409) {
                    console.log(`[SyncQueue] Document already exists, skipping create for ${op.documentId}`);
                    queue.shift();
                    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
                    continue;
                }
                
                // If it's 404 on DELETE, we can safely ignore
                if (op.action === 'DELETE' && error?.code === 404) {
                    console.log(`[SyncQueue] Document not found, skipping delete for ${op.documentId}`);
                    queue.shift();
                    await AsyncStorage.setItem(QUEUE_KEY, JSON.stringify(queue));
                    continue;
                }
                
                console.error('[SyncQueue] Error processing operation, stopping queue.', error);
                // Halt processing to maintain sequence; will try again later
                break;
            }
        }
        console.log('[SyncQueue] Processing completed. Remaining items:', queue.length);
    } catch (error) {
        console.error('[SyncQueue] Error accessing queue:', error);
    } finally {
        isProcessing = false;
        onProcessingStateChange?.(false);
    }
};
