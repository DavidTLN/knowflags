// lib/trackGame.js
//
// Evenements de jeu : game_start, game_complete, game_abandon.
// Une session par jeu (game_session_id) vit dans ce module, ce qui evite de
// toucher a l'etat de chaque jeu. Les parametres sont passes par une fonction
// pour qu'une erreur de lecture ne casse jamais la partie : tout est dans un
// try/catch.
//
// game_id = la valeur exacte de game_scores_log.game, pour que GA4 et Supabase
// se rejoignent sans table de correspondance.

import { track, cleanId } from '@/lib/track'

const sessions = {}

function uuid() {
  try { return crypto.randomUUID() } catch { return String(Date.now()) + Math.random().toString(16).slice(2) }
}

const slug = (v) => {
  const c = cleanId(v)
  return c ? c.replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '') : null
}

function base(gameId, s) {
  return {
    game_id: gameId,
    game_scope: s.scope || 'world',
    difficulty: s.difficulty ?? null,
    is_daily: !!s.isDaily,
    game_session_id: s.id,
    mode_key: s.modeKey ?? null,
  }
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null)

export function trackGameStart(gameId, getCfg = () => ({})) {
  try {
    const cfg = (typeof getCfg === 'function' ? getCfg() : getCfg) || {}
    const prev = sessions[gameId]
    // Double appel (Strict Mode, re-rendu) : on ignore un second depart rapproche.
    if (prev && !prev.completed && Date.now() - prev.startedAt < 1500) return
    const s = {
      id: uuid(), startedAt: Date.now(), completed: false, abandoned: false,
      scope: (slug(cfg.scope) === 'all' ? 'world' : slug(cfg.scope)) || 'world', difficulty: slug(cfg.difficulty),
      isDaily: !!cfg.isDaily, modeKey: cfg.modeKey || null, questionCount: num(cfg.questionCount),
    }
    sessions[gameId] = s
    track('game_start', { ...base(gameId, s), question_count: s.questionCount })
  } catch { /* ignore */ }
}

export function trackGameComplete(gameId, getData = () => ({})) {
  try {
    const s = sessions[gameId]
    if (!s || s.completed) return
    s.completed = true
    const d = (typeof getData === 'function' ? getData() : getData) || {}
    track('game_complete', {
      ...base(gameId, s),
      score: num(d.score) ?? 0,
      correct_answers: num(d.correct),
      question_count: num(d.questionCount) ?? s.questionCount,
      duration_sec: Math.round((Date.now() - s.startedAt) / 1000),
      attempts_used: num(d.attemptsUsed),
      best_streak: num(d.bestStreak),
    })
  } catch { /* ignore */ }
}

export function trackGameAbandon(gameId) {
  try {
    const s = sessions[gameId]
    if (!s || s.completed || s.abandoned) return
    s.abandoned = true
    track('game_abandon', {
      ...base(gameId, s),
      progress_pct: null,
      duration_sec: Math.round((Date.now() - s.startedAt) / 1000),
    })
  } catch { /* ignore */ }
}

// Meilleur effort : un jeu quitte (fermeture d'onglet) sans etre termine.
// Certains navigateurs mobiles perdent cet envoi : lire la tendance.
if (typeof window !== 'undefined' && !window.__kfAbandonBound) {
  window.__kfAbandonBound = true
  window.addEventListener('pagehide', () => {
    Object.keys(sessions).forEach(trackGameAbandon)
  })
}
