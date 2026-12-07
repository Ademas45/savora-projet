import { describe, expect, it } from 'vitest';
import { resolvePostLoginPath, safeAccountRedirect } from './redirect';

describe('safeAccountRedirect', () => {
  it('safeAccountRedirect_chemins_autorises_retourne_le_chemin', () => {
    const allowed = ['/compte', '/compte/achats', '/compte/formations', '/compte/commandes', '/compte/profil'];
    for (const path of allowed) {
      expect(safeAccountRedirect(path)).toBe(path);
    }
  });

  it('safeAccountRedirect_lecteur_uuid_valide_retourne_le_chemin', () => {
    const path = '/compte/formations/23eaea43-6ef2-46a4-bcae-01c2a08a93f0';
    expect(safeAccountRedirect(path)).toBe(path);
  });

  it('safeAccountRedirect_lecteur_identifiant_invalide_rejette', () => {
    expect(safeAccountRedirect('/compte/formations/../admin')).toBeNull();
    expect(safeAccountRedirect('/compte/formations/pas-un-uuid')).toBeNull();
    expect(safeAccountRedirect('/compte/formations/23eaea43-6ef2-46a4-bcae-01c2a08a93f0/extra')).toBeNull();
  });

  it('safeAccountRedirect_url_protocol_relative_rejette', () => {
    expect(safeAccountRedirect('//evil.com')).toBeNull();
  });

  it('safeAccountRedirect_url_absolue_rejette', () => {
    expect(safeAccountRedirect('https://evil.com')).toBeNull();
  });

  it('safeAccountRedirect_backslash_rejette', () => {
    expect(safeAccountRedirect('/\\evil.com')).toBeNull();
  });

  it('safeAccountRedirect_admin_rejette', () => {
    expect(safeAccountRedirect('/admin/')).toBeNull();
  });

  it('safeAccountRedirect_connexion_rejette', () => {
    expect(safeAccountRedirect('/connexion')).toBeNull();
  });

  it('safeAccountRedirect_rubrique_inconnue_rejette', () => {
    expect(safeAccountRedirect('/compte/inconnu')).toBeNull();
  });

  it('safeAccountRedirect_query_string_rejette', () => {
    expect(safeAccountRedirect('/compte?suivant=/admin/')).toBeNull();
  });

  it('safeAccountRedirect_valeur_absente_retourne_null', () => {
    expect(safeAccountRedirect(null)).toBeNull();
    expect(safeAccountRedirect(undefined)).toBeNull();
    expect(safeAccountRedirect('')).toBeNull();
  });
});

describe('resolvePostLoginPath', () => {
  it('resolvePostLoginPath_admin_prioritaire_sur_redirect_client', () => {
    expect(resolvePostLoginPath({ redirect: '/compte/achats', role: 'admin' })).toBe('/admin/');
    expect(resolvePostLoginPath({ redirect: '/compte/profil', role: 'manager' })).toBe('/admin/');
    expect(resolvePostLoginPath({ redirect: '/compte/profil', role: 'customer' })).toBe('/compte/profil');
  });

  it('resolvePostLoginPath_admin_sans_redirect_retourne_admin', () => {
    expect(resolvePostLoginPath({ redirect: null, role: 'admin' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_manager_sans_redirect_retourne_admin', () => {
    expect(resolvePostLoginPath({ redirect: null, role: 'manager' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_client_sans_redirect_retourne_compte', () => {
    expect(resolvePostLoginPath({ redirect: null, role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: null, role: null })).toBe('/compte');
  });

  it('resolvePostLoginPath_redirect_invalide_admin_retourne_admin', () => {
    expect(resolvePostLoginPath({ redirect: '//evil.com', role: 'admin' })).toBe('/admin/');
    expect(resolvePostLoginPath({ redirect: '/admin/', role: 'admin' })).toBe('/admin/');
    expect(resolvePostLoginPath({ redirect: '/compte/inconnu', role: 'customer' })).toBe('/compte');
  });
});
describe('safeAccountRedirect - variantes non canoniques', () => {
  it('safeAccountRedirect_slash_final_rejette', () => {
    expect(safeAccountRedirect('/compte/')).toBeNull();
    expect(safeAccountRedirect('/compte/achats/')).toBeNull();
    expect(safeAccountRedirect('/compte/profil//')).toBeNull();
  });

  it('safeAccountRedirect_casse_alteree_rejette', () => {
    expect(safeAccountRedirect('/COMPTE')).toBeNull();
    expect(safeAccountRedirect('/Compte')).toBeNull();
    expect(safeAccountRedirect('/compte/ACHATS')).toBeNull();
  });

  it('safeAccountRedirect_espaces_autour_rejette', () => {
    expect(safeAccountRedirect(' /compte')).toBeNull();
    expect(safeAccountRedirect('/compte ')).toBeNull();
    expect(safeAccountRedirect('/compte\t')).toBeNull();
    expect(safeAccountRedirect('/compte\n')).toBeNull();
    expect(safeAccountRedirect('/compte\u00a0')).toBeNull();
  });

  it('safeAccountRedirect_query_string_sur_chemin_autorise_rejette', () => {
    expect(safeAccountRedirect('/compte?x=1')).toBeNull();
    expect(safeAccountRedirect('/compte/achats?x=1')).toBeNull();
  });

  it('safeAccountRedirect_fragment_rejette', () => {
    expect(safeAccountRedirect('/compte#profil')).toBeNull();
  });

  it('safeAccountRedirect_schema_javascript_rejette', () => {
    expect(safeAccountRedirect('javascript:alert(1)')).toBeNull();
    expect(safeAccountRedirect('javascript:/compte')).toBeNull();
    expect(safeAccountRedirect('JavaScript:alert(1)')).toBeNull();
  });

  it('safeAccountRedirect_schema_data_rejette', () => {
    expect(safeAccountRedirect('data:text/html,<script>alert(1)</script>')).toBeNull();
    expect(safeAccountRedirect('data:,/compte')).toBeNull();
  });

  it('safeAccountRedirect_traversee_encodee_rejette', () => {
    expect(safeAccountRedirect('//evil.com/%2e%2e')).toBeNull();
    expect(safeAccountRedirect('/compte/%2e%2e')).toBeNull();
    expect(safeAccountRedirect('/%2e%2e/compte')).toBeNull();
    expect(safeAccountRedirect('/compte%2F..%2Fadmin')).toBeNull();
  });

  it('safeAccountRedirect_valeur_encodee_rejette', () => {
    expect(safeAccountRedirect('%2Fcompte')).toBeNull();
    expect(safeAccountRedirect('/%63ompte')).toBeNull();
    expect(safeAccountRedirect('/compte%00')).toBeNull();
  });
});

describe('resolvePostLoginPath - priorite et repli sur role', () => {
  it('resolvePostLoginPath_chaque_section_autorisee_prime_sur_le_role_client', () => {
    const allowed = ['/compte', '/compte/achats', '/compte/formations', '/compte/commandes', '/compte/profil'];
    for (const path of allowed) {
      expect(resolvePostLoginPath({ redirect: path, role: 'admin' })).toBe('/admin/');
      expect(resolvePostLoginPath({ redirect: path, role: 'customer' })).toBe(path);
      expect(resolvePostLoginPath({ redirect: path, role: null })).toBe(path);
    }
  });

  it('resolvePostLoginPath_slash_final_retombe_sur_le_role', () => {
    expect(resolvePostLoginPath({ redirect: '/compte/', role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: '/compte/', role: 'admin' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_casse_alteree_retombe_sur_le_role', () => {
    expect(resolvePostLoginPath({ redirect: '/COMPTE', role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: '/COMPTE', role: 'manager' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_espaces_autour_retombent_sur_le_role', () => {
    expect(resolvePostLoginPath({ redirect: ' /compte', role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: '/compte ', role: 'admin' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_schema_dangereux_retombe_sur_le_role', () => {
    expect(resolvePostLoginPath({ redirect: 'javascript:alert(1)', role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: 'data:text/html,<script>alert(1)</script>', role: 'admin' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_traversee_encodee_retombe_sur_le_role', () => {
    expect(resolvePostLoginPath({ redirect: '//evil.com/%2e%2e', role: 'customer' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: '/%2e%2e/admin', role: 'admin' })).toBe('/admin/');
  });

  it('resolvePostLoginPath_role_casse_alteree_traite_comme_client', () => {
    expect(resolvePostLoginPath({ redirect: null, role: 'ADMIN' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: null, role: 'Admin' })).toBe('/compte');
    expect(resolvePostLoginPath({ redirect: null, role: 'superadmin' })).toBe('/compte');
  });
});