export const PAYMENT_METHOD_CODES = ['mtn', 'moov', 'card'] as const;
export type PaymentMethodCode = (typeof PAYMENT_METHOD_CODES)[number];

export type SocialPlatform = 'tiktok' | 'facebook' | 'instagram';

export type DeliveryZone = { name: string; fee_xof: number };

export type SiteSettings = {
  business_name: string;
  logo_url: string;
  whatsapp: string;
  contact_email: string;
  phone: string;
  address: string;
  hours: string;
  tiktok_url: string;
  facebook_url: string;
  instagram_url: string;
  payment_methods: PaymentMethodCode[];
  delivery_zones: DeliveryZone[];
};

export const PAYMENT_METHODS: Record<PaymentMethodCode, { name: string; detail: string }> = {
  mtn: { name: 'MTN Mobile Money', detail: 'MTN MoMo' },
  moov: { name: 'Moov Money', detail: 'Moov Money' },
  card: { name: 'Carte bancaire', detail: 'Visa · Mastercard' },
};

export function paymentMethodLabel(code: PaymentMethodCode): string {
  return code === 'card' ? 'Carte bancaire' : PAYMENT_METHODS[code].detail;
}

export const DEFAULT_SITE_SETTINGS: SiteSettings = {
  business_name: 'SAVORA',
  logo_url: '/savora-logo.jpg',
  whatsapp: '0141568990',
  contact_email: '',
  phone: '',
  address: 'Cotonou, Bénin',
  hours: '',
  tiktok_url: 'https://www.tiktok.com/@culinary_byeni',
  facebook_url: '',
  instagram_url: '',
  payment_methods: ['mtn', 'moov', 'card'],
  delivery_zones: [],
};

const SOCIAL_BASE: Record<SocialPlatform, string> = {
  tiktok: 'https://www.tiktok.com/',
  facebook: 'https://www.facebook.com/',
  instagram: 'https://www.instagram.com/',
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function asString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);
  return '';
}

function asRecord(value: unknown): Record<string, unknown> {
  if (value && typeof value === 'object' && !Array.isArray(value)) return value as Record<string, unknown>;
  if (typeof value === 'string') {
    try {
      const parsed: unknown = JSON.parse(value);
      return asRecord(parsed);
    } catch {
      return {};
    }
  }
  return {};
}

export function digitsOnly(value: string): string {
  return value.replace(/\D/g, '');
}

export function isValidEmail(value: string): boolean {
  return EMAIL_PATTERN.test(value.trim());
}

function normalizeHttpUrl(value: unknown, allowRelativePath: boolean): string {
  const raw = asString(value);
  if (!raw) return '';
  if (raw.startsWith('/')) return allowRelativePath && raw.length > 1 && !raw.startsWith('//') ? raw : '';
  const candidate = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (!parsed.hostname) return '';
    return parsed.href;
  } catch {
    return '';
  }
}

export function normalizeSocialUrl(value: unknown, platform?: SocialPlatform): string {
  const raw = asString(value);
  if (!raw) return '';
  if (raw.startsWith('@')) {
    if (!platform) return '';
    const handle = raw.slice(1).replace(/^\/+|\/+$/g, '');
    if (!/^[A-Za-z0-9._-]+$/.test(handle)) return '';
    return platform === 'tiktok' ? `${SOCIAL_BASE.tiktok}@${handle}` : `${SOCIAL_BASE[platform]}${handle}`;
  }
  return normalizeHttpUrl(raw, false);
}

export function normalizeLogoUrl(value: unknown): string {
  return normalizeHttpUrl(value, true);
}

function normalizePhoneNumber(value: unknown): string {
  const digits = digitsOnly(asString(value));
  return digits.length >= 8 ? digits : '';
}

function normalizeDeliveryZones(value: unknown): DeliveryZone[] {
  if (!Array.isArray(value)) return [];
  const zones: DeliveryZone[] = [];
  for (const zone of value) {
    if (!zone || typeof zone !== 'object' || Array.isArray(zone)) continue;
    const item = zone as Record<string, unknown>;
    const name = asString(item.name);
    const fee = Number(item.fee_xof);
    if (!name || !Number.isFinite(fee) || fee < 0) continue;
    zones.push({ name, fee_xof: Math.round(fee) });
  }
  return zones;
}

export function normalizeSiteSettings(value: unknown): SiteSettings {
  const raw = asRecord(value);
  const requestedMethods = Array.isArray(raw.payment_methods) ? raw.payment_methods : [];
  const paymentMethods = PAYMENT_METHOD_CODES.filter(code => requestedMethods.includes(code));
  const email = asString(raw.contact_email);

  return {
    business_name: asString(raw.business_name) || DEFAULT_SITE_SETTINGS.business_name,
    logo_url: normalizeLogoUrl(raw.logo_url) || DEFAULT_SITE_SETTINGS.logo_url,
    whatsapp: normalizePhoneNumber(raw.whatsapp) || DEFAULT_SITE_SETTINGS.whatsapp,
    contact_email: isValidEmail(email) ? email : '',
    phone: normalizePhoneNumber(raw.phone),
    address: asString(raw.address) || DEFAULT_SITE_SETTINGS.address,
    hours: asString(raw.hours),
    tiktok_url: normalizeSocialUrl(raw.tiktok_url, 'tiktok') || DEFAULT_SITE_SETTINGS.tiktok_url,
    facebook_url: normalizeSocialUrl(raw.facebook_url, 'facebook'),
    instagram_url: normalizeSocialUrl(raw.instagram_url, 'instagram'),
    payment_methods: paymentMethods.length ? paymentMethods : [...DEFAULT_SITE_SETTINGS.payment_methods],
    delivery_zones: normalizeDeliveryZones(raw.delivery_zones),
  };
}

export function toInternationalDigits(value: string): string {
  const digits = digitsOnly(value);
  if (!digits) return '';
  if (digits.startsWith('229')) return digits;
  if (digits.startsWith('0')) return `229${digits}`;
  return digits;
}

function groupDigits(digits: string): string {
  return digits.replace(/(\d{2})(?=\d)/g, '$1 ').trim();
}

export function formatPhoneDisplay(value: string): string {
  const raw = value.trim();
  const digits = digitsOnly(raw);
  if (!digits) return raw;
  if (digits.startsWith('229') && digits.length >= 11) return `+229 ${groupDigits(digits.slice(3))}`;
  if (digits.length === 10 && digits.startsWith('0')) return groupDigits(digits);
  return raw;
}

export function sitePhoneDisplay(settings: SiteSettings): string {
  return formatPhoneDisplay(settings.phone)
    || formatPhoneDisplay(settings.whatsapp)
    || formatPhoneDisplay(DEFAULT_SITE_SETTINGS.whatsapp);
}

export function sitePhoneUri(settings: SiteSettings): string {
  const digits = toInternationalDigits(settings.phone)
    || toInternationalDigits(settings.whatsapp)
    || toInternationalDigits(DEFAULT_SITE_SETTINGS.whatsapp);
  return `tel:+${digits}`;
}

export function whatsappUrl(settings: SiteSettings, message?: string): string {
  const digits = toInternationalDigits(settings.whatsapp) || toInternationalDigits(DEFAULT_SITE_SETTINGS.whatsapp);
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}
