import React from 'react';

// Studio-quality KamOjek black-white-crimson editorial illustrations
// matching the KamOj logo palette and #141414 dark canvas

const KAMOJ_ILLUSTRATIONS = {
  deal: '/src/assets/images/kamoj_deal_red_1798608572905.jpg',
  safety: '/src/assets/images/kamoj_safety_red_1798608574274.jpg',
  passkey: '/src/assets/images/kamoj_passkey_red_1798608574829.jpg',
  location: '/src/assets/images/kamoj_location_red_1798608574424.jpg',
  courier: '/src/assets/images/kamoj_courier_red_1798608576078.jpg',
};

export function DealIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.deal}
      alt="Transaksi adil dan kesepakatan harga langsung antara penumpang dan driver KamOjek"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain mix-blend-lighten select-none pointer-events-none"
    />
  );
}

export function SafetyIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.safety}
      alt="Pengemudi KamOjek terverifikasi demi keselamatan perjalanan Anda"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain mix-blend-lighten select-none pointer-events-none"
    />
  );
}

export function PasskeyIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.passkey}
      alt="Login cepat dan aman menggunakan kunci sandi biometrik"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain mix-blend-lighten select-none pointer-events-none"
    />
  );
}

export function LocationIllustration() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.location}
      alt="Izinkan akses lokasi untuk menemukan pengemudi KamOjek terdekat di seluruh Indonesia"
      referrerPolicy="no-referrer"
      className="w-full h-full object-contain mix-blend-lighten select-none pointer-events-none"
    />
  );
}

export function CourierGiftGraphic() {
  return (
    <img
      src={KAMOJ_ILLUSTRATIONS.courier}
      alt="Kirim hadiah dan jastip cepat bersama kurir KamOjek"
      referrerPolicy="no-referrer"
      className="w-20 h-14 object-cover rounded-xl shrink-0 mix-blend-lighten select-none pointer-events-none"
    />
  );
}
