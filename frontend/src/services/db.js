import { openDB } from 'idb';

const DB_NAME = 'pharmtrack-db';
const DB_VERSION = 1;
const SALES_STORE = 'pending-sales';

// Initialize IndexedDB
export async function initDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      // Create pending sales store
      if (!db.objectStoreNames.contains(SALES_STORE)) {
        const store = db.createObjectStore(SALES_STORE, { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp');
        store.createIndex('synced', 'synced');
      }
    },
  });
}

// Add sale to offline storage
export async function addPendingSale(sale) {
  const db = await initDB();
  const tx = db.transaction(SALES_STORE, 'readwrite');
  await tx.store.add({
    ...sale,
    timestamp: Date.now(),
    synced: false,
  });
  await tx.done;
}

// Get all pending sales
export async function getPendingSales() {
  const db = await initDB();
  const tx = db.transaction(SALES_STORE, 'readonly');
  const index = tx.store.index('synced');
  const sales = await index.getAll(false); // Get only unsynced
  await tx.done;
  return sales;
}

// Mark sale as synced
export async function markSaleAsSynced(saleId) {
  const db = await initDB();
  const tx = db.transaction(SALES_STORE, 'readwrite');
  const sale = await tx.store.get(saleId);
  if (sale) {
    sale.synced = true;
    await tx.store.put(sale);
  }
  await tx.done;
}

// Delete synced sale
export async function deleteSyncedSale(saleId) {
  const db = await initDB();
  const tx = db.transaction(SALES_STORE, 'readwrite');
  await tx.store.delete(saleId);
  await tx.done;
}

// Get count of pending sales
export async function getPendingSalesCount() {
  const sales = await getPendingSales();
  return sales.length;
}

// Clear all pending sales (use with caution)
export async function clearPendingSales() {
  const db = await initDB();
  const tx = db.transaction(SALES_STORE, 'readwrite');
  await tx.store.clear();
  await tx.done;
}

// Get pending sales for sync (with details)
export async function getPendingSalesForSync() {
  const sales = await getPendingSales();
  return sales.map(sale => ({
    id: sale.id,
    branch: sale.branch,
    product: sale.product,
    attendant: sale.attendant,
    quantity: sale.quantity,
    unit_price: sale.unit_price,
    total_price: sale.total_price,
    payment_type: sale.payment_type,
    synced: true,
  }));
}
