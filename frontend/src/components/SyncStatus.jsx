import { useEffect, useState } from 'react';
import { Wifi, WifiOff, RefreshCw } from 'lucide-react';
import syncService from '../services/syncService';

const SyncStatus = () => {
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [syncStatus, setSyncStatus] = useState({
    syncing: false,
    pendingCount: 0,
    lastSyncTime: null,
  });

  useEffect(() => {
    // Listen to online/offline events
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    // Subscribe to sync status changes
    const unsubscribe = syncService.subscribe((status) => {
      setSyncStatus(prev => ({ ...prev, ...status }));
    });

    // Get initial pending count
    syncService.getPendingCount().then(count => {
      setSyncStatus(prev => ({ ...prev, pendingCount: count }));
    });

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      unsubscribe();
    };
  }, []);

  const handleManualSync = async () => {
    if (!isOnline || syncStatus.syncing) return;
    await syncService.syncPendingSales();
  };

  if (!isOnline) {
    return (
      <div className="bg-yellow-50 border-l-4 border-yellow-400 p-3">
        <div className="flex items-center">
          <WifiOff className="h-5 w-5 text-yellow-600 mr-2" />
          <span className="text-sm text-yellow-800 font-medium">
            You are offline. Sales will be synced when connection returns.
          </span>
        </div>
        {syncStatus.pendingCount > 0 && (
          <p className="text-xs text-yellow-700 mt-1 ml-7">
            {syncStatus.pendingCount} pending sale{syncStatus.pendingCount !== 1 ? 's' : ''} waiting to sync
          </p>
        )}
      </div>
    );
  }

  if (syncStatus.pendingCount > 0) {
    return (
      <div className="bg-blue-50 border-l-4 border-blue-400 p-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <Wifi className="h-5 w-5 text-blue-600 mr-2" />
            <div>
              <span className="text-sm text-blue-800 font-medium">
                {syncStatus.pendingCount} pending sale{syncStatus.pendingCount !== 1 ? 's' : ''} to sync
              </span>
              {syncStatus.syncing && (
                <p className="text-xs text-blue-700 mt-1">Syncing...</p>
              )}
            </div>
          </div>
          <button
            onClick={handleManualSync}
            disabled={syncStatus.syncing}
            className="flex items-center px-3 py-1 bg-blue-600 text-white text-sm rounded-md hover:bg-blue-700 disabled:opacity-50"
          >
            <RefreshCw className={`h-4 w-4 mr-1 ${syncStatus.syncing ? 'animate-spin' : ''}`} />
            Sync Now
          </button>
        </div>
      </div>
    );
  }

  return null;
};

export default SyncStatus;
