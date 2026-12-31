"use client";

/**
 * Menghasilkan foto contoh (SVG data URL) agar pengguna bisa langsung melihat
 * dan mencoba editor hasil strip (layout, frame, filter, latar, teks)
 * tanpa perlu menyambungkan dua kamera terlebih dahulu.
 */
function makePortraitDataUrl(opts: {
  bg1: string;
  bg2: string;
  shirt: string;
  hair: string;
  skin: string;
  accent: string;
  label: string;
  smileStyle: "big" | "wink" | "peace" | "soft";
  transparent?: boolean;
}): string {
  const bgRect = opts.transparent
    ? ""
    : `<defs>
        <linearGradient id="g" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${opts.bg1}" />
          <stop offset="100%" stop-color="${opts.bg2}" />
        </linearGradient>
      </defs>
      <rect width="600" height="720" fill="url(#g)" />
      <circle cx="130" cy="140" r="95" fill="white" opacity="0.18" />
      <circle cx="490" cy="210" r="65" fill="white" opacity="0.14" />`;

  const leftEye =
    opts.smileStyle === "wink"
      ? `<path d="M242 292 Q258 278 274 292" stroke="#2B2118" stroke-width="8" stroke-linecap="round" fill="none"/>`
      : `<circle cx="258" cy="290" r="10" fill="#2B2118"/>`;

  const rightEye = `<circle cx="342" cy="290" r="10" fill="#2B2118"/>`;

  const mouth =
    opts.smileStyle === "big"
      ? `<path d="M262 340 Q300 382 338 340 Z" fill="#C86B6B" stroke="#2B2118" stroke-width="4" stroke-linejoin="round"/>`
      : `<path d="M266 342 Q300 370 334 342" stroke="#2B2118" stroke-width="7" stroke-linecap="round" fill="none"/>`;

  const hand =
    opts.smileStyle === "peace"
      ? `<g transform="translate(388 380) rotate(12)">
          <rect x="0" y="0" width="22" height="62" rx="11" fill="${opts.skin}" stroke="#2B2118" stroke-width="4"/>
          <rect x="26" y="-8" width="22" height="66" rx="11" fill="${opts.skin}" stroke="#2B2118" stroke-width="4"/>
          <ellipse cx="26" cy="70" rx="30" ry="26" fill="${opts.skin}" stroke="#2B2118" stroke-width="4"/>
        </g>`
      : "";

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="720" viewBox="0 0 600 720">
    ${bgRect}
    <!-- Bahu / baju -->
    <path d="M80 720 C95 540 190 480 300 480 C410 480 505 540 520 720 Z" fill="${opts.shirt}" />
    <path d="M235 486 Q300 548 365 486" fill="none" stroke="${opts.accent}" stroke-width="10" opacity="0.45"/>
    <!-- Leher -->
    <rect x="264" y="405" width="72" height="96" rx="28" fill="${opts.skin}" />
    <!-- Rambut belakang -->
    <ellipse cx="300" cy="272" rx="134" ry="145" fill="${opts.hair}" />
    <!-- Wajah -->
    <ellipse cx="300" cy="300" rx="108" ry="122" fill="${opts.skin}" />
    <!-- Poni / rambut depan -->
    <path d="M188 265 C195 160 270 138 300 138 C345 138 408 168 412 265 C382 222 330 212 288 214 C248 216 212 232 188 265 Z" fill="${opts.hair}" />
    <!-- Pipi merona -->
    <ellipse cx="228" cy="326" rx="20" ry="11" fill="#E68A7B" opacity="0.42" />
    <ellipse cx="372" cy="326" rx="20" ry="11" fill="#E68A7B" opacity="0.42" />
    ${leftEye}
    ${rightEye}
    ${mouth}
    ${hand}
    ${
      opts.transparent
        ? ""
        : `<text x="28" y="688" font-family="sans-serif" font-size="22" font-weight="600" fill="rgba(255,255,255,0.75)">${opts.label}</text>`
    }
  </svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function getSamplePhotos(transparent = false): {
  hostPhotos: string[];
  guestPhotos: string[];
} {
  const hostPhotos = [
    makePortraitDataUrl({
      bg1: "#F5DEC9",
      bg2: "#D8AE90",
      shirt: "#3A4E5F",
      hair: "#2A201B",
      skin: "#EFC8A8",
      accent: "#FAF6F0",
      label: "Raka · Jakarta",
      smileStyle: "big",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#DDE7E0",
      bg2: "#9FB9A8",
      shirt: "#C86B52",
      hair: "#2A201B",
      skin: "#EFC8A8",
      accent: "#FAF6F0",
      label: "Raka · Jakarta",
      smileStyle: "peace",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#E8DDD2",
      bg2: "#C2B09E",
      shirt: "#4D6A5B",
      hair: "#2A201B",
      skin: "#EFC8A8",
      accent: "#FAF6F0",
      label: "Raka · Jakarta",
      smileStyle: "wink",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#DCE3EE",
      bg2: "#9BAAC2",
      shirt: "#2B2118",
      hair: "#2A201B",
      skin: "#EFC8A8",
      accent: "#FAF6F0",
      label: "Raka · Jakarta",
      smileStyle: "soft",
      transparent,
    }),
  ];

  const guestPhotos = [
    makePortraitDataUrl({
      bg1: "#F9DFE4",
      bg2: "#DF9EAE",
      shirt: "#E8D5C4",
      hair: "#36251F",
      skin: "#F4D4B8",
      accent: "#D96B52",
      label: "Nisa · Bandung",
      smileStyle: "soft",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#F9E7D2",
      bg2: "#E4B28A",
      shirt: "#5E7B6A",
      hair: "#36251F",
      skin: "#F4D4B8",
      accent: "#FAF6F0",
      label: "Nisa · Bandung",
      smileStyle: "wink",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#E5DDF0",
      bg2: "#B9A7D1",
      shirt: "#D96B52",
      hair: "#36251F",
      skin: "#F4D4B8",
      accent: "#FAF6F0",
      label: "Nisa · Bandung",
      smileStyle: "peace",
      transparent,
    }),
    makePortraitDataUrl({
      bg1: "#D9E8EA",
      bg2: "#96BBC0",
      shirt: "#3A4E5F",
      hair: "#36251F",
      skin: "#F4D4B8",
      accent: "#FAF6F0",
      label: "Nisa · Bandung",
      smileStyle: "big",
      transparent,
    }),
  ];

  return { hostPhotos, guestPhotos };
}
