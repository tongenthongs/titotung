import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext';
import { ShieldCheck, Eye, EyeOff, Lock, User, Phone, CheckCircle, AlertCircle, RefreshCw, AlertTriangle, X } from 'lucide-react';
import { getDeviceHwid, formatTimerHHMMSS } from '../../utils/deviceFingerprint';
import { UserProfile } from '../../types';
import { collection, query, where, getDocs, doc, setDoc } from 'firebase/firestore';
import { signInWithEmailAndPassword, createUserWithEmailAndPassword } from 'firebase/auth';
import { auth, db } from '../../lib/firebase';

interface AuthModalProps {
  onClose?: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ onClose }) => {
  const { login, register, captchaQuestion, refreshCaptcha, isRateLimited, setCurrentUser } = useApp();
  const [isLoginTab, setIsLoginTab] = useState(true);
  
  // HWID Limit Modal state
  const [isLimitModalOpen, setIsLimitModalOpen] = useState(false);
  const [remainingCooldownSeconds, setRemainingCooldownSeconds] = useState(0);

  useEffect(() => {
    let timer: any = null;
    if (isLimitModalOpen && remainingCooldownSeconds > 0) {
      timer = setInterval(() => {
        setRemainingCooldownSeconds(prev => {
          if (prev <= 1) {
            clearInterval(timer);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isLimitModalOpen, remainingCooldownSeconds]);

  // Handle Redirect Result on Mount
  useEffect(() => {
    let isMounted = true;
    const checkRedirectResult = async () => {
      try {
        const { getRedirectResult } = await import('firebase/auth');
        const { auth, syncUserToFirestore } = await import('../../lib/firebase');

        const result = await getRedirectResult(auth);
        if (!isMounted) return;
        if (result?.user) {
          const user = result.user;
          const userData = await syncUserToFirestore(user);

          const activeUserData: UserProfile = {
            id: user.uid,
            uid: user.uid,
            name: userData?.name || user.displayName || 'Pelanggan Entong Store',
            username: userData?.username || (user.email ? user.email.split('@')[0] : `user_${user.uid.slice(0, 5)}`),
            email: user.email || '',
            phone: userData?.phone || '-',
            role: userData?.role || 'CUSTOMER',
            created: userData?.createdAt || userData?.created || new Date().toISOString(),
            ...userData
          };

          localStorage.setItem('entong_active_user', JSON.stringify(activeUserData));
        }
      } catch (err: any) {
        const errMsg = err?.message || String(err || '');
        if (
          !errMsg.includes('Database is closing') && 
          !errMsg.includes('Database is hidden') && 
          !errMsg.includes('closing/hidden') && 
          !errMsg.includes('connection is closing')
        ) {
          console.warn("Redirect Auth notice in AuthModal:", errMsg);
        }
      }
    };
    checkRedirectResult();

    return () => {
      isMounted = false;
    };
  }, []);

  // Form states
  const [identity, setIdentity] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  
  // Register fields
  const [regName, setRegName] = useState('');
  const [regUsername, setRegUsername] = useState('');
  const [regPhone, setRegPhone] = useState('');
  const [regPassword, setRegPassword] = useState('');
  
  // Captcha input
  const [captchaInput, setCaptchaInput] = useState('');
  
  const [errorMsg, setErrorMsg] = useState('');
  const [loading, setLoading] = useState(false);

  const verifyAndProceedLogin = async (userUid: string): Promise<boolean> => {
    try {
      const { doc, getDoc } = await import('firebase/firestore');
      const { signOut } = await import('firebase/auth');
      const { auth, db } = await import('../../lib/firebase');

      // 1. Cek Record User di Firestore
      const userRef = doc(db, 'users', userUid);
      const userSnap = await getDoc(userRef);

      if (userSnap.exists()) {
        const userData = userSnap.data();

        // 🛑 BLOKIR JIKA STATUS USER DI-BAN
        if (userData?.isBanned === true) {
          // Logout paksa dari Firebase Auth
          await signOut(auth);
          
          // Bersihkan cache lokal
          localStorage.removeItem('entong_active_user');
          localStorage.removeItem('entong_local_user');
          if (typeof setCurrentUser === 'function') setCurrentUser(null);

          // Tampilkan pesan penolakan rapi & tahan di panel login
          setErrorMsg("🚫 Akun kamu telah ditangguhkan dari sistem Entong Store karena terdeteksi melakukan pelanggaran. Silakan hubungi admin jika ini adalah kekeliruan.");
          setLoading(false);
          return false;
        }
      }

      return true; // Boleh masuk jika tidak di-ban
    } catch (err) {
      console.error("Error checking ban status during login:", err);
      return true;
    }
  };

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    const trimmedInput = identity.trim().toLowerCase();
    const trimmedPassword = password.trim();

    // 1. VALIDASI CAPTCHA
    if (!captchaInput || parseInt(captchaInput) !== captchaQuestion.answer) {
      setErrorMsg("🚫 Jawaban matematika salah.");
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    if (!trimmedInput || !trimmedPassword) {
      setErrorMsg("🚫 Username dan Password wajib diisi.");
      return;
    }

    setLoading(true);

    try {
      let matchedUserDoc: any = null;
      let targetEmail = trimmedInput;

      // 2. MENCARI AKUN DI DATABASE LOKAL FIRESTORE TERLEBIH DAHULU
      const usersRef = collection(db, 'users');
      
      // Cari via Username / usernameLower
      const qUsernameLower = query(usersRef, where('usernameLower', '==', trimmedInput));
      let snapUsername = await getDocs(qUsernameLower);

      if (snapUsername.empty) {
        const qUsername = query(usersRef, where('username', '==', trimmedInput));
        snapUsername = await getDocs(qUsername);
      }

      if (!snapUsername.empty) {
        matchedUserDoc = { id: snapUsername.docs[0].id, ...snapUsername.docs[0].data() };
        targetEmail = matchedUserDoc.email || `${trimmedInput}@entong.store`;
      } else {
        // Cari via Email
        const qEmail = query(usersRef, where('email', '==', trimmedInput));
        const snapEmail = await getDocs(qEmail);
        if (!snapEmail.empty) {
          matchedUserDoc = { id: snapEmail.docs[0].id, ...snapEmail.docs[0].data() };
          targetEmail = matchedUserDoc.email;
        } else {
          // Cari via Phone
          const qPhone = query(usersRef, where('phone', '==', identity.trim()));
          const snapPhone = await getDocs(qPhone);
          if (!snapPhone.empty) {
            matchedUserDoc = { id: snapPhone.docs[0].id, ...snapPhone.docs[0].data() };
            targetEmail = matchedUserDoc.email || `${trimmedInput}@entong.store`;
          }
        }
      }

      // Fallback hardcoded staff default accounts
      if (!matchedUserDoc) {
        if (trimmedInput === 'ceo_entong' || trimmedInput === 'own' || trimmedInput === 'ceo') {
          matchedUserDoc = {
            id: 'staff_ceo_entong',
            uid: 'staff_ceo_entong',
            name: 'Ceo Entong',
            username: 'ceo_entong',
            email: 'ceo@entong.store',
            password: 'admin123',
            role: 'OWNER',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'ceo@entong.store';
        } else if (trimmedInput === 'admin_entong' || trimmedInput === 'entong' || trimmedInput === 'admin') {
          matchedUserDoc = {
            id: 'staff_admin_entong',
            uid: 'staff_admin_entong',
            name: 'Admin Entong',
            username: 'admin_entong',
            email: 'admin@entong.store',
            password: 'admin123',
            role: 'ADMIN',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'admin@entong.store';
        } else if (trimmedInput === 'kamil') {
          matchedUserDoc = {
            id: 'staff_kamil',
            uid: 'staff_kamil',
            name: 'kamil',
            username: 'kamil',
            email: 'kamil@entong.store',
            password: 'mafiatanah',
            role: 'STAFF',
            isStaff: true,
            isBanned: false
          };
          targetEmail = 'kamil@entong.store';
        }
      }

      // 3. 🚨 LOGIKA HARD BYPASS KHUSUS UNTUK STAF / ADMIN / OWNER
      if (matchedUserDoc && (matchedUserDoc.isStaff === true || matchedUserDoc.role !== 'CUSTOMER')) {
        
        // CEK BLOKIR
        if (matchedUserDoc.isBanned) {
          setErrorMsg("🚫 Akun staf ini telah ditangguhkan.");
          setLoading(false);
          return;
        }

        // 🔥 COCOKKAN PASSWORD DARI INPUT DENGAN DATABASE FIRESTORE (KUNCI UTAMA)
        if (matchedUserDoc.password === trimmedPassword) {
          
          // Coba sinkronisasi ke Firebase Auth di background (TIDAK MEMBLOKIR LOGIN JIKA GAGAL)
          try {
            await signInWithEmailAndPassword(auth, targetEmail, trimmedPassword);
          } catch (firebaseErr: any) {
            if (firebaseErr.code === 'auth/user-not-found' || firebaseErr.code === 'auth/invalid-credential' || firebaseErr.code === 'auth/invalid-email') {
               try {
                 await createUserWithEmailAndPassword(auth, targetEmail, trimmedPassword);
               } catch (regErr) {
                 console.warn("Auto-register staf gagal di background, namun login tetap dilanjutkan karena otorisasi Firestore berhasil.");
               }
            }
          }

          // ✅ HARD BYPASS: LANGSUNG IZINKAN MASUK (APAPUN HASIL FIREBASE AUTH DI ATAS)
          const activeStaffSession = {
            ...matchedUserDoc,
            uid: matchedUserDoc.uid || matchedUserDoc.id
          };
          
          localStorage.setItem('entong_active_user', JSON.stringify(activeStaffSession));
          localStorage.setItem('entong_local_user', JSON.stringify(activeStaffSession));
          if (typeof setCurrentUser === 'function') setCurrentUser(activeStaffSession);
          
          alert(`Berhasil masuk sebagai ${activeStaffSession.name} (${activeStaffSession.role})`);
          setLoading(false);
          if (onClose) onClose();
          return;
        } else {
          // Jika password di Firestore salah
          setErrorMsg("🚫 Password akun staf yang dimasukkan salah.");
          setLoading(false);
          refreshCaptcha();
          setCaptchaInput('');
          return;
        }
      }

      // 4. ALUR LOGIN NORMAL UNTUK CUSTOMER
      const res = await login(identity.trim(), trimmedPassword);
      if (res.success) {
        if (onClose) onClose();
      } else {
        setErrorMsg(res.error || '🚫 Password atau akun yang Anda masukkan salah.');
        refreshCaptcha();
        setCaptchaInput('');
      }
    } catch (error: any) {
      console.error("Login Error:", error);
      if (error.code === 'auth/wrong-password' || error.code === 'auth/invalid-credential') {
          setErrorMsg("🚫 Password yang Anda masukkan salah.");
      } else if (error.code === 'auth/user-not-found') {
          setErrorMsg("🚫 Akun tidak terdaftar di sistem.");
      } else {
          setErrorMsg(`🚫 Gagal login: ${error.message || 'Terjadi kesalahan'}`);
      }
      refreshCaptcha();
      setCaptchaInput('');
    } finally {
      setLoading(false);
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (parseInt(captchaInput) !== captchaQuestion.answer) {
      setErrorMsg('Jawaban Captcha Matematika salah! Silakan coba lagi.');
      refreshCaptcha();
      setCaptchaInput('');
      return;
    }

    if (!regName || !regUsername || !regPhone || !regPassword) {
      setErrorMsg('Semua field form registrasi wajib diisi!');
      return;
    }

    const phoneDigits = regPhone.replace(/\D/g, '');
    if (phoneDigits.length < 10) {
      setErrorMsg('Nomor WhatsApp wajib diisi minimal 10 angka!');
      return;
    }

    if (regPassword.length < 1) {
      setErrorMsg('Password wajib diisi!');
      return;
    }

    setLoading(true);
    const hwid = getDeviceHwid();
    const res = await register(regName, regUsername, regPhone, regPassword, hwid);
    setLoading(false);

    if (res.success) {
      if (onClose) onClose();
    } else {
      if (res.error === 'COOLDOWN_LIMIT' && res.remainingSeconds) {
        setRemainingCooldownSeconds(res.remainingSeconds);
        setIsLimitModalOpen(true);
        refreshCaptcha();
        setCaptchaInput('');
      } else {
        setErrorMsg(res.error || 'Registrasi gagal.');
        refreshCaptcha();
        setCaptchaInput('');
      }
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] flex flex-col justify-end md:justify-center md:items-center bg-black/80 backdrop-blur-sm p-0 md:p-4 overflow-y-auto animate-in fade-in duration-200">
      
      {/* Backdrop touch dismiss on mobile / click outside */}
      <div 
        className="fixed inset-0 -z-10" 
        onClick={onClose} 
      />

      <div className="w-full max-w-full md:max-w-md bg-[#0B0F19] rounded-t-3xl md:rounded-2xl border-t md:border border-slate-800 shadow-2xl text-slate-100 relative max-h-[92vh] flex flex-col overflow-hidden animate-in slide-in-from-bottom-8 md:zoom-in-95 duration-200">
        
        {/* Mobile Drag Indicator */}
        <div className="md:hidden flex items-center justify-center pt-3 pb-1">
          <div className="w-12 h-1 bg-slate-700 rounded-full" />
        </div>

        {/* Close Button if onClose is provided */}
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="absolute top-3.5 right-3.5 p-2 bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-white rounded-full transition z-10 border border-slate-700/60 cursor-pointer"
            title="Tutup"
          >
            <X className="w-4 h-4" />
          </button>
        )}

        {/* Scrollable Container */}
        <div className="overflow-y-auto flex-1 custom-scrollbar">

          {/* Header Modal */}
          <div className="pt-5 pb-4 px-6 text-center relative border-b border-slate-800/60 bg-gradient-to-b from-blue-600/10 to-transparent">
            <div className="mx-auto w-14 h-14 bg-[#151B2B] border border-blue-500/30 rounded-2xl flex items-center justify-center mb-3 text-blue-400 shadow-lg shadow-blue-600/10">
              <ShieldCheck className="w-7 h-7 text-blue-400" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black tracking-wider text-white">
              ENTONG <span className="text-blue-500">STORE</span>
            </h1>
            <p className="text-[10px] text-slate-400 mt-1 uppercase tracking-widest font-semibold">
              OFFICIAL GAME & TOP UP PORTAL
            </p>
          </div>

          {/* 1-CLICK GOOGLE LOGIN - HIGH PRIORITY */}
          <div className="px-6 pt-5 pb-1">
            <button
              type="button"
              onClick={async () => {
                setErrorMsg('');
                setLoading(true);

                try {
                  const { signInWithPopup, signInWithRedirect, GoogleAuthProvider } = await import('firebase/auth');
                  const { auth } = await import('../../lib/firebase');
                  
                  const provider = new GoogleAuthProvider();
                  provider.setCustomParameters({ prompt: 'select_account' });

                  const isAiStudioEnv = typeof window !== 'undefined' && (
                    window.location.hostname.includes('aistudio') || 
                    window.location.href.includes('applet-auth-bridge') ||
                    window.location.href.includes('aistudio.google.com') ||
                    window.self !== window.top
                  );

                  if (isAiStudioEnv) {
                    await signInWithRedirect(auth, provider);
                    return;
                  }
                  
                  const result = await signInWithPopup(auth, provider);
                  const user = result.user;

                  if (user) {
                    const canProceed = await verifyAndProceedLogin(user.uid);
                    if (!canProceed) return;

                    const { syncUserToFirestore } = await import('../../lib/firebase');
                    const userData = await syncUserToFirestore(user);

                    const activeUserData: UserProfile = {
                      id: user.uid,
                      uid: user.uid,
                      name: userData?.name || user.displayName || 'Pelanggan Entong Store',
                      username: userData?.username || (user.email ? user.email.split('@')[0] : `user_${user.uid.slice(0, 5)}`),
                      email: user.email || '',
                      phone: userData?.phone || '-',
                      role: userData?.role || 'CUSTOMER',
                      created: userData?.createdAt || userData?.created || new Date().toISOString(),
                      ...userData
                    };
                    
                    localStorage.setItem('entong_active_user', JSON.stringify(activeUserData));
                    if (typeof setCurrentUser === 'function') setCurrentUser(activeUserData);
                    if (onClose) onClose();
                  }
                } catch (error: any) {
                  console.error("Google Auth Error:", error);

                  if (error.code === 'auth/popup-closed-by-user') {
                    setErrorMsg('Proses login dibatalkan. Klik tombol lagi jika ingin mencoba masuk.');
                  } else if (error.code === 'auth/popup-blocked') {
                    setErrorMsg('Pop-up diblokir. Izinkan pop-up di browser Anda.');
                  } else {
                    setErrorMsg(error.message || 'Gagal login dengan Google.');
                  }
                } finally {
                  setLoading(false);
                }
              }}
              disabled={loading}
              className="w-full py-3.5 bg-white hover:bg-slate-100 text-black font-black rounded-xl text-xs transition-all duration-200 shadow-xl border border-slate-200 flex items-center justify-center gap-2.5 active:scale-[0.98] disabled:opacity-50 cursor-pointer"
            >
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="Google" className="w-5 h-5" />
              <span>MASUK CEPAT 1-KLIK GOOGLE</span>
            </button>
            
            {/* Divider */}
            <div className="flex items-center gap-3 my-4">
              <div className="h-px bg-slate-800 flex-1" />
              <span className="text-xs text-slate-500 font-bold uppercase tracking-wider">ATAU MANUAL</span>
              <div className="h-px bg-slate-800 flex-1" />
            </div>
          </div>

          {/* Tab Masuk / Daftar */}
          <div className="grid grid-cols-2 border-b border-slate-800 bg-[#0B0F19] px-6">
            <button
              onClick={() => { setIsLoginTab(true); setErrorMsg(''); refreshCaptcha(); }}
              className={`py-3 text-xs sm:text-sm font-black transition-all duration-200 border-b-2 text-center cursor-pointer ${
                isLoginTab
                  ? 'border-blue-600 text-blue-500'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              Masuk Akun
            </button>
            <button
              onClick={() => { setIsLoginTab(false); setErrorMsg(''); refreshCaptcha(); }}
              className={`py-3 text-xs sm:text-sm font-black transition-all duration-200 border-b-2 text-center cursor-pointer ${
                !isLoginTab
                  ? 'border-blue-600 text-blue-500'
                  : 'border-transparent text-slate-500 hover:text-slate-300'
              }`}
            >
              Daftar Baru
            </button>
          </div>

          {/* Form Body Content */}
          <div className="p-6 space-y-4">
            {errorMsg && (
              <div className="p-3.5 bg-rose-500/10 border border-rose-500/30 rounded-xl flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                <div className="text-xs text-rose-300 font-medium leading-relaxed">
                  {errorMsg}
                </div>
              </div>
            )}

            {isRateLimited && (
              <div className="p-3 bg-amber-950/60 border border-amber-500/50 rounded-xl text-amber-200 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 text-amber-400" />
                <span>Rate limit aktif. Terlalu banyak percobaan dalam waktu singkat.</span>
              </div>
            )}

            {isLoginTab ? (
              /* LOGIN FORM */
              <form onSubmit={handleLoginSubmit} className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                    USERNAME / EMAIL
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required
                      value={identity}
                      onChange={e => setIdentity(e.target.value)}
                      placeholder="Contoh: user_game atau email@gmail.com"
                      className="w-full pl-10 pr-4 py-3 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1.5 uppercase tracking-wider">
                    PASSWORD
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={password}
                      onChange={e => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-3 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500 transition-colors"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {/* Verifikasi Captcha */}
                <div className="bg-[#151B2B] p-3 rounded-xl border border-slate-800 flex items-center justify-between gap-3 shadow-inner">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-400 shrink-0">Verifikasi:</span>
                    <div className="bg-[#0B0F19] px-2.5 py-1 rounded-lg border border-slate-800 font-mono text-sm font-black text-blue-400 tracking-wider">
                      {captchaQuestion.num1} {captchaQuestion.op || '+'} {captchaQuestion.num2} = ?
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="number"
                      required
                      value={captchaInput}
                      onChange={e => setCaptchaInput(e.target.value)}
                      placeholder="Jawaban"
                      className="w-full px-2.5 py-1.5 bg-[#0B0F19] border border-slate-800 rounded-lg text-xs font-bold text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={refreshCaptcha}
                      className="p-1.5 text-slate-400 hover:text-blue-400 bg-[#0B0F19] rounded-lg border border-slate-800 shrink-0 cursor-pointer"
                      title="Ganti Soal"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/30 disabled:opacity-50 mt-2 cursor-pointer"
                >
                  {loading ? 'Memproses Masuk...' : 'Masuk ke Portal'}
                </button>
              </form>
            ) : (
              /* REGISTER FORM */
              <form onSubmit={handleRegisterSubmit} className="space-y-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 uppercase tracking-wider">
                    NAMA LENGKAP
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required
                      value={regName}
                      onChange={e => setRegName(e.target.value)}
                      placeholder="Contoh: Budi Santoso"
                      className="w-full pl-10 pr-4 py-2.5 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 uppercase tracking-wider">
                    USERNAME AKUN
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <User className="w-4 h-4" />
                    </span>
                    <input
                      type="text"
                      required
                      value={regUsername}
                      onChange={e => setRegUsername(e.target.value)}
                      placeholder="Contoh: budigamer99"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 uppercase tracking-wider">
                    NOMOR WHATSAPP (FORMAT INDO)
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Phone className="w-4 h-4" />
                    </span>
                    <input
                      type="tel"
                      required
                      value={regPhone}
                      onChange={e => setRegPhone(e.target.value)}
                      placeholder="Contoh: 085612345678"
                      className="w-full pl-10 pr-3.5 py-2.5 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <p className="text-[10px] text-amber-400 mt-1 leading-relaxed">
                    ⚠️ Wajib isi nomor WhatsApp aktif minimal 10 digit.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-300 mb-1 uppercase tracking-wider">
                    PASSWORD
                  </label>
                  <div className="relative">
                    <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-500">
                      <Lock className="w-4 h-4" />
                    </span>
                    <input
                      type={showPassword ? 'text' : 'password'}
                      required
                      value={regPassword}
                      onChange={e => setRegPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-10 py-2.5 bg-[#151B2B] border border-slate-800 rounded-xl text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-500 hover:text-slate-300 cursor-pointer"
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <p className="text-[10px] text-slate-500 mt-0.5">Minimal 6 karakter.</p>
                </div>

                {/* Verifikasi Captcha */}
                <div className="bg-[#151B2B] p-3 rounded-xl border border-slate-800 flex items-center justify-between gap-3 shadow-inner">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-blue-400 shrink-0">Verifikasi:</span>
                    <div className="bg-[#0B0F19] px-2.5 py-1 rounded-lg border border-slate-800 font-mono text-sm font-black text-blue-400 tracking-wider">
                      {captchaQuestion.num1} {captchaQuestion.op || '+'} {captchaQuestion.num2} = ?
                    </div>
                  </div>
                  <div className="flex items-center gap-2 flex-1">
                    <input
                      type="number"
                      required
                      value={captchaInput}
                      onChange={e => setCaptchaInput(e.target.value)}
                      placeholder="Jawaban"
                      className="w-full px-2.5 py-1.5 bg-[#0B0F19] border border-slate-800 rounded-lg text-xs font-bold text-slate-100 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="button"
                      onClick={refreshCaptcha}
                      className="p-1.5 text-slate-400 hover:text-blue-400 bg-[#0B0F19] rounded-lg border border-slate-800 shrink-0 cursor-pointer"
                      title="Ganti Soal"
                    >
                      <RefreshCw className="w-3.5 h-3.5 text-blue-400" />
                    </button>
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3.5 bg-blue-600 hover:bg-blue-500 text-white font-black rounded-xl text-xs uppercase tracking-wider transition-all duration-200 shadow-lg shadow-blue-600/30 disabled:opacity-50 mt-1 cursor-pointer"
                >
                  {loading ? 'Mendaftarkan Akun...' : 'Daftar & Masuk Portal'}
                </button>
              </form>
            )}
          </div>

          {/* Footer Bantuan */}
          <div className="p-4 bg-[#0B0F19] border-t border-slate-800/80 flex flex-col sm:flex-row gap-2.5 items-center justify-center">
            <a
              href="https://www.youtube.com/shorts/BnWe-v5mI2M?feature=share"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-rose-500/10 text-rose-400 hover:bg-rose-500/20 border border-rose-500/30 rounded-xl text-xs font-bold transition-colors shadow-sm w-full sm:w-auto justify-center"
            >
              🎬 Tutorial Cara Order
            </a>
            <a
              href="https://www.sientong.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 px-4 py-2 bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border border-emerald-500/30 rounded-xl text-xs font-bold transition-colors shadow-sm w-full sm:w-auto justify-center"
            >
              💬 Butuh Bantuan Login?
            </a>
          </div>
        </div>
      </div>

      {/* Modal Limit Registrasi HWID */}
      {isLimitModalOpen && (
        <div className="fixed inset-0 z-[100000] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
          <div className="bg-[#0B0F19] border border-slate-800 rounded-2xl p-6 max-w-md w-full text-center space-y-4 shadow-2xl animate-in fade-in zoom-in-95 duration-200">
            <div className="w-16 h-16 rounded-full bg-amber-500/10 text-amber-400 border border-amber-500/30 flex items-center justify-center mx-auto text-2xl">
              <AlertTriangle className="w-8 h-8 text-amber-400" />
            </div>

            <h3 className="font-bold text-lg text-white">Batas Registrasi Tercapai</h3>

            <p className="text-slate-300 text-sm leading-relaxed">
              Kamu buat akun terlalu banyak, coba lagi setelah:
            </p>

            {/* Dynamic Digital Timer */}
            <div className="bg-[#151B2B] rounded-xl p-4 border border-slate-800 font-mono text-2xl font-extrabold text-amber-400 tracking-wider">
              {formatTimerHHMMSS(remainingCooldownSeconds)}
            </div>

            <p className="text-xs text-slate-500">
              Perangkat kamu terdeteksi telah mencapai batas pembuatan akun otomatis. Silakan gunakan akun yang sudah ada.
            </p>

            <button
              onClick={() => setIsLimitModalOpen(false)}
              className="w-full bg-slate-800 hover:bg-slate-700 text-white font-bold py-2.5 rounded-xl transition text-sm active:scale-95 cursor-pointer"
            >
              Mengerti
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
