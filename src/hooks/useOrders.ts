import { useState, useEffect, useMemo } from 'react';
import { collection, onSnapshot, query, limit, orderBy } from 'firebase/firestore';
import { db, getPureCreationTime } from '../lib/firebase';

export const useOrders = () => {
  const [rawOrders, setRawOrders] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const q = query(collection(db, 'orders'), limit(100)); 
    
    const unsubscribe = onSnapshot(q, (snapshot) => {
      const docs = snapshot.docs.map(docSnap => {
        const data = docSnap.data();
        let pureTime = 0; // 🚨 JANGAN GUNAKAN Date.now() SEBAGAI FALLBACK!

        // 🚀 PARSER WAKTU MUTLAK: Deteksi berbagai format Firestore & Timestamp
        pureTime = getPureCreationTime(data);

        return { 
          docUniqueId: docSnap.id, 
          id: docSnap.id,
          ...data, 
          pureTime,
          initialCreationTime: pureTime 
        };
      });

      // 🚨 SORTING LANGSUNG (TERBARU DI ATAS)
      docs.sort((a, b) => (b.pureTime || 0) - (a.pureTime || 0));
      
      setRawOrders(docs);
      setIsLoading(false);
    }, (err) => {
      console.error("Gagal load orders:", err);
      setIsLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // 🚨 CABUT DEDUPLIKASI: Biarkan data tampil apa adanya agar orderan tidak ada yang tersembunyi!
  const cleanOrders = useMemo(() => {
    return rawOrders; // Langsung berikan data yang sudah di-sort
  }, [rawOrders]);

  return { rawOrders, cleanOrders, isLoading };
};
