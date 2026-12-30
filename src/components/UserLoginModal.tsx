import React, { useState } from 'react';
import { LogIn, User, X, Sparkles } from 'lucide-react';
import { KamOjekLogo } from './Icons';

interface UserLoginModalProps {
  open: boolean;
  onCloseToGuest: () => void;
  onLoginSuccess: (info: { name: string; email: string; phone?: string }) => void;
}

const SAMPLE_PROFILES = [
  { name: 'Budi Santoso (Contoh)', email: 'budi.contoh@kamojek.id' },
  { name: 'Siti Rahma (Contoh)', email: 'siti.contoh@kamojek.id' },
];

export function UserLoginModal({
  open,
  onCloseToGuest,
  onLoginSuccess,
}: UserLoginModalProps) {
  const [name, setName] = useState('Budi Santoso');
  const [email, setEmail] = useState('budi.contoh@kamojek.id');
  const [errorMsg, setErrorMsg] = useState('');

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedName = name.trim();
    const trimmedEmail = email.trim();
    if (!trimmedName) {
      setErrorMsg('Masukkan nama contoh terlebih dahulu.');
      return;
    }
    if (trimmedEmail && !trimmedEmail.includes('@')) {
      setErrorMsg('Format email contoh belum valid.');
      return;
    }
    setErrorMsg('');
    onLoginSuccess({
      name: trimmedName,
      email: trimmedEmail || 'pengguna.contoh@kamojek.id',
    });
  };

  return (
    <div
      className="fixed inset-0 z-[1250] bg-black/70 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="kamoj-user-login-title"
    >
      <div className="w-full max-w-[420px] bg-[#1A1A1A] border-t sm:border border-white/12 rounded-t-[28px] sm:rounded-[28px] p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex items-center justify-between gap-3">
          <KamOjekLogo size="sm" showTagline />
          <button
            type="button"
            onClick={onCloseToGuest}
            aria-label="Lanjut sebagai tamu"
            className="w-9 h-9 rounded-full bg-[#2A2A2A] hover:bg-[#383838] text-white/80 flex items-center justify-center transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <h2
              id="kamoj-user-login-title"
              className="text-xl font-extrabold text-white tracking-tight"
            >
              Masuk ke KamOjek
            </h2>
            <span className="px-2 py-0.5 rounded-md bg-[#2E1417] border border-[#E51E2B]/40 text-[10px] font-extrabold text-[#FF6B74]">
              Simulasi
            </span>
          </div>
          <p className="text-xs text-white/65 leading-relaxed">
            Masuk dengan nama dan email contoh (simulasi lokal, tanpa password asli). Tema, kota aktif, dan riwayat notifikasi Anda tetap tersimpan.
          </p>
        </div>

        {/* Quick sample account fill chips */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-white/50 flex items-center gap-1.5">
            <Sparkles className="w-3.5 h-3.5 text-[#E51E2B]" />
            <span>Isi cepat akun contoh:</span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            {SAMPLE_PROFILES.map((sample) => (
              <button
                key={sample.email}
                type="button"
                onClick={() => {
                  setName(sample.name.replace(' (Contoh)', ''));
                  setEmail(sample.email);
                  setErrorMsg('');
                }}
                className="px-3 py-2 rounded-xl bg-[#242424] hover:bg-[#2E2E2E] border border-white/10 text-left transition-colors"
              >
                <div className="text-xs font-bold text-white truncate">{sample.name}</div>
                <div className="text-[10px] text-white/50 truncate">{sample.email}</div>
              </button>
            ))}
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/10 focus-within:border-[#E51E2B]">
            <label htmlFor="guest-login-name" className="block text-[11px] text-white/55 mb-0.5">
              Nama pengguna (contoh)
            </label>
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-white/45 shrink-0" />
              <input
                id="guest-login-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErrorMsg('');
                }}
                placeholder="Contoh: Budi Santoso"
                className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/30 focus:outline-none"
              />
            </div>
          </div>

          <div className="px-3.5 py-2.5 rounded-2xl bg-[#242424] border border-white/10 focus-within:border-[#E51E2B]">
            <label htmlFor="guest-login-email" className="block text-[11px] text-white/55 mb-0.5">
              Email (contoh, tanpa password asli)
            </label>
            <input
              id="guest-login-email"
              type="email"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setErrorMsg('');
              }}
              placeholder="nama.contoh@kamojek.id"
              className="w-full bg-transparent text-sm font-semibold text-white placeholder:text-white/30 focus:outline-none"
            />
          </div>

          {errorMsg && <p className="text-xs text-[#F87171] font-medium">{errorMsg}</p>}

          <div className="pt-1 space-y-2">
            <button
              type="submit"
              className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-extrabold text-sm flex items-center justify-center gap-2 shadow-[0_8px_24px_rgba(229,30,43,0.3)] transition-colors"
            >
              <LogIn className="w-4 h-4" />
              <span>Masuk (Simulasi)</span>
            </button>
            <button
              type="button"
              onClick={onCloseToGuest}
              className="w-full min-h-[44px] rounded-2xl bg-[#262626] hover:bg-[#323232] text-white/80 font-bold text-xs transition-colors"
            >
              Kembali ke beranda tamu
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
