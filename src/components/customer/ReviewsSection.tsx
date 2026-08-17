import React, { useState, useEffect } from 'react';
import { db } from '../../lib/firebase';
import { collection, query, orderBy, limit, startAfter, getDocs, getCountFromServer, doc, updateDoc, increment, DocumentData, QueryDocumentSnapshot } from 'firebase/firestore';
import { ReviewItem } from '../../types';
import { Star, ThumbsUp, CheckCircle, MessageSquare, Filter, ShieldCheck, EyeOff, Loader2 } from 'lucide-react';

export const maskCustomerName = (name: string): string => {
  if (!name || name.trim() === '') return 'Anonim';
  const clean = name.trim();
  if (clean.length <= 2) return `${clean.charAt(0)}***`;
  const first = clean.charAt(0);
  const last = clean.charAt(clean.length - 1);
  const middle = '*'.repeat(Math.min(clean.length - 2, 3));
  return `${first}${middle}${last}`;
};

export const formatReviewDate = (dateVal: any): string => {
  if (!dateVal) return 'Baru saja';
  try {
    if (typeof dateVal?.toDate === 'function') {
      return dateVal.toDate().toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    if (dateVal?.seconds) {
      return new Date(dateVal.seconds * 1000).toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
    const parsed = new Date(dateVal);
    if (!isNaN(parsed.getTime())) {
      return parsed.toLocaleDateString('id-ID', {
        day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit'
      });
    }
  } catch (e) {
    console.error("Date Format Error:", e);
  }
  return 'Baru saja';
};

export const ReviewsSection: React.FC = () => {
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [lastVisible, setLastVisible] = useState<QueryDocumentSnapshot<DocumentData> | null>(null);
  const [hasMore, setHasMore] = useState<boolean>(true);
  const [totalCount, setTotalCount] = useState<number>(0);

  const [helpfulClicked, setHelpfulClicked] = useState<string[]>([]);
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  useEffect(() => {
    let isMounted = true;
    async function fetchInitialReviews() {
      try {
        setIsLoading(true);
        // Get total count using server aggregation without fetching all payloads
        const countSnap = await getCountFromServer(collection(db, 'reviews'));
        if (isMounted) {
          setTotalCount(countSnap.data().count);
        }

        const q = query(
          collection(db, 'reviews'),
          orderBy('createdAt', 'desc'),
          limit(10)
        );

        const snapshot = await getDocs(q);
        if (!snapshot.empty) {
          const list = snapshot.docs
            .map(docSnap => {
              const data = docSnap.data();
              return {
                id: docSnap.id,
                ...data,
                helpfulCount: data.helpfulCount || 0
              } as ReviewItem;
            })
            .filter(r => r.rating >= 4);

          if (isMounted) {
            setReviews(list);
            setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
            setHasMore(snapshot.docs.length === 10);
          }
        } else {
          if (isMounted) {
            setReviews([]);
            setHasMore(false);
          }
        }
      } catch (err) {
        console.error("Gagal load reviews:", err);
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchInitialReviews();

    const saved = localStorage.getItem('helpful_reviews');
    if (saved) {
      try {
        setHelpfulClicked(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLoadMore = async () => {
    if (!lastVisible || isLoadingMore || !hasMore) return;
    try {
      setIsLoadingMore(true);
      const q = query(
        collection(db, 'reviews'),
        orderBy('createdAt', 'desc'),
        startAfter(lastVisible),
        limit(10)
      );
      const snapshot = await getDocs(q);
      if (!snapshot.empty) {
        const moreList = snapshot.docs
          .map(docSnap => {
            const data = docSnap.data();
            return {
              id: docSnap.id,
              ...data,
              helpfulCount: data.helpfulCount || 0
            } as ReviewItem;
          })
          .filter(r => r.rating >= 4);

        setReviews(prev => [...prev, ...moreList]);
        setLastVisible(snapshot.docs[snapshot.docs.length - 1]);
        setHasMore(snapshot.docs.length === 10);
      } else {
        setHasMore(false);
      }
    } catch (err) {
      console.error("Gagal load more reviews:", err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const handleHelpful = async (reviewId: string) => {
    if (helpfulClicked.includes(reviewId)) return;

    try {
      const reviewRef = doc(db, 'reviews', reviewId);
      await updateDoc(reviewRef, {
        helpfulCount: increment(1)
      });
      const newList = [...helpfulClicked, reviewId];
      setHelpfulClicked(newList);
      localStorage.setItem('helpful_reviews', JSON.stringify(newList));
    } catch (err) {
      console.error('Gagal menambah helpful:', err);
    }
  };

  const getRelativeTime = (dateVal: any) => {
    if (!dateVal) return 'Baru saja';
    try {
      let date: Date | null = null;
      if (typeof dateVal?.toDate === 'function') {
        date = dateVal.toDate();
      } else if (dateVal?.seconds) {
        date = new Date(dateVal.seconds * 1000);
      } else {
        const parsed = new Date(dateVal);
        if (!isNaN(parsed.getTime())) {
          date = parsed;
        }
      }

      if (date && !isNaN(date.getTime())) {
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffMins = Math.floor(diffMs / 60000);
        const diffHrs = Math.floor(diffMs / 3600000);
        const diffDays = Math.floor(diffMs / 86400000);

        if (diffMins < 1) return 'Baru saja';
        if (diffMins < 60) return `${diffMins} menit yang lalu`;
        if (diffHrs < 24) return `${diffHrs} jam yang lalu`;
        if (diffDays === 1) return 'Kemarin';
        if (diffDays < 7) return `${diffDays} hari yang lalu`;
        
        return date.toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' });
      }
    } catch (e) {
      console.error("Relative Time Error:", e);
    }
    return 'Baru saja';
  };

  const getParseableTime = (ts: any): number => {
    if (!ts) return 0;
    if (typeof ts?.toDate === 'function') return ts.toDate().getTime();
    if (ts?.seconds) return ts.seconds * 1000;
    const d = new Date(ts);
    return isNaN(d.getTime()) ? 0 : d.getTime();
  };

  const sortedReviews = [...reviews].sort((a, b) => {
    const timeA = getParseableTime(a.createdAt);
    const timeB = getParseableTime(b.createdAt);
    if (sortOrder === 'newest') {
      return timeB - timeA;
    } else {
      return timeA - timeB;
    }
  });

  const getAvatarInitial = (name: string) => {
    if (!name) return 'U';
    const cleanName = name.replace(/[*]/g, '').trim();
    return (cleanName[0] || name[0] || 'U').toUpperCase();
  };

  return (
    <div className="space-y-6 pt-4 pb-12">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="w-2.5 h-2.5 rounded-full bg-blue-500 animate-pulse"></span>
            <span className="text-[10px] text-blue-400 font-extrabold uppercase tracking-wider">Review Live Pelanggan</span>
          </div>
          <h2 className="text-xl font-black text-slate-100 flex items-center gap-2">
            ⭐ Review dari Pembeli <span className="text-slate-400 text-xs font-normal">({totalCount > 0 ? totalCount.toLocaleString('id-ID') : reviews.length} Ulasan)</span>
          </h2>
          <p className="text-xs text-slate-400 mt-1">Pengalaman langsung dari pembeli terverifikasi Entong Store.</p>
        </div>

        {/* SUMMARY BADGE & FILTER */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* SORT DROPDOWN */}
          <div className="flex items-center gap-1.5 bg-[#151B2B] border border-slate-800 p-2 rounded-2xl">
            <Filter className="w-3.5 h-3.5 text-blue-400 ml-1" />
            <select
              value={sortOrder}
              onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
              className="bg-transparent text-xs font-extrabold text-slate-200 focus:outline-none cursor-pointer pr-2"
            >
              <option value="newest" className="bg-[#151B2B] text-slate-100">📌 Terbaru</option>
              <option value="oldest" className="bg-[#151B2B] text-slate-100">⌛ Terlama</option>
            </select>
          </div>

          <div className="bg-[#151B2B] border border-slate-800/80 p-3.5 rounded-2xl flex items-center gap-4 flex-1 md:flex-none">
            <div className="text-center">
              <div className="text-2xl font-black text-blue-400">5.0</div>
              <div className="text-[9px] text-slate-400 uppercase font-bold tracking-wider">Rating Toko</div>
            </div>
            <div className="h-8 w-px bg-slate-800" />
            <div className="space-y-1">
              <div className="flex items-center gap-1">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} className="w-3.5 h-3.5 fill-[#FFD700] text-[#FFD700]" />
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {isLoading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[...Array(4)].map((_, i) => (
            <div key={i} className="bg-[#151B2B] border border-slate-800/80 rounded-2xl p-5 animate-pulse space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-800" />
                  <div className="space-y-2">
                    <div className="w-28 h-3 bg-slate-800 rounded" />
                    <div className="w-20 h-2 bg-slate-800 rounded" />
                  </div>
                </div>
                <div className="w-16 h-6 bg-slate-800 rounded-xl" />
              </div>
              <div className="h-16 bg-slate-800/60 rounded-xl" />
              <div className="flex justify-between items-center pt-2 border-t border-slate-800/60">
                <div className="w-32 h-4 bg-slate-800 rounded" />
                <div className="w-20 h-7 bg-slate-800 rounded-xl" />
              </div>
            </div>
          ))}
        </div>
      ) : sortedReviews.length === 0 ? (
        <div className="text-center py-12 bg-[#151B2B] rounded-2xl border border-slate-800 p-8">
          <MessageSquare className="w-10 h-10 text-slate-600 mx-auto mb-3" />
          <h3 className="text-sm font-bold text-slate-300">Belum Ada Ulasan Publik</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm mx-auto">Review akan segera muncul secara realtime begitu pesanan dikonfirmasi selesai.</p>
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {sortedReviews.map((rev) => {
              const hasLiked = helpfulClicked.includes(rev.id);
              const isAnon = (rev as any).isAnonymous === true;
              const displayName = isAnon 
                ? ((rev as any).maskedName || maskCustomerName(rev.userName || rev.customerName || '') || 'Anonim (Pelanggan Entong Store)')
                : (rev.userName || rev.customerName || 'Pelanggan');

              return (
                <div 
                  key={rev.id} 
                  className="bg-[#151B2B] hover:bg-slate-800/60 border border-slate-800/80 rounded-2xl p-5 shadow-md flex flex-col justify-between transition-all group duration-300 relative overflow-hidden"
                >
                  <div className="absolute top-0 right-0 w-24 h-24 bg-gradient-to-bl from-blue-600/10 to-transparent pointer-events-none rounded-bl-full" />
                  
                  <div>
                    {/* CARD HEADER */}
                    <div className="flex items-start justify-between gap-3 mb-4">
                      <div className="flex items-center gap-3 min-w-0">
                        {/* Avatar Initial */}
                        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-blue-600 to-sky-500 border border-blue-500/30 flex items-center justify-center text-sm font-black text-white shadow-sm shrink-0 uppercase">
                          {getAvatarInitial(rev.userName || rev.customerName || (displayName ? displayName : ''))}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="text-xs font-bold text-slate-200 truncate">{displayName}</h4>
                            <span className="inline-block px-1.5 py-0.5 bg-blue-500/10 border border-blue-500/20 rounded text-[9px] font-extrabold text-blue-400 uppercase scale-90 shrink-0">
                              VERIFIED BUY
                            </span>
                          </div>
                          <p className="text-[10px] text-slate-400 font-medium mt-0.5">
                            {getRelativeTime(rev.createdAt)} • {formatReviewDate(rev.createdAt)}
                          </p>
                        </div>
                      </div>

                      {/* Star Rating Display */}
                      <div className="flex items-center gap-0.5 shrink-0 bg-slate-900/50 px-2 py-1 rounded-xl border border-slate-800/40">
                        {[...Array(5)].map((_, i) => (
                          <Star 
                            key={i} 
                            className={`w-3.5 h-3.5 ${i < rev.rating ? 'fill-[#FFD700] text-[#FFD700]' : 'text-slate-700'}`} 
                          />
                        ))}
                      </div>
                    </div>

                    {/* Comment Body */}
                    <div className="bg-[#0B0F19]/60 p-3 rounded-xl border border-slate-800/60 mb-4">
                      <p className="text-xs text-slate-200 leading-relaxed font-medium italic break-words">
                        "{rev.comment}"
                      </p>
                    </div>
                  </div>

                  {/* CARD FOOTER */}
                  <div className="flex items-center justify-between gap-3 pt-3 border-t border-slate-800/60 mt-auto">
                    {/* Badge Nama Produk + Game */}
                    <div className="flex items-center gap-1.5 min-w-0 flex-1">
                      <span className="px-2.5 py-1 bg-slate-900 border border-slate-800 text-slate-300 text-[10px] font-bold rounded-xl truncate uppercase flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-400" />
                        {rev.productName || 'Layanan Joko'} <span className="text-slate-400 font-normal">({rev.gameTitle || 'Entong Store'})</span>
                      </span>
                    </div>

                    {/* Helpful Button */}
                    <button
                      onClick={() => handleHelpful(rev.id)}
                      disabled={hasLiked}
                      className={`px-3 py-1.5 rounded-xl text-[10px] font-bold flex items-center gap-1.5 transition-all shadow shrink-0 border cursor-pointer ${
                        hasLiked 
                          ? 'bg-blue-600/10 border-blue-500/30 text-blue-400 cursor-not-allowed'
                          : 'bg-slate-900 hover:bg-slate-800 border-slate-800 hover:border-slate-700 text-slate-400 hover:text-slate-200 active:scale-95'
                      }`}
                    >
                      <ThumbsUp className={`w-3 h-3 ${hasLiked ? 'fill-blue-400 text-blue-400' : ''}`} />
                      <span>Membantu?</span>
                      {rev.helpfulCount > 0 && (
                        <span className="bg-slate-800 px-1.5 py-0.5 rounded-md font-extrabold text-[9px] text-blue-400">
                          {rev.helpfulCount}
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {hasMore && (
            <div className="text-center pt-4">
              <button
                onClick={handleLoadMore}
                disabled={isLoadingMore}
                className="px-6 py-3 bg-[#151B2B] hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-blue-400 font-extrabold text-xs rounded-xl shadow-lg transition-all flex items-center justify-center gap-2 mx-auto cursor-pointer active:scale-95"
              >
                {isLoadingMore ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Memuat Ulasan Lainnya...</span>
                  </>
                ) : (
                  <span>Muat Lebih Banyak Ulasan ({totalCount > reviews.length ? `${totalCount - reviews.length} lagi` : ''})</span>
                )}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

export const Testimoni = ReviewsSection;
