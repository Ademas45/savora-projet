import { describe, expect, it } from 'vitest';
import {
  DEFAULT_SITE_SETTINGS,
  PAYMENT_METHODS,
  digitsOnly,
  formatPhoneDisplay,
  isValidEmail,
  normalizeLogoUrl,
  normalizeSiteSettings,
  normalizeSocialUrl,
  paymentMethodLabel,
  sitePhoneDisplay,
  sitePhoneUri,
  toInternationalDigits,
  whatsappUrl,
} from './siteSettings';

describe('normalizeSiteSettings', () => {
  it('normalizeSiteSettings_valeurAbsente_retourneLesValeursParDefaut', () => {
    const result = normalizeSiteSettings(undefined);
    expect(result).toEqual(DEFAULT_SITE_SETTINGS);
    expect(result).not.toBe(DEFAULT_SITE_SETTINGS);
    expect(result.payment_methods).not.toBe(DEFAULT_SITE_SETTINGS.payment_methods);
  });

  it('normalizeSiteSettings_champsPersonnalises_conserveLesValeurs', () => {
    const result = normalizeSiteSettings({
      business_name: 'Maison Douce',
      logo_url: 'https://cdn.example.com/logo.png',
      whatsapp: '+229 01 90 00 00 00',
      contact_email: 'bonjour@example.com',
      phone: '0190000000',
      address: 'Porto-Novo, Bénin',
      hours: 'Lun–Sam · 8h–20h',
      tiktok_url: '@maisondouce',
      facebook_url: 'facebook.com/maisondouce',
      instagram_url: 'https://www.instagram.com/maison_douce/',
      payment_methods: ['card', 'mtn', 'card', 'inconnu'],
      delivery_zones: [{ name: 'Cotonou', fee_xof: 1500.4 }, { name: '', fee_xof: 100 }, { name: 'Zone', fee_xof: -1 }],
    });

    expect(result.business_name).toBe('Maison Douce');
    expect(result.logo_url).toBe('https://cdn.example.com/logo.png');
    expect(result.whatsapp).toBe('2290190000000');
    expect(result.contact_email).toBe('bonjour@example.com');
    expect(result.phone).toBe('0190000000');
    expect(result.address).toBe('Porto-Novo, Bénin');
    expect(result.hours).toBe('Lun–Sam · 8h–20h');
    expect(result.tiktok_url).toBe('https://www.tiktok.com/@maisondouce');
    expect(result.facebook_url).toBe('https://facebook.com/maisondouce');
    expect(result.instagram_url).toBe('https://www.instagram.com/maison_douce/');
    expect(result.payment_methods).toEqual(['mtn', 'card']);
    expect(result.delivery_zones).toEqual([{ name: 'Cotonou', fee_xof: 1500 }]);
  });

  it('normalizeSiteSettings_champsVides_reprendLesValeursParDefaut', () => {
    const result = normalizeSiteSettings({
      business_name: '   ',
      logo_url: '',
      whatsapp: 'abc',
      address: ' ',
      tiktok_url: 'javascript:alert(1)',
      contact_email: 'pas-un-email',
      phone: '123',
    });

    expect(result.business_name).toBe(DEFAULT_SITE_SETTINGS.business_name);
    expect(result.logo_url).toBe(DEFAULT_SITE_SETTINGS.logo_url);
    expect(result.whatsapp).toBe(DEFAULT_SITE_SETTINGS.whatsapp);
    expect(result.address).toBe(DEFAULT_SITE_SETTINGS.address);
    expect(result.tiktok_url).toBe(DEFAULT_SITE_SETTINGS.tiktok_url);
    expect(result.contact_email).toBe('');
    expect(result.phone).toBe('');
  });

  it('normalizeSiteSettings_moyensPaiementVides_reprendLesTroisParDefaut', () => {
    const result = normalizeSiteSettings({ payment_methods: [] });
    expect(result.payment_methods).toEqual(['mtn', 'moov', 'card']);
    expect(result.payment_methods).not.toBe(DEFAULT_SITE_SETTINGS.payment_methods);
  });

  it('normalizeSiteSettings_jsonTexte_estAnalyse', () => {
    const result = normalizeSiteSettings('{"business_name":"Atelier Test","hours":"9h–18h"}');
    expect(result.business_name).toBe('Atelier Test');
    expect(result.hours).toBe('9h–18h');
  });
});

describe('normalizeLogoUrl', () => {
  it('normalizeLogoUrl_cheminLocalOuUrlHttp_estAccepte', () => {
    expect(normalizeLogoUrl('/savora-logo.jpg')).toBe('/savora-logo.jpg');
    expect(normalizeLogoUrl('cdn.example.com/logo.png')).toBe('https://cdn.example.com/logo.png');
  });

  it('normalizeLogoUrl_adressesDangereuses_refusees', () => {
    expect(normalizeLogoUrl('//evil.example/logo.png')).toBe('');
    expect(normalizeLogoUrl('javascript:alert(1)')).toBe('');
    expect(normalizeLogoUrl('/')).toBe('');
  });
});

describe('normalizeSocialUrl', () => {
  it('normalizeSocialUrl_identifiant_retourneLeLienComplet', () => {
    expect(normalizeSocialUrl('@mon_atelier', 'tiktok')).toBe('https://www.tiktok.com/@mon_atelier');
    expect(normalizeSocialUrl('@mon_atelier', 'facebook')).toBe('https://www.facebook.com/mon_atelier');
    expect(normalizeSocialUrl('@mon_atelier', 'instagram')).toBe('https://www.instagram.com/mon_atelier');
  });

  it('normalizeSocialUrl_adresseSansProtocole_ajouteHttps', () => {
    expect(normalizeSocialUrl('www.tiktok.com/@atelier', 'tiktok')).toBe('https://www.tiktok.com/@atelier');
  });

  it('normalizeSocialUrl_adressesDangereusesOuRelatives_refusees', () => {
    expect(normalizeSocialUrl('javascript:alert(1)', 'tiktok')).toBe('');
    expect(normalizeSocialUrl('/profil', 'facebook')).toBe('');
    expect(normalizeSocialUrl('@', 'instagram')).toBe('');
    expect(normalizeSocialUrl('@mon_atelier')).toBe('');
  });
});

describe('téléphone et WhatsApp', () => {
  it('digitsOnly_supprimeLesSeparateurs', () => {
    expect(digitsOnly('+229 01 41 56 89 90')).toBe('2290141568990');
  });

  it('toInternationalDigits_ajouteLePrefixeBeninAuxNumerosLocaux', () => {
    expect(toInternationalDigits('0141568990')).toBe('2290141568990');
    expect(toInternationalDigits('2290190000000')).toBe('2290190000000');
    expect(toInternationalDigits('')).toBe('');
  });

  it('formatPhoneDisplay_formateLesNumerosLocauxEtInternationaux', () => {
    expect(formatPhoneDisplay('0141568990')).toBe('01 41 56 89 90');
    expect(formatPhoneDisplay('2290141568990')).toBe('+229 01 41 56 89 90');
    expect(formatPhoneDisplay('22990000000')).toBe('+229 90 00 00 00');
    expect(formatPhoneDisplay('')).toBe('');
  });

  it('sitePhoneDisplay_sansTelephone_reprendLeNumeroWhatsApp', () => {
    expect(sitePhoneDisplay(DEFAULT_SITE_SETTINGS)).toBe('01 41 56 89 90');
    expect(sitePhoneDisplay(normalizeSiteSettings({ phone: '0190000000' }))).toBe('01 90 00 00 00');
  });

  it('sitePhoneUri_construitLeLienTelInternational', () => {
    expect(sitePhoneUri(DEFAULT_SITE_SETTINGS)).toBe('tel:+2290141568990');
    expect(sitePhoneUri(normalizeSiteSettings({ phone: '0190000000' }))).toBe('tel:+2290190000000');
  });

  it('whatsappUrl_construitLeLienEtEncodeLeMessage', () => {
    expect(whatsappUrl(DEFAULT_SITE_SETTINGS)).toBe('https://wa.me/2290141568990');
    expect(whatsappUrl(DEFAULT_SITE_SETTINGS, 'Bonjour SAVORA, je vous contacte.'))
      .toBe('https://wa.me/2290141568990?text=Bonjour%20SAVORA%2C%20je%20vous%20contacte.');
    expect(whatsappUrl(normalizeSiteSettings({ whatsapp: '0190000000' }))).toBe('https://wa.me/2290190000000');
  });
});

describe('validation et libellés', () => {
  it('isValidEmail_accepteUneAdresseValideEtRefuseLeReste', () => {
    expect(isValidEmail('bonjour@example.com')).toBe(true);
    expect(isValidEmail('bonjour@example')).toBe(false);
    expect(isValidEmail('')).toBe(false);
  });

  it('PAYMENT_METHODS_fournitLesLibellesAttendus', () => {
    expect(PAYMENT_METHODS.mtn).toEqual({ name: 'MTN Mobile Money', detail: 'MTN MoMo' });
    expect(PAYMENT_METHODS.moov).toEqual({ name: 'Moov Money', detail: 'Moov Money' });
    expect(PAYMENT_METHODS.card).toEqual({ name: 'Carte bancaire', detail: 'Visa · Mastercard' });
  });

  it('paymentMethodLabel_fournitLesLibellesCourts', () => {
    expect(paymentMethodLabel('mtn')).toBe('MTN MoMo');
    expect(paymentMethodLabel('moov')).toBe('Moov Money');
    expect(paymentMethodLabel('card')).toBe('Carte bancaire');
  });
});
