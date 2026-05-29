/**
 * FinVault Offline Synchronization Manager
 * Queues write operations locally during offline states and flushes them on connection recovery
 */

import { logger } from '../services/logging';

export interface SyncQueueItem {
  id: string;
  action: 'insert' | 'update' | 'delete' | 'sync_budgets';
  data: any;
  timestamp: string;
}

const STORAGE_KEY = 'fv_sync_queue';

export const syncQueue = {
  /**
   * Enqueues an operation
   */
  enqueue(action: SyncQueueItem['action'], data: any): void {
    try {
      const queue = this.getQueue();
      const item: SyncQueueItem = {
        id: `sync-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
        action,
        data,
        timestamp: new Date().toISOString()
      };
      
      queue.push(item);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
      logger.warn('SyncQueue', `Offline state detected. Queued write task: [${action}]`, JSON.stringify(data));
    } catch (err: any) {
      logger.error('SyncQueue', 'Failed to enqueue operation', err?.message || err);
    }
  },

  /**
   * Retrieves the current backlog queue
   */
  getQueue(): SyncQueueItem[] {
    try {
      const queueStr = localStorage.getItem(STORAGE_KEY);
      return queueStr ? JSON.parse(queueStr) : [];
    } catch (err) {
      logger.error('SyncQueue', 'Failed to retrieve sync queue');
      return [];
    }
  },

  /**
   * Removes a specific item from the queue by ID
   */
  dequeue(id: string): void {
    try {
      let queue = this.getQueue();
      queue = queue.filter(item => item.id !== id);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(queue));
    } catch (err) {
      logger.error('SyncQueue', `Failed to dequeue task: ${id}`);
    }
  },

  /**
   * Clears the entire queue
   */
  clear(): void {
    localStorage.removeItem(STORAGE_KEY);
    logger.info('SyncQueue', 'Offline sync queue cleared.');
  },

  /**
   * Processes all queued items in order (FIFO)
   * Takes a async syncCallback that processes a single item and returns boolean success
   */
  async processQueue(syncCallback: (item: SyncQueueItem) => Promise<boolean>): Promise<void> {
    const queue = this.getQueue();
    if (queue.length === 0) return;

    logger.info('SyncQueue', `Connection active. Initiating synchronization of ${queue.length} tasks...`);

    let successCount = 0;
    
    for (const item of queue) {
      try {
        const isSynced = await syncCallback(item);
        if (isSynced) {
          this.dequeue(item.id);
          successCount++;
          logger.info('SyncQueue', `Successfully flushed queued task [${item.action}]`);
        } else {
          // If a task fails (e.g. database locking), halt the queue to preserve chronological ordering
          logger.warn('SyncQueue', `Task execution failed: [${item.action}]. Retrying later.`);
          break;
        }
      } catch (err) {
        logger.error('SyncQueue', `Exception during task sync [${item.action}]`, String(err));
        break; // Halt execution
      }
    }

    if (successCount > 0) {
      logger.info('SyncQueue', `Synchronization complete. Flushed ${successCount} transactions successfully.`);
      
      // Dispatch global notification event
      window.dispatchEvent(
        new CustomEvent('app:sync-complete', {
          detail: { count: successCount }
        })
      )
    }
  },

  /**
   * Binds auto-sync events on window load
   */
  registerSyncListener(syncCallback: (item: SyncQueueItem) => Promise<boolean>): void {
    const triggerSync = () => {
      if (navigator.onLine) {
        this.processQueue(syncCallback);
      }
    };

    window.addEventListener('online', triggerSync);
    
    // Also trigger immediately on startup if online
    if (navigator.onLine) {
      // Small timeout to let stores load
      setTimeout(triggerSync, 3000);
    }
  }
};
