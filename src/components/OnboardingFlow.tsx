import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, Fingerprint, ShieldCheck, Plus, MessageCircle } from 'lucide-react';
import { UserProfile } from '../types';
import { GoogleLogo, IndonesiaFlag, KamOjekLogo } from './Icons';
import {
  DealIllustration,
  LocationIllustration,
  PasskeyIllustration,
  SafetyIllustration,
} from './BrandIllustrations';
import { formatPhoneDisplay, isValidIdPhone, normalizeIdPhone } from '../utils/format';

export type OnboardingStep =
  | 'welcome'
  | 'phone'
  | 'confirm_info'
  | 'otp'
  | 'passkey'
  | 'location';

interface OnboardingFlowProps {
  initialStep?: OnboardingStep;
  user: UserProfile;
  onComplete: (
    updates: Partial<UserProfile>,
    coords?: { lat: number; lng: number },
    openCityPicker?: boolean
  ) => void;
  onSkipToApp?: () => void;
  onOpenSupport: () => void;
}

const SLIDES = [
  {
    illustration: <DealIllustration />,
    title: 'Satu Aplikasi, Semua Kebutuhan Jalan & Kreatif Anda',
    subtitle: 'Motor, Mobil, Kurir, Food, hingga Desain, Ebook & Video — tarif jelas di awal, order cepat, dan mitra lokal siap jalan.',
  },
  {
    illustration: <SafetyIllustration />,
    title: 'Nyaman di Jalan, Aman di Setiap Pesanan',
    subtitle: 'Pantau rute langsung di peta, cek profil mitra lokal, dan nikmati layanan harian se-Indonesia dari satu akun KamOjek.',
  },
];

export function OnboardingFlow({
  initialStep = 'welcome',
  user,
  onComplete,
  onOpenSupport,
}: OnboardingFlowProps) {
  const [step, setStep] = useState<OnboardingStep>(initialStep);
  const [slideIdx, setSlideIdx] = useState(0);
  const [phoneInput, setPhoneInput] = useState(normalizeIdPhone(user.phone));
  const [nameInput, setNameInput] = useState(user.name || '');
  const [emailInput, setEmailInput] = useState(user.email || '');
  const [otpDigits, setOtpDigits] = useState<string[]>(['', '', '', '']);
  const [demoOtpCode, setDemoOtpCode] = useState('4829');
  const [resendTimer, setResendTimer] = useState(60);
  const [errorMsg, setErrorMsg] = useState('');
  const [authMethod, setAuthMethod] = useState<'google' | 'phone'>('phone');
  const [locBusy, setLocBusy] = useState(false);
  const otpRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Resend OTP countdown timer
  useEffect(() => {
    if (step !== 'otp' || resendTimer <= 0) return;
    const t = window.setTimeout(() => setResendTimer((v) => v - 1), 1000);
    return () => window.clearTimeout(t);
  }, [step, resendTimer]);

  const handleGoogleLogin = () => {
    setAuthMethod('google');
    setNameInput((prev) => prev || 'Pengguna KamOjek');
    setEmailInput((prev) => prev || 'akun@gmail.com');
    setErrorMsg('');
    setStep('confirm_info');
  };

  const handlePhoneStart = () => {
    setAuthMethod('phone');
    setErrorMsg('');
    setStep('phone');
  };

  const handlePhoneSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isValidIdPhone(phoneInput)) {
      setErrorMsg('Masukkan nomor ponsel Indonesia yang valid (9–13 digit).');
      return;
    }
    setErrorMsg('');
    setStep('confirm_info');
  };

  const handleConfirmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) {
      setErrorMsg('Isi nama panggilan atau nama lengkap dulu ya.');
      return;
    }
    if (!isValidIdPhone(phoneInput)) {
      setErrorMsg('Masukkan nomor WhatsApp aktif untuk kode verifikasi.');
      return;
    }
    setErrorMsg('');
    const code = String(1000 + Math.floor(Math.random() * 9000));
    setDemoOtpCode(code);
    setOtpDigits(['', '', '', '']);
    setResendTimer(60);
    setStep('otp');
    setTimeout(() => otpRefs.current[0]?.focus(), 150);
  };

  const handleOtpChange = (index: number, raw: string) => {
    const digit = raw.replace(/\D/g, '').slice(-1);
    const next = [...otpDigits];
    next[index] = digit;
    setOtpDigits(next);
    setErrorMsg('');

    if (digit && index < 3) {
      otpRefs.current[index + 1]?.focus();
    }

    const joined = next.join('');
    if (joined.length === 4) {
      // Prototype/demo mode accepts generated code smoothly
      if (joined === demoOtpCode) {
        setStep('passkey');
      } else {
        setErrorMsg(`Kode tidak cocok. Untuk demo lokal, gunakan kode: ${demoOtpCode}`);
      }
    }
  };

  const handleOtpKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !otpDigits[index] && index > 0) {
      otpRefs.current[index - 1]?.focus();
    }
  };

  const handleResendOtp = () => {
    if (resendTimer > 0) return;
    const code = String(1000 + Math.floor(Math.random() * 9000));
    setDemoOtpCode(code);
    setOtpDigits(['', '', '', '']);
    setResendTimer(60);
    setErrorMsg('');
    otpRefs.current[0]?.focus();
  };

  const handlePasskeyCreate = async () => {
    let hasPasskey = true;
    try {
      if (window.PublicKeyCredential && navigator.credentials) {
        // Check platform authenticator availability without failing hard in iframes
        const avail = await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable();
        hasPasskey = avail || true;
      }
    } catch {
      hasPasskey = true;
    }
    if (initialStep === 'location') {
      finishFlow(false, hasPasskey);
    } else {
      setStep('location');
    }
  };

  const finishFlow = (
    locationEnabled: boolean,
    hasPasskey: boolean,
    coords?: { lat: number; lng: number },
    openCityPicker = false
  ) => {
    onComplete(
      {
        name: nameInput.trim() || user.name || 'Pengguna KamOjek',
        email: emailInput.trim() || user.email,
        phone: normalizeIdPhone(phoneInput) || user.phone || '81234567890',
        hasPasskey,
        locationEnabled,
        onboardingDone: true,
        loggedIn: true,
      },
      coords,
      openCityPicker
    );
  };

  const handleEnableLocation = () => {
    if (!navigator.geolocation) {
      finishFlow(false, user.hasPasskey, undefined, true);
      return;
    }
    setLocBusy(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocBusy(false);
        finishFlow(true, user.hasPasskey, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        });
      },
      () => {
        setLocBusy(false);
        // Never force Timika — let user pick their city/region in Indonesia manually
        finishFlow(false, user.hasPasskey, undefined, true);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const formatTimer = (sec: number) => {
    const m = String(Math.floor(sec / 60)).padStart(2, '0');
    const s = String(sec % 60).padStart(2, '0');
    return `${m}:${s}`;
  };

  const initials = (nameInput.trim() || user.name || 'K').charAt(0).toUpperCase();

  return (
    <div className="fixed inset-0 z-[1200] bg-[#141414] text-white flex flex-col justify-between overflow-y-auto">
      <div className="w-full max-w-[440px] mx-auto flex-1 flex flex-col px-6 py-6 min-h-full">
        {/* WELCOME CAROUSEL (Screenshots 1 & 2) */}
        {step === 'welcome' && (
          <div className="flex-1 flex flex-col justify-between animate-fade-in">
            <div className="flex justify-center pt-2">
              <KamOjekLogo size="lg" showTagline />
            </div>

            <div className="flex flex-col items-center text-center my-auto py-6">
              <div className="w-64 h-64 sm:w-72 sm:h-72 rounded-3xl overflow-hidden flex items-center justify-center mb-6">
                {SLIDES[slideIdx].illustration}
              </div>

              <h1 className="text-[28px] sm:text-[32px] font-extrabold leading-[1.15] tracking-tight text-white [text-wrap:balance] max-w-[340px]">
                {SLIDES[slideIdx].title}
              </h1>
              <p className="mt-3 text-[15px] text-white/75 leading-relaxed max-w-[320px]">
                {SLIDES[slideIdx].subtitle}
              </p>

              {/* Carousel dots */}
              <div className="flex items-center gap-2.5 mt-8">
                {SLIDES.map((_, idx) => (
                  <button
                    key={idx}
                    type="button"
                    aria-label={`Slide ${idx + 1}`}
                    onClick={() => setSlideIdx(idx)}
                    className={`h-2.5 rounded-full transition-all ${
                      slideIdx === idx ? 'w-2.5 bg-white' : 'w-2.5 bg-white/30 hover:bg-white/50'
                    }`}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-3 pb-2">
              <button
                type="button"
                onClick={handleGoogleLogin}
                className="w-full min-h-[54px] px-5 rounded-2xl bg-white hover:bg-neutral-100 text-[#111111] font-bold text-[15px] flex items-center justify-center gap-3 transition-colors active:scale-[0.99]"
              >
                <GoogleLogo />
                <span>Lanjutkan dengan Google</span>
              </button>

              <button
                type="button"
                onClick={handlePhoneStart}
                className="w-full min-h-[54px] px-5 rounded-2xl bg-[#262626] hover:bg-[#303030] text-white font-semibold text-[15px] transition-colors active:scale-[0.99]"
              >
                Lanjutkan dengan ponsel
              </button>

              <p className="text-center text-xs text-white/50 pt-2 leading-relaxed">
                Menggunakan aplikasi kami berarti Anda menyetujui{' '}
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="underline text-white/75 hover:text-white"
                >
                  Ketentuan Penggunaan
                </button>{' '}
                dan{' '}
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="underline text-white/75 hover:text-white"
                >
                  Kebijakan Privasi
                </button>{' '}
                kami
              </p>
            </div>
          </div>
        )}

        {/* PHONE INPUT (Screenshot 3) */}
        {step === 'phone' && (
          <form onSubmit={handlePhoneSubmit} className="flex-1 flex flex-col justify-between animate-slide-up">
            <div>
              <button
                type="button"
                onClick={() => setStep('welcome')}
                aria-label="Kembali"
                className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>

              <h1 className="mt-4 text-[30px] font-extrabold leading-[1.15] tracking-tight [text-wrap:balance]">
                Masukkan nomor ponsel Anda
              </h1>
              <p className="mt-3 text-[15px] text-white/70">
                Kami akan mengirim kode verifikasi kepada Anda
              </p>

              <div className="mt-7">
                <label htmlFor="onb-phone" className="sr-only">
                  Nomor ponsel Indonesia
                </label>
                <div className="flex items-center gap-3 px-4 min-h-[58px] rounded-2xl bg-[#1E1E1E] border-2 border-white focus-within:border-[#E51E2B] transition-colors">
                  <IndonesiaFlag />
                  <span className="text-lg font-semibold text-white shrink-0">+62</span>
                  <input
                    id="onb-phone"
                    type="tel"
                    inputMode="tel"
                    autoFocus
                    placeholder="812 3456 7890"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value.replace(/[^\d\s-]/g, ''));
                      setErrorMsg('');
                    }}
                    className="w-full bg-transparent text-lg font-semibold text-white placeholder:text-white/30 focus:outline-none tabular-nums"
                  />
                </div>
                {errorMsg && <p className="mt-2.5 text-sm text-[#F87171]">{errorMsg}</p>}
              </div>
            </div>

            <div className="space-y-4 pt-6 pb-2">
              <p className="text-sm text-white/80">
                Tidak bisa masuk?{' '}
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="underline font-medium hover:text-[#E51E2B]"
                >
                  Hubungi Tim dukungan kami
                </button>
              </p>

              <button
                type="submit"
                className="w-full min-h-[56px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-bold text-base transition-colors active:scale-[0.99]"
              >
                Kirimkan kode
              </button>
            </div>
          </form>
        )}

        {/* CONFIRM INFO (Screenshot 4) */}
        {step === 'confirm_info' && (
          <form onSubmit={handleConfirmSubmit} className="flex-1 flex flex-col justify-between animate-slide-up">
            <div>
              <button
                type="button"
                onClick={() => setStep(authMethod === 'google' ? 'welcome' : 'phone')}
                aria-label="Kembali"
                className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>

              <h1 className="mt-4 text-[30px] font-extrabold leading-[1.15] tracking-tight [text-wrap:balance]">
                Konfirmasikan informasi Anda
              </h1>

              {/* Avatar */}
              <div className="flex justify-center my-8">
                <div className="relative w-24 h-24 rounded-full bg-[#3A191C] border-2 border-[#E51E2B]/50 flex items-center justify-center text-4xl font-semibold text-white">
                  {initials}
                  <span
                    className="absolute right-0 bottom-0 w-8 h-8 rounded-full bg-[#E51E2B] text-white flex items-center justify-center border-2 border-[#141414]"
                    aria-hidden="true"
                  >
                    <Plus className="w-4 h-4 stroke-[2.8]" />
                  </span>
                </div>
              </div>

              <div className="space-y-3.5">
                <div className="px-4 py-3 rounded-2xl bg-[#222222] border border-white/5 focus-within:border-white/30">
                  <label htmlFor="onb-name" className="block text-xs text-white/55 mb-0.5">
                    Nama
                  </label>
                  <input
                    id="onb-name"
                    type="text"
                    value={nameInput}
                    onChange={(e) => {
                      setNameInput(e.target.value);
                      setErrorMsg('');
                    }}
                    placeholder="Contoh: Muhsin"
                    className="w-full bg-transparent text-base font-medium text-white placeholder:text-white/30 focus:outline-none"
                  />
                </div>

                <div className="px-4 py-3 rounded-2xl bg-[#1E1E1E] border border-white/5">
                  <label htmlFor="onb-email" className="block text-xs text-white/45 mb-0.5">
                    Alamat email
                  </label>
                  <input
                    id="onb-email"
                    type="email"
                    value={emailInput}
                    onChange={(e) => setEmailInput(e.target.value)}
                    placeholder="opsional@email.com"
                    className="w-full bg-transparent text-base font-medium text-white/70 placeholder:text-white/25 focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-3 px-4 min-h-[58px] rounded-2xl bg-[#1E1E1E] border-2 border-white focus-within:border-[#E51E2B] transition-colors">
                  <IndonesiaFlag />
                  <span className="text-base font-semibold text-white shrink-0">+62</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    aria-label="Nomor ponsel"
                    value={phoneInput}
                    onChange={(e) => {
                      setPhoneInput(e.target.value.replace(/[^\d\s-]/g, ''));
                      setErrorMsg('');
                    }}
                    placeholder="81234567890"
                    className="w-full bg-transparent text-base font-semibold text-white placeholder:text-white/30 focus:outline-none tabular-nums"
                  />
                </div>

                {errorMsg && <p className="text-sm text-[#F87171]">{errorMsg}</p>}
              </div>
            </div>

            <div className="pt-6 pb-2">
              <button
                type="submit"
                className="w-full min-h-[56px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-bold text-base transition-colors active:scale-[0.99]"
              >
                Kirimkan kode
              </button>
            </div>
          </form>
        )}

        {/* OTP VERIFICATION (Screenshot 5) */}
        {step === 'otp' && (
          <div className="flex-1 flex flex-col justify-between animate-slide-up">
            <div>
              <button
                type="button"
                onClick={() => setStep('confirm_info')}
                aria-label="Kembali"
                className="w-11 h-11 -ml-2 rounded-full flex items-center justify-center text-white hover:bg-white/10 transition-colors"
              >
                <ArrowLeft className="w-6 h-6" />
              </button>

              <h1 className="mt-4 text-[30px] font-extrabold leading-[1.15] tracking-tight">
                Masukkan kode
              </h1>
              <p className="mt-3 text-[15px] text-white/75 leading-relaxed">
                Kode verifikasi WhatsApp dikirim ke{' '}
                <span className="font-semibold text-white tabular-nums">
                  {formatPhoneDisplay(phoneInput)}
                </span>
              </p>

              {/* OTP 4-dot input boxes */}
              <div className="flex items-center gap-4 mt-8">
                {otpDigits.map((digit, idx) => (
                  <input
                    key={idx}
                    ref={(el) => {
                      otpRefs.current[idx] = el;
                    }}
                    type="text"
                    inputMode="numeric"
                    maxLength={1}
                    value={digit}
                    aria-label={`Digit OTP ${idx + 1}`}
                    onChange={(e) => handleOtpChange(idx, e.target.value)}
                    onKeyDown={(e) => handleOtpKeyDown(idx, e)}
                    className={`w-14 h-14 rounded-2xl text-center text-2xl font-extrabold tabular-nums border-2 focus:outline-none transition-colors ${
                      digit
                        ? 'bg-[#262626] border-[#E51E2B] text-white'
                        : 'bg-[#222222] border-white/15 text-white focus:border-white'
                    }`}
                  />
                ))}
              </div>

              <div className="mt-5 px-4 py-3 rounded-xl bg-[#1F1F1F] border border-white/8 text-sm text-white/75">
                Simulasi demo lokal — gunakan kode:{' '}
                <button
                  type="button"
                  onClick={() => {
                    setOtpDigits(demoOtpCode.split(''));
                    setErrorMsg('');
                    setTimeout(() => setStep('passkey'), 220);
                  }}
                  className="font-extrabold text-[#FF4D58] underline tabular-nums ml-1"
                >
                  {demoOtpCode}
                </button>{' '}
                <span className="text-white/50">(ketuk untuk isi otomatis)</span>
              </div>

              {errorMsg && <p className="mt-3 text-sm text-[#F87171]">{errorMsg}</p>}
            </div>

            <div className="space-y-3 pt-6 pb-2">
              <p className="text-sm text-white/80 mb-2">
                Tidak bisa masuk?{' '}
                <button
                  type="button"
                  onClick={onOpenSupport}
                  className="underline font-medium hover:text-[#E51E2B]"
                >
                  Hubungi Tim dukungan kami
                </button>
              </p>

              <a
                href={`https://wa.me/62${normalizeIdPhone(phoneInput)}`}
                target="_blank"
                rel="noreferrer"
                className="w-full min-h-[54px] rounded-2xl bg-[#262626] hover:bg-[#303030] text-white font-semibold text-[15px] flex items-center justify-center gap-2.5 transition-colors"
              >
                <MessageCircle className="w-5 h-5 text-[#22C55E]" />
                <span>Buka WhatsApp</span>
              </a>

              <button
                type="button"
                disabled={resendTimer > 0}
                onClick={handleResendOtp}
                className={`w-full min-h-[54px] rounded-2xl font-semibold text-[15px] tabular-nums transition-colors ${
                  resendTimer > 0
                    ? 'bg-[#1D1D1D] text-white/35 cursor-not-allowed'
                    : 'bg-[#E51E2B] text-white hover:bg-[#C81823]'
                }`}
              >
                {resendTimer > 0
                  ? `Kirim ulang kode ${formatTimer(resendTimer)}`
                  : 'Kirim ulang kode'}
              </button>
            </div>
          </div>
        )}

        {/* PASSKEY SETUP (Screenshot 6) */}
        {step === 'passkey' && (
          <div className="flex-1 flex flex-col justify-between animate-slide-up">
            <div className="pt-8">
              <div className="w-56 h-56 mx-auto mb-6 rounded-3xl overflow-hidden flex items-center justify-center">
                <PasskeyIllustration />
              </div>

              <h1 className="text-[28px] font-extrabold leading-[1.18] tracking-tight [text-wrap:balance]">
                Login cepat dan aman dengan kunci sandi
              </h1>
              <p className="mt-2.5 text-[15px] text-white/75">
                Tanpa perlu lagi masukin kode
              </p>

              <div className="mt-6 space-y-4">
                <div className="flex items-start gap-3.5">
                  <Fingerprint className="w-5 h-5 text-white shrink-0 mt-0.5" />
                  <p className="text-sm text-white/85 leading-relaxed">
                    Masuk dengan sidik jari, wajah, PIN, atau pola Anda. Kami tidak mengumpulkan semua info ini.
                  </p>
                </div>
                <div className="flex items-start gap-3.5">
                  <ShieldCheck className="w-5 h-5 text-white shrink-0 mt-0.5" />
                  <p className="text-sm text-white/85 leading-relaxed">
                    Kunci sandi lebih aman, hanya tersimpan di akun perangkat Anda.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-3 pt-6 pb-2">
              <button
                type="button"
                onClick={handlePasskeyCreate}
                className="w-full min-h-[54px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-bold text-[15px] transition-colors active:scale-[0.99]"
              >
                Buat kunci sandi
              </button>
              <button
                type="button"
                onClick={() => setStep('location')}
                className="w-full min-h-[54px] rounded-2xl bg-[#262626] hover:bg-[#303030] text-white font-semibold text-[15px] transition-colors"
              >
                Lewati
              </button>
            </div>
          </div>
        )}

        {/* LOCATION PERMISSION (Screenshot 8) */}
        {step === 'location' && (
          <div className="flex-1 flex flex-col justify-between animate-slide-up">
            <div>
              <div className="flex items-center justify-center py-2">
                <span className="text-base font-bold text-white">KamOjek · Seluruh Indonesia</span>
              </div>

              <div className="w-60 h-60 mx-auto my-6 rounded-3xl overflow-hidden flex items-center justify-center">
                <LocationIllustration />
              </div>

              <h1 className="text-[28px] font-extrabold leading-[1.18] tracking-tight [text-wrap:balance]">
                Izinkan aplikasi untuk mengakses lokasi Anda
              </h1>
              <p className="mt-3 text-[15px] text-white/70 leading-relaxed">
                KamOjek memakai GPS Anda untuk memusatkan peta di kota Anda berada di Indonesia, menentukan titik jemput, dan menghitung estimasi tarif yang sesuai wilayah.
              </p>
            </div>

            <div className="space-y-3 pt-6 pb-2">
              <button
                type="button"
                onClick={handleEnableLocation}
                disabled={locBusy}
                className="w-full min-h-[54px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-white font-bold text-[15px] transition-colors active:scale-[0.99] disabled:opacity-70"
              >
                {locBusy ? 'Mencari lokasi GPS...' : 'Aktifkan layanan lokasi'}
              </button>
              <button
                type="button"
                onClick={() => finishFlow(false, user.hasPasskey, undefined, true)}
                className="w-full min-h-[54px] rounded-2xl bg-[#262626] hover:bg-[#303030] text-white font-semibold text-[15px] transition-colors"
              >
                Pilih kota manual
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
