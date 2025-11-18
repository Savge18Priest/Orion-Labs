import { syncAPI } from './api';
import { 
  getPendingSalesForSync, 
  deleteSyncedSale,
  getPendingSalesCount 
} from './db';

class SyncService {
  constructor() {
    this.isSyncing = false;
    this.syncInterval = null;
    this.listeners = [];
  }

  // Start background sync (check every 30 seconds)
  start() {
    if (this.syncInterval) return;
    
    this.syncInterval = setInterval(() => {
      if (navigator.onLine) {
        this.syncPendingSales();
      }
    }, 30000); // 30 seconds

    // Also sync when coming back online
    window.addEventListener('online', () => {
      this.syncPendingSales();
    });
  }

  // Stop background sync
  stop() {
    if (this.syncInterval) {
      clearInterval(this.syncInterval);
      this.syncInterval = null;
    }
  }

  // Manually trigger sync
  async syncPendingSales() {
    if (this.isSyncing || !navigator.onLine) {
      return { success: false, message: 'Already syncing or offline' };
    }

    this.isSyncing = true;
    this.notifyListeners({ syncing: true });

    try {
      const pendingSales = await getPendingSalesForSync();
      
      if (pendingSales.length === 0) {
        this.isSyncing = false;
        this.notifyListeners({ syncing: false, pendingCount: 0 });
        return { success: true, count: 0, message: 'No pending sales' };
      }

      // Send to backend
      const response = await syncAPI.syncSales(pendingSales);
      
      // Delete successfully synced sales
      for (const sale of pendingSales) {
        await deleteSyncedSale(sale.id);
      }

      const remainingCount = await getPendingSalesCount();
      
      this.isSyncing = false;
      this.notifyListeners({ 
        syncing: false, 
        pendingCount: remainingCount,
        lastSyncTime: new Date()
      });

      return {
        success: true,
        count: response.data.created_count,
        errors: response.data.errors,
        message: `Synced ${response.data.created_count} sales`,
      };
    } catch (error) {
      this.isSyncing = false;
      this.notifyListeners({ syncing: false, error: error.message });
      
      return {
        success: false,
        message: error.message || 'Sync failed',
      };
    }
  }

  // Subscribe to sync status changes
  subscribe(listener) {
    this.listeners.push(listener);
    return () => {
      this.listeners = this.listeners.filter(l => l !== listener);
    };
  }

  // Notify all listeners
  notifyListeners(status) {
    this.listeners.forEach(listener => listener(status));
  }

  // Get current pending count
  async getPendingCount() {
    return await getPendingSalesCount();
  }
}

// Export singleton instance
const syncService = new SyncService();
export default syncService;
