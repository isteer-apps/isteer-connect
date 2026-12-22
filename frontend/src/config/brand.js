// Everything brand-specific in one place. iSteer IT can change these (or the
// matching VITE_* env vars) without touching any screen.
export const BRAND = {
  appName: import.meta.env.VITE_APP_NAME || 'iSteer',
  tagline: import.meta.env.VITE_TAGLINE || 'Linking Expertise. Leading Success.',
  emailDomain: import.meta.env.VITE_EMAIL_DOMAIN || 'isteer.com',
  splashOncePerDay: (import.meta.env.VITE_SPLASH_ONCE_PER_DAY ?? 'true') !== 'false'
};

/** Shown on your own profile. Bump on every release. */
export const APP_VERSION = '2.0.122126';

// Absolute backend origin when the API is NOT proxied through the same host.
// Leave empty when Vercel rewrites /api and /files to the backend.
export const API_ORIGIN = (import.meta.env.VITE_API_ORIGIN || '').replace(/\/$/, '');
// WebSockets can't go through Vercel rewrites, so this usually points at the backend directly.
export const WS_URL = import.meta.env.VITE_WS_URL || '';

export const COMMUNITY_COLORS = ['#077BB1', '#157A43', '#A3245F', '#C25A14', '#5A2FB0', '#0B7285', '#B42323', '#125C7E'];
export const REACTIONS = [
  { type: 'LIKE', emoji: '👍', label: 'Like' },
  { type: 'LOVE', emoji: '❤️', label: 'Love' },
  { type: 'CELEBRATE', emoji: '🎉', label: 'Celebrate' },
  { type: 'CLAP', emoji: '👏', label: 'Applause' },
  { type: 'LAUGH', emoji: '😂', label: 'Haha' }
];
