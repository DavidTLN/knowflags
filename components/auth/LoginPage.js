'use client'

import { useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import { useLocale } from 'next-intl'
import { createClient } from '@/lib/supabase-client'
import { createClient as createSupabaseJsClient } from '@supabase/supabase-js'
import { track } from '@/lib/track'
import { markAuthIntent } from '@/lib/authTrack'

function GoogleIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
      <path d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" fill="#4285F4"/>
      <path d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" fill="#34A853"/>
      <path d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z" fill="#FBBC05"/>
      <path d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" fill="#EA4335"/>
    </svg>
  )
}

const T = {
  title:      { en: 'Welcome back',           fr: 'Bon retour' },
  subtitle:   { en: 'Sign in to Knowflags',   fr: 'Connectez-vous à Knowflags' },
  google:     { en: 'Continue with Google',   fr: 'Continuer avec Google' },
  or:         { en: 'or',                     fr: 'ou' },
  email:      { en: 'Email',                  fr: 'Adresse e-mail' },
  password:   { en: 'Password',               fr: 'Mot de passe' },
  signin:     { en: 'Sign in',                fr: 'Se connecter' },
  signup:     { en: 'Sign up',                fr: "S'inscrire" },
  noAccount:  { en: "Don't have an account?", fr: 'Pas encore de compte ?' },
  hasAccount: { en: 'Already have an account?', fr: 'Déjà un compte ?' },
  forgot:     { en: 'Forgot password?',       fr: 'Mot de passe oublié ?' },
  sending:    { en: 'Loading…',               fr: 'Chargement…' },
  resetSent:  { en: 'Reset link sent. Check your inbox.', fr: 'Lien envoyé. Vérifiez votre boîte mail.' },
  errInvalid: { en: 'Invalid email or password.', fr: 'Email ou mot de passe incorrect.' },
  errGeneric: { en: 'Something went wrong. Try again.', fr: 'Une erreur est survenue. Réessayez.' },
}
const tr = (key, locale) => T[key]?.[locale] ?? T[key]?.en ?? key

export default function LoginPage() {
  const locale  = useLocale()
  const router  = useRouter()
  // `next` ramene le joueur d'ou il venait (fin de partie, par exemple).
  // On n'accepte qu'un chemin interne : une URL absolue permettrait de
  // rediriger vers un site tiers depuis un lien forge.
  const params  = useSearchParams()
  const rawNext = params.get('next') || ''
  const next    = rawNext.startsWith('/') && !rawNext.startsWith('//') ? rawNext : null

  const [mode, setMode]         = useState(params.get('mode') === 'signup' ? 'signup' : 'signin')
  const [email, setEmail]       = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState('')
  const [info, setInfo]         = useState('')

  const supabase = createClient()

  async function handleGoogle() {
    setError('')
    markAuthIntent('google')
    await supabase.auth.signInWithOAuth({
      provider: 'google',
      // `next` est transmis au callback pour revenir sur la page demandee (admin, fin de partie...)
      options: { redirectTo: `${location.origin}/${locale}/auth/callback${next ? `?next=${encodeURIComponent(next)}` : ''}` },
    })
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(''); setInfo(''); setLoading(true)
    try {
      if (mode === 'forgot') {
        // Flux « implicite » reserve a cette demande : le lien de l'e-mail porte lui-meme
        // les jetons de session (dans le #fragment). Il fonctionne donc sur n'importe quel
        // appareil ou navigateur, contrairement au flux PKCE qui exige le navigateur d'origine.
        const recoveryClient = createSupabaseJsClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL,
          process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
          { auth: { flowType: 'implicit', persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }
        )
        const { error: err } = await recoveryClient.auth.resetPasswordForEmail(email, {
          redirectTo: `${location.origin}/${locale}/auth/reset-password`,
        })
        if (err) throw err
        setInfo(tr('resetSent', locale))
      } else if (mode === 'signup') {
        const { error: err } = await supabase.auth.signUp({
          email, password,
          options: { emailRedirectTo: `${location.origin}/${locale}` },
        })
        if (err) throw err
        track('sign_up', { method: 'email' })
        setInfo(locale === 'fr'
          ? 'Compte créé ! Vérifiez votre e-mail pour confirmer.'
          : 'Account created! Check your email to confirm.')
      } else {
        const { error: err } = await supabase.auth.signInWithPassword({ email, password })
        if (err) {
          setError(err.message?.toLowerCase().includes('invalid')
            ? tr('errInvalid', locale)
            : tr('errGeneric', locale))
        } else {
          track('login', { method: 'email' })
          router.push(next || `/${locale}`)
        }
      }
    } catch (err) {
      setError(err.message || tr('errGeneric', locale))
    } finally {
      setLoading(false)
    }
  }

  function switchMode(next) { setMode(next); setError(''); setInfo('') }

  const inputStyle = {
    width: '100%', padding: '11px 14px', borderRadius: '10px',
    border: '1.5px solid #E3E7ED', fontSize: '15px', color: '#0E1726',
    backgroundColor: 'white', outline: 'none', boxSizing: 'border-box',
  }
  const labelStyle = {
    display: 'block', fontSize: '13px', fontWeight: '600',
    color: '#475569', marginBottom: '6px',
  }

  return (
    <div style={{
      backgroundColor: '#F6F7F9', minHeight: '100vh',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: '24px 16px',
    }}>
      <div style={{
        backgroundColor: 'white', borderRadius: '20px',
        padding: '32px 30px', width: '100%', maxWidth: '380px',
        boxShadow: '0 4px 32px rgba(14,23,38,0.10)',
      }}>

        {/* Titre — icône et « Bon retour » retirés, on garde la phrase de connexion */}
        <div style={{ textAlign: 'center', marginBottom: '24px' }}>
          <h1 style={{ fontSize: '20px', fontWeight: '800', color: '#0E1726', margin: 0 }}>
            {mode === 'forgot'
              ? (locale === 'fr' ? 'Réinitialiser le mot de passe' : 'Reset your password')
              : mode === 'signup'
                ? tr('signup', locale)
                : tr('subtitle', locale)}
          </h1>
          {mode === 'forgot' && (
            <p style={{ fontSize: '14px', color: '#566173', margin: '6px 0 0' }}>
              {locale === 'fr' ? 'Entrez votre e-mail pour recevoir un lien.' : 'Enter your email to receive a reset link.'}
            </p>
          )}
        </div>

        {/* Social login masqué temporairement (OAuth non fonctionnel) */}
        {false && mode !== 'forgot' && (
          <>
            <button onClick={handleGoogle}
              style={{ width: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '10px', padding: '11px 16px', borderRadius: '10px', border: '1.5px solid #E3E7ED', backgroundColor: 'white', color: '#0E1726', fontSize: '15px', fontWeight: '600', cursor: 'pointer' }}>
              <GoogleIcon />
              {tr('google', locale)}
            </button>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', margin: '20px 0' }}>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#E3E7ED' }} />
              <span style={{ color: '#8A94A6', fontSize: '12px', fontWeight: '500' }}>{tr('or', locale)}</span>
              <div style={{ flex: 1, height: '1px', backgroundColor: '#E3E7ED' }} />
            </div>
          </>
        )}

        {/* Formulaire */}
        <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>

          <div>
            <label style={labelStyle}>{tr('email', locale)}</label>
            <input
              type="email" value={email} required autoComplete="email"
              onChange={e => setEmail(e.target.value)}
              style={inputStyle}
              onFocus={e => e.target.style.borderColor = '#A9B4C6'}
              onBlur={e => e.target.style.borderColor = '#E3E7ED'}
            />
          </div>

          {mode !== 'forgot' && (
            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <label style={{ ...labelStyle, margin: 0 }}>{tr('password', locale)}</label>
                {mode === 'signin' && (
                  <button type="button" onClick={() => switchMode('forgot')}
                    style={{ fontSize: '12px', color: '#A9B4C6', background: 'none', border: 'none', cursor: 'pointer', padding: 0 }}>
                    {tr('forgot', locale)}
                  </button>
                )}
              </div>
              <input
                type="password" value={password} required
                autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
                onChange={e => setPassword(e.target.value)}
                style={inputStyle}
                onFocus={e => e.target.style.borderColor = '#A9B4C6'}
                onBlur={e => e.target.style.borderColor = '#E3E7ED'}
              />
            </div>
          )}

          {error && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#fef2f2', border: '1px solid #fecaca', color: '#991b1b', fontSize: '13px' }}>
              {error}
            </div>
          )}
          {info && (
            <div style={{ padding: '10px 14px', borderRadius: '8px', backgroundColor: '#f0fdf4', border: '1px solid #86efac', color: '#166534', fontSize: '13px' }}>
              {info}
            </div>
          )}

          <button
            type="submit" disabled={loading}
            style={{
              width: '100%', padding: '12px', borderRadius: '10px', border: 'none',
              backgroundColor: loading ? '#8A94A6' : '#0E1726',
              color: 'white', fontSize: '15px', fontWeight: '700',
              cursor: loading ? 'default' : 'pointer', marginTop: '2px',
            }}
          >
            {loading
              ? tr('sending', locale)
              : mode === 'forgot'
                ? (locale === 'fr' ? 'Envoyer le lien' : 'Send reset link')
                : tr(mode, locale)}
          </button>
        </form>

        {/* Switch mode */}
        <div style={{ textAlign: 'center', marginTop: '20px', fontSize: '13px', color: '#566173' }}>
          {mode === 'forgot' ? (
            <button onClick={() => switchMode('signin')}
              style={{ color: '#0E1726', fontWeight: '600', background: 'none', border: 'none', cursor: 'pointer' }}>
              ← {locale === 'fr' ? 'Retour à la connexion' : 'Back to sign in'}
            </button>
          ) : mode === 'signin' ? (
            <>{tr('noAccount', locale)}{' '}
              <button onClick={() => switchMode('signup')}
                style={{ color: '#0E1726', fontWeight: '700', background: 'none', border: 'none', cursor: 'pointer' }}>
                {tr('signup', locale)}
              </button>
            </>
          ) : (
            <>{tr('hasAccount', locale)}{' '}
              <button onClick={() => switchMode('signin')}
                style={{ color: '#0E1726', fontWeight: '700', background: 'none', border: 'none', cursor: 'pointer' }}>
                {tr('signin', locale)}
              </button>
            </>
          )}
        </div>

      </div>
    </div>
  )
}