import React, { useState, useEffect } from 'react';
import { db } from '../../lib/firebase';
import { collection, onSnapshot, getDocs, doc, setDoc } from 'firebase/firestore';
import { GameCatalog, PricelistItem } from '../../types';
import { useApp } from '../../context/AppContext';
import { 
  Gamepad2, Sparkles, ShoppingBag, ShoppingCart, Plus, Minus, CheckCircle, 
  ChevronRight, ArrowRight, X, Clock, HelpCircle, RefreshCw, AlertTriangle
} from 'lucide-react';
import { isGiftClosedTime, isProductGift, GIFT_OPERATIONAL_HOURS } from '../../lib/operatingHours';

interface CatalogProps {
  onAddToCart: (item: any) => void;
  cart: { item: any; qty: number }[];
  onViewCart: () => void;
  selectedGameId?: string | null;
  onClearSelectedGame?: () => void;
}

const DEFAULT_CATALOGS: GameCatalog[] = [
  {
    id: 'cat-roblox-gift',
    title: 'Roblox - Robux & Gamepass Gift',
    category: 'gift',
    imageUrl: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=400&q=80',
    isPopular: true,
    discountTag: 'Populer #1',
    totalSold: 2840,
    pricelists: [
      { id: 'rbx-p1', code: 'RBX-100', name: '100 Robux Fast Via Group / Gamepass', description: 'Pengisian Robux instant via gamepass atau group payout.', price: 15000, originalPrice: 18000, estimatedTime: '5-15 Menit' },
      { id: 'rbx-p2', code: 'RBX-500', name: '500 Robux Fast Via Group / Gamepass', description: 'Pengisian 500 Robux aman legal 100%.', price: 68000, originalPrice: 75000, estimatedTime: '5-15 Menit' },
      { id: 'rbx-p3', code: 'RBX-1000', name: '1,000 Robux Fast Delivery', description: 'Paket Robux 1000 termurah terpercaya.', price: 132000, originalPrice: 145000, estimatedTime: '5-15 Menit' },
      { id: 'rbx-bf1', code: 'RBX-BF-DOUGH', name: 'Permanent Fruit Dough (Blox Fruits)', description: 'Permanent Fruit dikirim langsung in-game.', price: 290000, originalPrice: 320000, estimatedTime: '15 Menit' }
    ]
  },
  {
    id: 'cat-roblox-joko',
    title: 'Roblox Joko Blox Fruits & Rank',
    category: 'joki',
    imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80',
    isPopular: true,
    discountTag: 'Super Cepat',
    totalSold: 1950,
    pricelists: [
      { id: 'rbx-j1', code: 'RBX-LVL-MAX', name: 'Level 1 ➡️ Max Level (Blox Fruits)', description: 'Jasa joko level Blox Fruits full garansi aman.', price: 45000, originalPrice: 60000, estimatedTime: '12-24 Jam' },
      { id: 'rbx-j2', code: 'RBX-CDK', name: 'Unlock Cursed Dual Katana (CDK)', description: 'Jasa joko quest CDK sampai tuntas.', price: 75000, originalPrice: 90000, estimatedTime: '12 Jam' },
      { id: 'rbx-j3', code: 'RBX-GODHUMAN', name: 'Unlock Godhuman Fighting Style', description: 'Jasa joko Godhuman lengkap bahan dan mastery.', price: 85000, originalPrice: 110000, estimatedTime: '24 Jam' }
    ]
  },
  {
    id: 'cat-mlbb-gift',
    title: 'Mobile Legends - Skin & Diamond Gift',
    category: 'gift',
    imageUrl: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80',
    isPopular: true,
    discountTag: 'Diskon 10%',
    totalSold: 1240,
    pricelists: [
      { id: 'ml-p1', code: 'ML-G1', name: 'Skin Normal Gift (269💎)', description: 'Kirim skin MLBB langsung via ID game. Estimasi 1-3 jam.', price: 59000, originalPrice: 65000, estimatedTime: '1-3 Jam' },
      { id: 'ml-p2', code: 'ML-G2', name: 'Skin Elite Gift (599💎)', description: 'Kirim skin Elite MLBB langsung via ID game.', price: 119000, originalPrice: 135000, estimatedTime: '1-3 Jam' },
      { id: 'ml-p3', code: 'ML-G3', name: 'Weekly Diamond Pass (WDP)', description: 'WDP mlbb murah resmi via ID + Server.', price: 27500, originalPrice: 32000, estimatedTime: '10 Menit' }
    ]
  },
  {
    id: 'cat-mlbb-joko',
    title: 'Mobile Legends Joko Rank',
    category: 'joki',
    imageUrl: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=400&q=80',
    isPopular: true,
    discountTag: 'Super Hemat',
    totalSold: 850,
    pricelists: [
      { id: 'ml-j1', code: 'ML-JK1', name: 'Grandmaster ➡️ Epic', description: 'Joko rank per bintang untuk tier Grandmaster.', price: 5000, originalPrice: 7000, estimatedTime: '12 Jam' },
      { id: 'ml-j2', code: 'ML-JK2', name: 'Epic ➡️ Legend', description: 'Joko rank per bintang untuk tier Epic.', price: 8000, originalPrice: 10000, estimatedTime: '24 Jam' },
      { id: 'ml-j3', code: 'ML-JK3', name: 'Legend ➡️ Mythic', description: 'Joko rank per bintang untuk tier Legend.', price: 12000, originalPrice: 15000, estimatedTime: '24 Jam' }
    ]
  },
  {
    id: 'cat-ff-gift',
    title: 'Free Fire - Gift Item & Diamond',
    category: 'gift',
    imageUrl: 'https://images.unsplash.com/photo-1553481187-be93c21490a9?auto=format&fit=crop&w=400&q=80',
    isPopular: false,
    discountTag: 'Murah Banget',
    totalSold: 420,
    pricelists: [
      { id: 'ff-p1', code: 'FF-D1', name: '140 Diamonds Gift', description: 'Top up Diamond Free Fire via ID.', price: 19000, originalPrice: 22000, estimatedTime: '5-15 Menit' },
      { id: 'ff-p2', code: 'FF-D2', name: '355 Diamonds Gift', description: 'Top up Diamond Free Fire via ID.', price: 47000, originalPrice: 55000, estimatedTime: '5-15 Menit' }
    ]
  },
  {
    id: 'cat-ff-joko',
    title: 'Free Fire Joko Rank',
    category: 'joki',
    imageUrl: 'https://images.unsplash.com/photo-1560253023-3ec5d502959f?auto=format&fit=crop&w=400&q=80',
    isPopular: false,
    discountTag: 'Fast Selesai',
    totalSold: 310,
    pricelists: [
      { id: 'ff-j1', code: 'FF-JK1', name: 'Gold ➡️ Platinum', description: 'Joko rank Free Fire tier Gold ke Platinum.', price: 25000, originalPrice: 35000, estimatedTime: '6 Jam' },
      { id: 'ff-j2', code: 'FF-JK2', name: 'Platinum ➡️ Diamond', description: 'Joko rank Free Fire tier Platinum ke Diamond.', price: 45000, originalPrice: 60000, estimatedTime: '12 Jam' }
    ]
  }
];

// Helper function to check product/service availability with full tolerance for different property names from admin
export const isProductAvailable = (product: any): boolean => {
  if (!product) return false;
  
  // Jika produk adalah Gift In Game dan berada di luar jam operasional (11.00 - 22.00 WIB), otomatis tutup semua!
  if (isProductGift(product) && isGiftClosedTime()) {
    return false;
  }

  // Cek flag status aktif (toleransi berbagai variasi properti dari admin)
  const isActive = product.isActive !== false && 
                   product.status !== 'inactive' && 
                   product.status !== 'disabled' &&
                   product.isAvailable !== false &&
                   !product.is_closed &&
                   !product.isClosed;

  // Cek stok jika ada (jika stok tidak didefinisikan, anggap selalu tersedia)
  const hasStock = product.stock === undefined || product.stock === null || Number(product.stock) > 0;

  return isActive && hasStock;
};

export const Catalog: React.FC<CatalogProps> = ({ onAddToCart, cart, onViewCart, selectedGameId, onClearSelectedGame }) => {
  const [showWarningModal, setShowWarningModal] = useState(false);

  useEffect(() => {
    const hasSeen = localStorage.getItem('hasSeenOrderWarning');
    if (!hasSeen) {
      setShowWarningModal(true);
    }
  }, []);

  const handleDismissWarning = () => {
    localStorage.setItem('hasSeenOrderWarning', 'true');
    setShowWarningModal(false);
  };

  const [catalogs, setCatalogs] = useState<GameCatalog[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [selectedCategory, setSelectedCategory] = useState<'gift' | 'joki'>('gift');
  const [selectedGame, setSelectedGame] = useState<GameCatalog | null>(null);

  // Auto-select game if selectedGameId passed from Home popular section
  useEffect(() => {
    if (selectedGameId && catalogs.length > 0) {
      const targetId = selectedGameId.toLowerCase();
      const found = catalogs.find(c => 
        c.id.toLowerCase() === targetId || 
        c.title.toLowerCase() === targetId ||
        c.title.toLowerCase().includes(targetId) ||
        targetId.includes(c.id.toLowerCase())
      );
      if (found) {
        setSelectedGame(found);
        const catLower = (found.category || '').toLowerCase();
        if (catLower.includes('joko') || catLower.includes('joki')) {
          setSelectedCategory('joki');
        } else {
          setSelectedCategory('gift');
        }
      }
    }
  }, [selectedGameId, catalogs]);

  // Operational hours state for Gift products (11:00 - 22:00 WIB)
  const [showGiftTimeWarning, setShowGiftTimeWarning] = useState<boolean>(false);
  const [pendingGiftProduct, setPendingGiftProduct] = useState<{ game: GameCatalog; pkg: PricelistItem; launchDirectly: boolean } | null>(null);
  
  const isCurrentlyGiftClosed = isGiftClosedTime();
  const { orders } = useApp();

  const calculateTotalSold = (game: GameCatalog) => {
    const completedOrders = orders.filter(
      o => (o.catalogId === game.id || o.game_name === game.title) && 
           (o.status === 'SELESAI' || (o.status as string) === 'SUCCESS' || (o as any).paymentStatus === 'PAID')
    );
    return (game.totalSold || 0) + completedOrders.length;
  };

  // Realtime subscription to Firestore 'catalogs' collection
  useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'catalogs'), async (snapshot) => {
      if (snapshot.empty) {
        // If Firestore catalogs collection is completely empty, populate it with DEFAULT_CATALOGS instantly!
        try {
          for (const item of DEFAULT_CATALOGS) {
            await setDoc(doc(db, 'catalogs', item.id), item);
          }
        } catch (err) {
          console.error("Gagal menanamkan katalog default:", err);
        }
        setCatalogs(DEFAULT_CATALOGS);
      } else {
        const fetched: GameCatalog[] = snapshot.docs.map(doc => ({
          id: doc.id,
          ...doc.data()
        } as GameCatalog));
        setCatalogs(fetched);
      }
      setLoading(false);
    }, (err) => {
      console.error("Firestore catalogs subscription error:", err);
      // Fallback on error
      setCatalogs(DEFAULT_CATALOGS);
      setLoading(false);
    });

    return () => unsubscribe();
  }, []);

  // Filter games based on selected category ('gift' | 'joko') with broad tolerance for variations in admin data
  const filteredGames = catalogs.filter((game: any) => {
    const categoryLower = (game.category || '').toLowerCase();
    const typeLower = (game.type || '').toLowerCase();
    const titleLower = (game.title || '').toLowerCase();

    if (selectedCategory === 'joki') {
      return categoryLower.includes('joko') || 
             categoryLower.includes('joki') || 
             typeLower.includes('joko') || 
             typeLower.includes('joki') ||
             titleLower.includes('joko') ||
             titleLower.includes('joki');
    } else {
      return categoryLower.includes('gift') || 
             (!categoryLower.includes('joko') && !categoryLower.includes('joki'));
    }
  });

  const proceedToSelectProduct = (game: GameCatalog, pkg: PricelistItem, launchDirectly: boolean = false) => {
    const flatCompatibleItem = {
      id: `${game.id}__${pkg.id}`,
      game_name: game.title,
      package_name: pkg.name,
      category: game.category,
      price: pkg.price,
      description: pkg.description || '',
      estimated_time: pkg.estimatedTime || 'Sesuai Deskripsi'
    };

    onAddToCart(flatCompatibleItem);

    if (launchDirectly) {
      setSelectedGame(null);
      onViewCart();
    }
  };

  // Map package selection to GameItem-compatible schema with Gift operational hours interceptor
  const handlePackageAddToCart = (game: GameCatalog, pkg: PricelistItem, launchDirectly: boolean = false) => {
    const isGift = isProductGift(game) || isProductGift(pkg);

    if (isGift && isGiftClosedTime()) {
      setPendingGiftProduct({ game, pkg, launchDirectly });
      setShowGiftTimeWarning(true);
      return;
    }

    proceedToSelectProduct(game, pkg, launchDirectly);
  };

  const getLowestPrice = (game: GameCatalog) => {
    if (!game.pricelists || game.pricelists.length === 0) return 0;
    return Math.min(...game.pricelists.map(p => p.price));
  };

  const getCartQty = (gameId: string, pkgId: string) => {
    const cartEntry = cart.find(c => c.item.id === `${gameId}__${pkgId}`);
    return cartEntry ? cartEntry.qty : 0;
  };

  return (
    <div className="space-y-6">
      {/* Peringatan Modal Interaktif */}
      {showWarningModal && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#111b21] border border-rose-500/50 p-6 rounded-3xl max-w-sm w-full text-center shadow-2xl animate-in fade-in zoom-in duration-300">
            <div className="w-16 h-16 bg-rose-500/10 rounded-full flex items-center justify-center mx-auto mb-4 text-rose-400 border border-rose-500/20 shadow-inner">
              <HelpCircle className="w-8 h-8" />
            </div>
            <h3 className="text-base font-black text-blue-400 mb-2 uppercase tracking-wide">⚠️ PERINGATAN PENTING<br/>ENTONG STORE</h3>
            <p className="text-xs text-slate-300 mb-6 leading-relaxed">
              Jika Anda sudah melakukan order, <strong className="text-blue-400">TIDAK PERLU</strong> membuat orderan baru lagi! Silakan langsung hubungi admin melalui fitur Chat. Tindakan iseng atau mempermainkan fitur order secara berulang akan mengakibatkan <strong>AKUN DIBLOKIR / BANNED PERMANEN</strong> dari Entong Store!
            </p>
            <button
              onClick={handleDismissWarning}
              className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-sm transition-all shadow-lg shadow-blue-600/20 flex justify-center items-center gap-2 cursor-pointer"
            >
              <CheckCircle className="w-5 h-5" />
              Saya Mengerti
            </button>
          </div>
        </div>
      )}

      {/* MODAL PERINGATAN INSTAN KLIK GIFT (JAM OPERASIONAL 11.00 - 22.00 WIB) */}
      {showGiftTimeWarning && (
        <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-fade-in">
          <div className="bg-slate-900 border border-amber-500/40 rounded-3xl p-6 max-w-sm w-full text-center shadow-2xl space-y-4">
            <div className="w-14 h-14 bg-amber-500/10 text-amber-400 rounded-full flex items-center justify-center mx-auto text-2xl border border-amber-500/30">
              <Clock className="w-7 h-7" />
            </div>
            
            <div>
              <div className="inline-block px-3 py-1 bg-rose-600/20 border border-rose-500/40 text-rose-400 text-[10px] font-black rounded-full uppercase tracking-wider mb-2">
                🔴 Layanan Gift Sedang Tutup
              </div>
              <h3 className="text-base sm:text-lg font-black text-white">
                Jam Operasional Gift In-Game
              </h3>
            </div>
            
            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed bg-slate-950 p-3.5 rounded-2xl border border-slate-800">
              Jam buka Gift In-Game: <strong className="text-amber-400">{GIFT_OPERATIONAL_HOURS}</strong>.<br/><br/>
              Diluar jam buka tersebut, pemesanan Gift In-Game ditutup otomatis dan akan diproses kembali saat toko buka jam <strong className="text-white">11.00 WIB</strong>.
            </p>

            <div className="flex flex-col gap-2 pt-1">
              <button
                type="button"
                onClick={() => {
                  setShowGiftTimeWarning(false);
                  setPendingGiftProduct(null);
                }}
                className="w-full bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold py-3 rounded-xl transition text-xs cursor-pointer"
              >
                Tutup Peringatan
              </button>
            </div>
          </div>
        </div>
      )}

      {/* INFORMATIONAL OPERATIONAL BANNER FOR GIFT IN GAME */}
      {selectedCategory === 'gift' && (
        isCurrentlyGiftClosed ? (
          <div className="bg-amber-950/40 border border-amber-500/40 rounded-2xl p-4 flex items-center gap-3.5 text-amber-200 shadow-md animate-fade-in">
            <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 bg-rose-600 text-white text-[9px] font-black rounded-md uppercase">
                  🔴 TUTUP
                </span>
                <h4 className="text-xs sm:text-sm font-black text-white">
                  Katalog Gift In-Game Sedang Tutup
                </h4>
              </div>
              <p className="text-[11px] sm:text-xs text-slate-300 mt-1 leading-relaxed">
                Jam operasional Gift In-Game: <strong className="text-amber-400">{GIFT_OPERATIONAL_HOURS}</strong>. Diluar jam tersebut, seluruh katalog item Gift otomatis ditutup.
              </p>
            </div>
          </div>
        ) : (
          <div className="bg-emerald-950/30 border border-emerald-500/30 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 text-emerald-200 animate-fade-in">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              <span className="text-xs font-bold text-slate-200">
                Jam Buka Gift In-Game: <strong className="text-emerald-400">{GIFT_OPERATIONAL_HOURS}</strong> (Layanan Sedang Aktif)
              </span>
            </div>
          </div>
        )
      )}
      
      {/* Category selector (Tabs) */}
      <div className="flex gap-2 p-1.5 bg-slate-900 border border-slate-800 rounded-2xl w-full max-w-sm">
        <button
          onClick={() => setSelectedCategory('gift')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${selectedCategory === 'gift' ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/20' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Sparkles className="w-4 h-4" />
          <span>Gift In Game</span>
          {isCurrentlyGiftClosed && (
            <span className="px-1.5 py-0.2 bg-rose-600 text-white text-[8px] font-black rounded uppercase">
              Tutup
            </span>
          )}
        </button>
        <button
          onClick={() => setSelectedCategory('joki')}
          className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-black tracking-wide flex items-center justify-center gap-2 transition-all active:scale-95 cursor-pointer ${selectedCategory === 'joki' ? 'bg-blue-600 text-white font-black shadow-md shadow-blue-500/20' : 'text-slate-400 hover:text-slate-200'}`}
        >
          <Gamepad2 className="w-4 h-4" />
          <span>Jasa Joko</span>
          <span className="px-1.5 py-0.2 bg-emerald-600 text-white text-[8px] font-black rounded uppercase">
            24 Jam
          </span>
        </button>
      </div>

      {/* Floating cart indicator */}
      {cart.length > 0 && (
        <div className="flex justify-end animate-fade-in">
          <button
            onClick={onViewCart}
            className="px-4 py-2.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs flex items-center gap-2 shadow-lg shadow-blue-500/20 border border-blue-400 transition-all active:scale-95 cursor-pointer"
          >
            <ShoppingCart className="w-4 h-4" />
            Keranjang ({cart.reduce((total, c) => total + c.qty, 0)})
          </button>
        </div>
      )}

      {/* Loading Skeleton */}
      {loading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-5 animate-pulse">
          {[1, 2, 3].map(i => (
            <div key={i} className="bg-slate-900 h-60 rounded-2xl border border-slate-800/80 p-4 space-y-4">
              <div className="w-full h-32 bg-slate-800 rounded-xl" />
              <div className="h-4 bg-slate-800 rounded w-2/3" />
              <div className="h-3 bg-slate-800 rounded w-1/2" />
            </div>
          ))}
        </div>
      ) : filteredGames.length === 0 ? (
        <div className="text-center py-16 bg-slate-900 rounded-2xl border border-slate-800 p-8 max-w-lg mx-auto">
          <Gamepad2 className="w-12 h-12 text-slate-600 mx-auto mb-3" />
          <h3 className="text-base font-bold text-slate-300">Produk Sedang Kosong</h3>
          <p className="text-xs text-slate-500 mt-1">Admin sedang merancang rincian katalog terbaru. Harap kembali dalam beberapa saat.</p>
        </div>
      ) : (
        /* Card Game Grid Layout */
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredGames.map(game => {
            const lowestPrice = getLowestPrice(game);
            const isGiftItem = isProductGift(game);
            const isClosedDueToGiftTime = isGiftItem && isCurrentlyGiftClosed;
            const available = isProductAvailable(game);

            return (
              <div 
                key={game.id} 
                onClick={() => setSelectedGame(game)}
                className="group bg-slate-900 border border-slate-800 hover:border-blue-500/50 rounded-2xl overflow-hidden cursor-pointer shadow-lg transition-all hover:shadow-2xl hover:shadow-blue-500/10 flex flex-col justify-between relative"
              >
                {/* Image & Popular Badge */}
                <div className="relative h-36 w-full overflow-hidden flex-none bg-slate-950 border-b border-slate-800">
                  <img 
                    src={game.imageUrl || "https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=400&q=80"} 
                    alt={game.title} 
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                    referrerPolicy="no-referrer"
                  />
                   <div className="absolute inset-0 bg-gradient-to-t from-slate-950 via-transparent to-transparent opacity-80" />
                  
                   {/* Closed overlay for Gift Operational Hours */}
                   {isClosedDueToGiftTime ? (
                     <div className="absolute inset-0 bg-black/80 backdrop-blur-[2px] flex flex-col items-center justify-center z-10 p-2 text-center">
                       <span className="px-3 py-1.5 bg-rose-600 border border-rose-500 text-white font-black text-[10px] rounded-lg shadow-md uppercase tracking-wider mb-1">
                         🔴 GIFT TUTUP
                       </span>
                       <span className="text-[9px] font-bold text-amber-300">
                         Buka {GIFT_OPERATIONAL_HOURS}
                       </span>
                     </div>
                   ) : !available ? (
                     <div className="absolute inset-0 bg-black/75 backdrop-blur-[1px] flex items-center justify-center z-10">
                       <span className="px-3 py-1.5 bg-rose-600 border border-rose-500 text-white font-black text-[10px] rounded-lg shadow-md uppercase tracking-wider">
                         🔴 TOKO DITUTUP
                       </span>
                     </div>
                   ) : null}

                   {/* Popular Indicator */}
                   {game.isPopular && available && (
                     <span className="absolute top-3 left-3 px-2.5 py-0.5 bg-rose-600 text-white text-[9px] font-black tracking-wide rounded-md uppercase shadow-sm flex items-center gap-1 z-0">
                       👑 Populer
                     </span>
                   )}

                   {/* Discount tag */}
                   {game.discountTag && available && (
                     <span className="absolute top-3 right-3 px-2.5 py-0.5 bg-blue-600 text-white text-[9px] font-black tracking-wide rounded-md uppercase shadow-sm z-0">
                       {game.discountTag}
                     </span>
                   )}
                </div>

                {/* Card Info Body */}
                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-100 leading-snug group-hover:text-blue-400 transition-colors line-clamp-1">
                      {game.title}
                    </h3>
                    {game.category === 'gift' && (
                      <p className="text-[10px] text-slate-500 font-bold mt-1 uppercase flex items-center gap-1">
                        <span>• Gift In Game Direct</span>
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/60">
                    <div>
                      <span className="text-[9px] text-slate-500 uppercase block font-semibold">Mulai Rp</span>
                      <span className="text-sm font-black text-blue-400">
                        {lowestPrice > 0 ? `Rp ${lowestPrice.toLocaleString('id-ID')}` : 'Rp 0'}
                      </span>
                    </div>

                    {calculateTotalSold(game) > 0 && (
                      <span className="px-2 py-0.5 bg-slate-800 border border-slate-700/60 text-slate-400 text-[9px] font-bold rounded-lg uppercase">
                        🔥 {calculateTotalSold(game)}+ Terjual
                      </span>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Modal/Drawer Detail Pricelist */}
      {selectedGame && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            
            {/* Header Modal */}
            <div className="relative h-28 w-full shrink-0">
              <img 
                src={selectedGame.imageUrl} 
                alt={selectedGame.title} 
                className="w-full h-full object-cover"
                referrerPolicy="no-referrer"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-900 to-slate-950/40" />
              <button 
                onClick={() => {
                  setSelectedGame(null);
                  onClearSelectedGame?.();
                }}
                className="absolute top-3 right-3 p-1.5 bg-slate-950/80 hover:bg-slate-900 border border-slate-800/80 text-slate-300 hover:text-white rounded-full transition-all cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
              <div className="absolute bottom-3 left-4 right-4">
                <span className="px-2 py-0.5 bg-blue-500/10 text-blue-400 border border-blue-500/30 text-[9px] font-black rounded-md uppercase tracking-wider">
                  {selectedGame.category === 'gift' ? 'Gift Di Game' : 'Pricelist Joko'}
                </span>
                <h2 className="text-base font-black text-slate-100 tracking-wide mt-1 truncate">
                  {selectedGame.title}
                </h2>
              </div>
            </div>

            {/* Closed Alert Notice Inside Detail Modal */}
            {isProductGift(selectedGame) && isCurrentlyGiftClosed && (
              <div className="p-3 bg-amber-950/60 border-b border-amber-500/30 flex items-center gap-2.5 text-xs text-amber-200 shrink-0">
                <Clock className="w-4 h-4 text-amber-400 shrink-0" />
                <span className="leading-snug">
                  Layanan Gift In-Game <strong>TUTUP</strong>. Jam buka: <strong>{GIFT_OPERATIONAL_HOURS}</strong>.
                </span>
              </div>
            )}

            {/* List Paket Scrollable */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3.5 bg-slate-900">
              {(!selectedGame.pricelists || selectedGame.pricelists.length === 0) ? (
                <p className="text-center py-10 text-xs text-slate-500">Belum ada rincian paket terdaftar.</p>
              ) : (
                selectedGame.pricelists.map(pkg => {
                  const qtyInCart = getCartQty(selectedGame.id, pkg.id);
                  const isGiftItem = isProductGift(selectedGame) || isProductGift(pkg);
                  const isClosedForGift = isGiftItem && isCurrentlyGiftClosed;

                  return (
                    <div 
                      key={pkg.id} 
                      className="bg-slate-950 border border-slate-800/80 hover:border-slate-700 rounded-2xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3 shadow-md"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="px-2 py-0.5 bg-slate-850 text-slate-400 font-mono text-[9px] font-bold rounded-md border border-slate-800">
                            {pkg.code || 'CODE'}
                          </span>
                          <h4 className="text-xs font-black text-slate-100 leading-snug">
                            {pkg.name}
                          </h4>
                        </div>
                        {pkg.description && (
                          <p className="text-[10px] text-slate-400 leading-relaxed max-w-sm">
                            {pkg.description}
                          </p>
                        )}
                        <div className="flex items-center gap-1 text-[9px] text-slate-500">
                          <Clock className="w-3 h-3 text-slate-600" />
                          <span>Estimasi: {pkg.estimatedTime || 'Cepat'}</span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between md:flex-col md:items-end gap-3 pt-2.5 md:pt-0 border-t md:border-t-0 border-slate-800/60">
                        <div className="text-right">
                          {pkg.originalPrice !== undefined && pkg.originalPrice > pkg.price && (
                            <span className="text-[10px] text-slate-500 line-through mr-1 block">
                              Rp {pkg.originalPrice.toLocaleString('id-ID')}
                            </span>
                          )}
                          <span className="text-sm font-black text-blue-400">
                            Rp {pkg.price.toLocaleString('id-ID')}
                          </span>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isClosedForGift ? (
                            <button
                              type="button"
                              onClick={() => setShowGiftTimeWarning(true)}
                              className="px-3.5 py-2 bg-rose-950/60 hover:bg-rose-900/60 border border-rose-800/60 text-rose-400 rounded-xl text-[10px] font-black uppercase tracking-wider shadow flex items-center gap-1 cursor-pointer transition-all active:scale-95"
                            >
                              🔴 GIFT TUTUP ({GIFT_OPERATIONAL_HOURS})
                            </button>
                          ) : !isProductAvailable(selectedGame) ? (
                            <span className="px-3 py-2 bg-red-950/40 border border-red-800/40 text-red-400 rounded-xl text-[10px] font-black uppercase tracking-wider shadow flex items-center gap-1">
                              🔴 TOKO DITUTUP
                            </span>
                          ) : !isProductAvailable(pkg) ? (
                            <span className="px-3.5 py-2 bg-rose-950/50 border border-rose-800/40 text-rose-400 rounded-xl text-[10px] font-black uppercase tracking-wider shadow flex items-center gap-1">
                              🚫 STOK KOSONG
                            </span>
                          ) : (
                            <>
                              {/* Add to cart */}
                              <button
                                type="button"
                                onClick={() => handlePackageAddToCart(selectedGame, pkg, false)}
                                className="px-3 py-1.5 bg-slate-950 hover:bg-slate-900 text-blue-400 border border-blue-500/40 rounded-xl text-[10px] font-black transition-all active:scale-95 flex items-center gap-1 cursor-pointer"
                              >
                                <Plus className="w-3 h-3" />
                                Keranjang {qtyInCart > 0 ? `(${qtyInCart})` : ''}
                              </button>

                              {/* Buy instantly */}
                              <button
                                type="button"
                                onClick={() => handlePackageAddToCart(selectedGame, pkg, true)}
                                className="px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-full text-[10px] font-black transition-all active:scale-95 flex items-center gap-1 shadow-md shadow-blue-500/20 cursor-pointer"
                              >
                                Beli <ArrowRight className="w-3 h-3" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer Modal */}
            <div className="p-4 bg-slate-950 border-t border-slate-800 flex justify-between items-center shrink-0">
              <span className="text-[10px] text-slate-500 leading-tight">
                Pencet **Beli** untuk mengisi data & pembayaran game.
              </span>
              <button 
                onClick={() => {
                  setSelectedGame(null);
                  onClearSelectedGame?.();
                }}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-300 font-bold rounded-xl text-xs transition-all cursor-pointer"
              >
                Tutup
              </button>
            </div>

          </div>
        </div>
      )}

      {/* ROBLOX AVATAR CHECKER MODAL IS REMOVED ENTIRELY */}
    </div>
  );
};

