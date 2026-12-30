import React, { useState } from 'react';
import { CheckCircle2, Star, X } from 'lucide-react';
import { DRIVER_RATING_TAGS } from '../data/admin';
import { RideOrder } from '../types';

interface RideRatingModalProps {
  order: RideOrder | null;
  onSubmit: (payload: {
    orderId: string;
    rating: 1 | 2 | 3 | 4 | 5;
    tags: string[];
    comment: string;
  }) => void;
  onClose: () => void;
}

const RATING_LABELS: Record<number, string> = {
  1: 'Kurang baik',
  2: 'Cukup',
  3: 'Baik',
  4: 'Sangat baik',
  5: 'Luar biasa!',
};

export function RideRatingModal({ order, onSubmit, onClose }: RideRatingModalProps) {
  const [stars, setStars] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [selectedTags, setSelectedTags] = useState<string[]>(['Ramah']);
  const [comment, setComment] = useState('');
  const [submitted, setSubmitted] = useState(false);

  if (!order) return null;

  const toggleTag = (tag: string) => {
    setSelectedTags((prev) =>
      prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSubmit({
      orderId: order.id,
      rating: stars,
      tags: selectedTags,
      comment: comment.trim(),
    });
    setSubmitted(true);
  };

  const handleDone = () => {
    setStars(5);
    setSelectedTags(['Ramah']);
    setComment('');
    setSubmitted(false);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[1090] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-label="Beri rating dan ulasan driver KamOjek"
    >
      <div className="w-full max-w-[440px] max-h-[92dvh] bg-[#1A1A1A] rounded-t-3xl sm:rounded-3xl border-t sm:border border-white/10 shadow-2xl overflow-hidden flex flex-col animate-slide-up">
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-5 py-4 border-b border-white/[0.08] shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] font-bold text-[#FF6B74] uppercase tracking-wider truncate">
              {order.vehicleName} · {order.id}
            </div>
            <h2 className="text-base font-extrabold text-white truncate">
              {submitted ? 'Rating Tersimpan' : 'Beri Rating Perjalanan'}
            </h2>
          </div>
          <button
            type="button"
            aria-label="Tutup rating"
            onClick={handleDone}
            className="w-9 h-9 rounded-full bg-[#2A2A2A] hover:bg-[#363636] flex items-center justify-center text-white shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5">
          {submitted ? (
            <div className="py-4 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#16A34A] text-white flex items-center justify-center mx-auto shadow-lg">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div className="space-y-1.5">
                <h3 className="text-lg font-extrabold text-white">
                  Terima kasih atas penilaian Anda!
                </h3>
                <p className="text-xs text-white/65 leading-relaxed">
                  Rating dan ulasan untuk{' '}
                  <strong className="text-white">{order.driverName || 'Driver KamOjek'}</strong>{' '}
                  telah disimpan ke riwayat perjalanan dan data simulasi driver.
                </p>
              </div>

              <div className="rounded-2xl bg-[#242424] border border-white/[0.07] p-4 space-y-2 text-left">
                <div className="flex items-center justify-between">
                  <span className="text-xs text-white/55">Penilaian Anda</span>
                  <div className="flex items-center gap-1">
                    {[1, 2, 3, 4, 5].map((n) => (
                      <Star
                        key={n}
                        className={`w-4 h-4 ${
                          n <= stars
                            ? 'fill-[#F59E0B] text-[#F59E0B]'
                            : 'text-white/25'
                        }`}
                      />
                    ))}
                  </div>
                </div>
                {selectedTags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {selectedTags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2.5 py-1 rounded-full bg-[#E51E2B] text-[11px] font-bold text-white"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
                {comment.trim() && (
                  <p className="text-xs text-white/80 leading-relaxed pt-1 border-t border-white/[0.06]">
                    &ldquo;{comment.trim()}&rdquo;
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleDone}
                className="w-full min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white transition-colors"
              >
                Selesai
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-5">
              {/* Driver summary */}
              <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[#242424] border border-white/[0.06]">
                <div className="w-11 h-11 rounded-full bg-[#E51E2B] flex items-center justify-center font-extrabold text-white shrink-0">
                  {(order.driverName || 'D').charAt(0)}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-extrabold text-white truncate">
                    {order.driverName || 'Driver KamOjek'}
                  </div>
                  <div className="text-xs text-white/60 truncate">
                    {order.driverVehicle || order.vehicleName}
                    {order.driverPlate ? ` · ${order.driverPlate}` : ''}
                  </div>
                </div>
              </div>

              {/* 1-5 Star selector */}
              <div className="text-center space-y-2">
                <div className="text-xs font-semibold text-white/70">
                  Bagaimana perjalanan Anda?
                </div>
                <div
                  className="flex items-center justify-center gap-2"
                  role="radiogroup"
                  aria-label="Pilih rating bintang 1 sampai 5"
                >
                  {([1, 2, 3, 4, 5] as const).map((n) => {
                    const active = n <= stars;
                    return (
                      <button
                        key={n}
                        type="button"
                        role="radio"
                        aria-checked={stars === n}
                        aria-label={`${n} bintang`}
                        onClick={() => setStars(n)}
                        className="w-11 h-11 rounded-2xl bg-[#242424] hover:bg-[#2E2E2E] flex items-center justify-center transition-transform active:scale-95"
                      >
                        <Star
                          className={`w-6 h-6 transition-colors ${
                            active
                              ? 'fill-[#F59E0B] text-[#F59E0B]'
                              : 'text-white/30'
                          }`}
                        />
                      </button>
                    );
                  })}
                </div>
                <div className="text-xs font-extrabold text-[#F59E0B] tabular-nums">
                  {stars}/5 · {RATING_LABELS[stars]}
                </div>
              </div>

              {/* Quick tags */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white/75">
                  Tag cepat (pilih yang sesuai)
                </div>
                <div className="flex flex-wrap gap-2">
                  {DRIVER_RATING_TAGS.map((tag) => {
                    const active = selectedTags.includes(tag);
                    return (
                      <button
                        key={tag}
                        type="button"
                        onClick={() => toggleTag(tag)}
                        className={`min-h-[38px] px-3.5 rounded-full text-xs font-bold border transition-colors ${
                          active
                            ? 'bg-[#E51E2B] text-white border-[#E51E2B]'
                            : 'bg-[#262626] text-white/80 border-white/[0.08] hover:bg-[#303030]'
                        }`}
                      >
                        {tag}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Comment */}
              <div className="space-y-1.5">
                <label
                  htmlFor="ride-review-comment"
                  className="block text-xs font-semibold text-white/75"
                >
                  Ulasan Anda (opsional)
                </label>
                <textarea
                  id="ride-review-comment"
                  rows={3}
                  maxLength={240}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="Ceritakan pelayanan driver, kenyamanan kendaraan, atau ketepatan waktu..."
                  className="w-full p-3.5 rounded-2xl bg-[#262626] border border-white/[0.08] text-sm text-white placeholder:text-white/35 focus:outline-none focus:border-[#E51E2B] resize-none"
                />
                <div className="flex items-center justify-between text-[11px] text-white/45">
                  <span>Tersimpan lokal (simulasi)</span>
                  <span className="tabular-nums">{comment.length}/240</span>
                </div>
              </div>

              {/* Submit + Skip */}
              <div className="flex gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleDone}
                  className="min-h-[50px] px-4 rounded-2xl bg-[#262626] hover:bg-[#323232] text-xs font-bold text-white/85"
                >
                  Nanti saja
                </button>
                <button
                  type="submit"
                  className="flex-1 min-h-[50px] rounded-2xl bg-[#E51E2B] hover:bg-[#C81823] text-sm font-extrabold text-white shadow-[0_8px_22px_rgba(229,30,43,0.3)] transition-colors active:scale-[0.99]"
                >
                  Kirim Rating
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
