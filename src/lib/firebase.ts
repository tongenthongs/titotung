import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { initializeFirestore, getFirestore, persistentLocalCache, persistentMultipleTabManager, enableMultiTabIndexedDbPersistence, doc, getDoc, setDoc } from 'firebase/firestore';
import rawFirebaseConfig from '../../firebase-applet-config.json';

const env = (import.meta as any).env || {};

// Tentukan domain penangan auth berdasarkan environment aktif (menggunakan domain custom entong.store jika di web publik)
const resolveAuthDomain = () => {
  if (typeof window !== 'undefined') {
    const hostname = window.location.hostname;
    // Jika diakses dari domain web publik (bukan localhost / AI Studio preview)
    if (hostname !== 'localhost' && hostname !== '127.0.0.1' && !hostname.includes('aistudio.google.com')) {
      return hostname;
    }
  }
  return env.VITE_FIREBASE_AUTH_DOMAIN || "entong.store";
};

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY || rawFirebaseConfig.apiKey,
  authDomain: resolveAuthDomain(),
  projectId: env.VITE_FIREBASE_PROJECT_ID || rawFirebaseConfig.projectId,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET || rawFirebaseConfig.storageBucket,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID || rawFirebaseConfig.messagingSenderId,
  appId: env.VITE_FIREBASE_APP_ID || rawFirebaseConfig.appId,
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID || rawFirebaseConfig.measurementId
};

export const config = firebaseConfig;

const app = !getApps().length ? initializeApp(firebaseConfig) : getApp();

let dbInstance;
const dbId = rawFirebaseConfig.firestoreDatabaseId || '(default)';

try {
  dbInstance = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    }),
    experimentalForceLongPolling: true,
  }, dbId);
} catch (e) {
  try {
    dbInstance = getFirestore(app, dbId);
  } catch (err) {
    dbInstance = getFirestore(app);
  }
}

export const db = dbInstance;

export const auth = getAuth(app);
export const messaging = null;

if (typeof window !== 'undefined') {
  try {
    setPersistence(auth, browserLocalPersistence).catch((err) => {
      // Non-blocking warning if third-party cookies or IndexedDB are restricted in iframe
      console.warn('Firebase setPersistence notice:', err?.message || err);
    });
  } catch (e) {
    console.warn('Firebase setPersistence exception:', e);
  }
}

console.log("🔥 Universal Realtime Auto-Sync Engine Initialized (Entong Store)");

export { initializeAndSubscribeRoom, fetchRoomWithSafeFallback, ensureDirectRoomExists } from '../components/chat/roomManager';

// HELPER STRICT INITIAL CREATION TIMESTAMP PARSER (Entong Store Engine)
export const getPureCreationTime = (data: any): number => {
  if (!data) return 0;
  if (typeof data === 'number' && data > 0) return data;
  if (typeof data.orderTimestamp === 'number' && data.orderTimestamp > 0) return data.orderTimestamp;
  if (typeof data.timestamp === 'number' && data.timestamp > 0) return data.timestamp;
  if (typeof data.createdEpoch === 'number' && data.createdEpoch > 0) return data.createdEpoch;
  if (typeof data.pureTime === 'number' && data.pureTime > 0) return data.pureTime;
  if (typeof data.initialCreationTime === 'number' && data.initialCreationTime > 0) return data.initialCreationTime;
  if (typeof data.createdTimestamp === 'number' && data.createdTimestamp > 0) return data.createdTimestamp;
  if (typeof data.sortTime === 'number' && data.sortTime > 0) return data.sortTime;
  if (typeof data.createdAtSeconds === 'number' && data.createdAtSeconds > 0) return data.createdAtSeconds * 1000;

  if (data.createdAt) {
    if (typeof data.createdAt === 'object' && typeof data.createdAt.seconds === 'number') {
      return data.createdAt.seconds * 1000;
    }
    if (typeof data.createdAt === 'number' && data.createdAt > 0) return data.createdAt;
    const parsed = new Date(data.createdAt).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }

  if (data.created) {
    if (typeof data.created === 'object' && typeof data.created.seconds === 'number') {
      return data.created.seconds * 1000;
    }
    if (typeof data.created === 'number' && data.created > 0) return data.created;
    const parsed = new Date(data.created).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }

  if (data.updatedAt) {
    if (typeof data.updatedAt === 'object' && typeof data.updatedAt.seconds === 'number') {
      return data.updatedAt.seconds * 1000;
    }
    if (typeof data.updatedAt === 'number' && data.updatedAt > 0) return data.updatedAt;
    const parsed = new Date(data.updatedAt).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }

  if (data.updated) {
    if (typeof data.updated === 'object' && typeof data.updated.seconds === 'number') {
      return data.updated.seconds * 1000;
    }
    if (typeof data.updated === 'number' && data.updated > 0) return data.updated;
    const parsed = new Date(data.updated).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }

  // Cek jika orderId mengandung timestamp numerik misal ORD-172365...
  if (typeof data.orderId === 'string') {
    const match = data.orderId.match(/\d{10,13}/);
    if (match) {
      const num = Number(match[0]);
      if (num > 1000000000000) return num;
      if (num > 1000000000) return num * 1000;
    }
  }

  return 0; // Terbawah jika tidak ada waktu valid
};

export const getInitialCreationTimestamp = (orderData: any): number => {
  return getPureCreationTime(orderData);
};

// SEARCH ENGINE: Filter data berdasarkan multi-keyword
export const applySmartSearch = (orderList: any[], searchQuery: string) => {
  if (!searchQuery || !searchQuery.trim()) return orderList;

  // Pecah query pencarian menjadi array kata (lowercase)
  const searchKeywords = searchQuery.toLowerCase().trim().split(/\s+/);

  return orderList.filter((order) => {
    // Gabungkan seluruh data order menjadi satu string raksasa untuk dipindai
    const searchableText = `
      ${order.orderId || order.id || ''} 
      ${order.customerName || order.customer_name || ''} 
      ${order.robloxUsername || order.game_username || order.targetUsername || order.username || ''} 
      ${order.gamePaket || order.packageName || order.package_name || order.gameName || order.game_name || ''} 
      ${order.status || order.orderStatus || order.paymentStatus || ''}
      ${order.customer_phone || order.whatsapp || order.phone || ''}
      ${order.catatanWorker || order.note || ''}
    `.toLowerCase();

    // Pastikan SEMUA kata kunci pencarian ada di dalam searchableText (Murni per kalimat/kata)
    return searchKeywords.every(keyword => searchableText.includes(keyword));
  });
};

// HELPER SAFE TIMESTAMP PARSER UNTUK SORTING ORDERAN MUTLAK
export const getSafeTimestamp = (orderData: any): number => {
  return getInitialCreationTimestamp(orderData);
};

// AUTO-SYNC & AUTO-HEALING DOKUMEN USER FIRESTORE
export const syncUserToFirestore = async (authUser: any, customUsername?: string) => {
  if (!authUser?.uid) return null;

  try {
    const userRef = doc(db, 'users', authUser.uid);
    const userSnap = await getDoc(userRef);

    let userData = userSnap.exists() ? userSnap.data() : null;

    // Jika dokumen di Firestore belum ada (akun lama/Google login pertama kali), buatkan dokumennya
    if (!userSnap.exists()) {
      const generatedUsername = customUsername || authUser.displayName?.replace(/\s+/g, '').toLowerCase() || `user_${authUser.uid.substring(0, 6)}`;
      
      userData = {
        id: authUser.uid,
        uid: authUser.uid,
        name: authUser.displayName || generatedUsername,
        username: generatedUsername,
        usernameLower: generatedUsername.toLowerCase(),
        email: authUser.email || '',
        isBanned: false,
        mutedUntil: null,
        role: 'CUSTOMER',
        isStaff: false,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      await setDoc(userRef, userData, { merge: true });
    }

    return userData;
  } catch (err) {
    console.error("syncUserToFirestore error:", err);
    return null;
  }
};



