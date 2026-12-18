import { useCallback, useEffect, useState } from 'react';
import type { FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Eye, EyeOff, LockKeyhole, MailCheck, UserPlus, UserRound } from 'lucide-react';
import { useAuthState } from './lib/auth';
import { MINIMUM_PASSWORD_LENGTH, PASSWORD_MINIMUM_MESSAGE, isPasswordLongEnough } from './lib/password';
import { resolvePostLoginPath } from './lib/redirect';
import { useSiteSettings } from './lib/siteSettingsContext';
import { supabase, supabaseConfigured } from './lib/supabase';
import './auth.css';

type Mode = 'login' | 'signup';
type Feedback = { kind: 'error' | 'success'; text: string } | null;

export function AuthPage() {
  const { business_name } = useSiteSettings();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const redirectParam = searchParams.get('redirect');
  const auth = useAuthState();
  const [mode, setMode] = useState<Mode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [feedback, setFeedback] = useState<Feedback>(null);
  const [busy, setBusy] = useState(false);

  const goTo = useCallback((role: string | null) => {
    const target = resolvePostLoginPath({ redirect: redirectParam, role });
    if (target === '/admin/') { window.location.assign('/admin/'); return; }
    navigate(target, { replace: true });
  }, [navigate, redirectParam]);

  useEffect(() => {
    if (auth.loading || !auth.email) return;
    goTo(auth.role);
  }, [auth.loading, auth.email, auth.role, goTo]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setFeedback(null);
    try {
      if (mode === 'signup') {
        if (!isPasswordLongEnough(password)) {
          setFeedback({ kind: 'error', text: PASSWORD_MINIMUM_MESSAGE });
          return;
        }
        const { data, error } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { data: { display_name: name.trim(), phone: phone.trim() } },
        });
        if (error) {
          setFeedback({
            kind: 'error',
            text: error.message === 'User already registered'
              ? 'Un compte existe déjà avec cette adresse. Connectez-vous.'
              : /429|too many|rate limit/i.test(error.message)
                ? 'Trop de tentatives d’inscription. Réessayez dans quelques minutes.'
                : `Inscription impossible : ${error.message}`,
          });
          return;
        }
        if (!data.session) {
          setFeedback({
            kind: 'success',
            text: `Compte créé. Un e-mail de vérification a été envoyé à ${email.trim()}. Ouvrez-le et cliquez sur le lien pour activer votre compte, puis connectez-vous. Pensez à vérifier vos courriers indésirables.`,
          });
          setPassword('');
          setShowPassword(false);
          setMode('login');
          return;
        }
        goTo(null);
        return;
      }
      const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) {
        setFeedback({ kind: 'error', text: 'Connexion impossible. Vérifiez vos identifiants ou créez un compte.' });
        return;
      }
      const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).maybeSingle();
      goTo(profile?.role ?? 'customer');
    } finally {
      setBusy(false);
    }
  };

  if (!supabaseConfigured) {
    return <div className="page-content auth-page"><div className="auth-card"><LockKeyhole size={28}/><h1>Connexion indisponible</h1><p>La configuration Supabase n’est pas terminée. Le site reste accessible en mode démonstration.</p><Link to="/" className="button button-primary">Retour à l’accueil</Link></div></div>;
  }

  return <div className="page-content auth-page">
    <div className="breadcrumb"><Link to="/">Accueil</Link><span>›</span> {mode === 'signup' ? 'Inscription' : 'Connexion'}</div>
    <div className="auth-card">
      <div className="auth-heading"><span className="auth-icon">{mode === 'signup' ? <UserPlus size={22}/> : <UserRound size={22}/>}</span><span className="eyebrow">ESPACE {business_name}</span><h1>{mode === 'signup' ? 'Créer un compte' : 'Bon retour parmi nous'}</h1><p>{mode === 'signup' ? 'Suivez vos commandes et accédez à vos formations et e-books.' : 'Connectez-vous pour retrouver votre espace client ou votre administration.'}</p></div>
      <div className="auth-tabs" role="tablist" aria-label="Type de compte">
        <button type="button" role="tab" aria-selected={mode === 'login'} className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setFeedback(null); }}>Se connecter</button>
        <button type="button" role="tab" aria-selected={mode === 'signup'} className={mode === 'signup' ? 'active' : ''} onClick={() => { setMode('signup'); setFeedback(null); }}>Créer un compte</button>
      </div>
      <form className="auth-form" onSubmit={submit}>
        {mode === 'signup' && <>
          <label>Nom affiché<input autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Votre nom" required/></label>
          <label>Téléphone<input autoComplete="tel" type="tel" value={phone} onChange={e => setPhone(e.target.value)} placeholder="01 90 00 00 00" required/></label>
        </>}
        <label>Adresse e-mail<input autoComplete="username" type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="vous@exemple.com" required/></label>
        <label>Mot de passe<span className="password-field"><input autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} type={showPassword ? 'text' : 'password'} minLength={mode === 'signup' ? MINIMUM_PASSWORD_LENGTH : undefined} value={password} onChange={e => setPassword(e.target.value)} placeholder={mode === 'signup' ? `${MINIMUM_PASSWORD_LENGTH} caractères minimum` : 'Votre mot de passe'} required/><button type="button" className="password-toggle" onClick={() => setShowPassword(value => !value)} aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'} aria-pressed={showPassword}>{showPassword ? <EyeOff size={18}/> : <Eye size={18}/>}</button></span></label>
        {feedback && <p className={`auth-message ${feedback.kind}`} role="status">
          {feedback.kind === 'success' && <MailCheck size={17} aria-hidden="true"/>}
          <span>{feedback.text}</span>
        </p>}
        <button className="button button-primary full-button" disabled={busy} type="submit">{busy ? 'Patientez…' : mode === 'signup' ? 'Créer mon compte' : 'Se connecter'} <ArrowRight size={16}/></button>
      </form>
      <Link to="/" className="auth-back"><ArrowLeft size={15}/> Retour à la boutique</Link>
    </div>
  </div>;
}
