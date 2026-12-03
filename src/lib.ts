import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export type Player = { id: string; name: string; avatarVer: number; username?: string; positions?: string[]; number?: number | null };
export const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CM', 'CDM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
export type Goal = { id: string; side: 'A' | 'B'; scorer: string | null; assist: string | null };
export type Match = {
  id: string; type: 'noibo' | 'keo'; date: string; createdAt: number;
  teamA: { name: string; players: string[] }; teamB: { name: string; players: string[] };
  goals: Goal[];
};
export type Comment = { id: string; matchId: string; playerId: string; text: string; at: number };
export type Data = { players: Player[]; matches: Match[]; comments: Comment[]; logoVer: number; isAdmin: boolean; me: Player | null };

const TK = 'fcng_token';
const AK = 'fcng_admin';
export const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string | null) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch {} },
};
export const playerToken = () => store.get(TK);
export const adminToken = () => store.get(AK);
export const setPlayerToken = (t: string | null) => store.set(TK, t);
export const setAdminToken = (t: string | null) => store.set(AK, t);

export async function call<T = any>(path: string, method = 'GET', body?: unknown, admin = false): Promise<T> {
  const t = admin ? adminToken() : playerToken();
  const res = await fetch('/api/' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(t ? { Authorization: `Bearer ${t}` } : {}), ...(adminToken() ? { 'X-Admin': adminToken()! } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const j = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(j.error || 'Có lỗi xảy ra');
  return j as T;
}

export function useData() {
  const [data, setData] = useState<Data | null>(null);
  const [error, setError] = useState('');
  const reload = useCallback(async (): Promise<Data | null> => {
    try { const d = await call<Data>('data'); setData(d); setError(''); return d; }
    catch (e: any) { setError(e.message); return null; }
  }, []);
  useEffect(() => { reload(); const i = setInterval(reload, 30000); return () => clearInterval(i); }, [reload]);
  return { data, error, reload };
}

export function useHash() {
  const get = () => (location.hash.replace(/^#\/?/, '') || 'matches');
  const [h, setH] = useState(get);
  useEffect(() => { const f = () => { setH(get()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

/* ---------- Thống kê ---------- */
export const score = (m: Match) => ({ a: m.goals.filter(g => g.side === 'A').length, b: m.goals.filter(g => g.side === 'B').length });
export const sortMatches = (ms: Match[]) => [...ms].sort((x, y) => (y.date.localeCompare(x.date)) || (y.createdAt - x.createdAt));
export const inRange = (m: Match, from: string, to: string) => (!from || m.date >= from) && (!to || m.date <= to);
export const fmtDate = (d: string) => d.split('-').reverse().join('/');
export const today = () => { const d = new Date(); return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

export type Row = { p: Player; played: number; goals: number; assists: number; ga: number; wins: number; draws: number; losses: number };
export function playerRows(players: Player[], matches: Match[]): Row[] {
  const map = new Map<string, Row>(players.map(p => [p.id, { p, played: 0, goals: 0, assists: 0, ga: 0, wins: 0, draws: 0, losses: 0 }]));
  for (const m of matches) {
    const s = score(m);
    for (const side of ['A', 'B'] as const) {
      const mine = side === 'A' ? s.a : s.b, theirs = side === 'A' ? s.b : s.a;
      for (const id of (side === 'A' ? m.teamA : m.teamB).players) {
        const r = map.get(id); if (!r) continue;
        r.played++; mine > theirs ? r.wins++ : mine < theirs ? r.losses++ : r.draws++;
      }
    }
    for (const g of m.goals) {
      if (g.scorer) { const r = map.get(g.scorer); if (r) { r.goals++; r.ga++; } }
      if (g.assist) { const r = map.get(g.assist); if (r) { r.assists++; r.ga++; } }
    }
  }
  return [...map.values()];
}

export function clubForm(matches: Match[]) {
  const keo = matches.filter(m => m.type === 'keo').sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt);
  const res = keo.map(m => { const s = score(m); return { m, gf: s.a, ga: s.b, r: (s.a > s.b ? 'W' : s.a < s.b ? 'L' : 'D') as 'W' | 'D' | 'L' }; });
  const w = res.filter(x => x.r === 'W').length, d = res.filter(x => x.r === 'D').length, l = res.filter(x => x.r === 'L').length;
  const gf = res.reduce((n, x) => n + x.gf, 0), ga = res.reduce((n, x) => n + x.ga, 0);
  let streak = { r: '' as '' | 'W' | 'D' | 'L', n: 0 };
  for (let i = res.length - 1; i >= 0; i--) {
    if (!streak.r) streak = { r: res[i].r, n: 1 };
    else if (res[i].r === streak.r) streak.n++;
    else break;
  }
  let unbeaten = 0;
  for (let i = res.length - 1; i >= 0 && res[i].r !== 'L'; i--) unbeaten++;
  return { res, p: res.length, w, d, l, gf, ga, streak, unbeaten, rate: res.length ? Math.round((w / res.length) * 100) : 0 };
}

/** Vuốt ngang để đổi mục (bỏ qua khi vuốt trong bảng cuộn ngang, ô nhập, hộp thoại). dir: +1 = mục kế, -1 = mục trước */
export function useSwipe(ref: RefObject<HTMLElement | null>, onSwipe: (dir: 1 | -1) => void, enabled = true) {
  const cb = useRef(onSwipe);
  cb.current = onSwipe;
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let x = 0, y = 0, t = 0, ok = false;
    const start = (e: TouchEvent) => {
      const tg = e.target as HTMLElement;
      ok = e.touches.length === 1 && !tg.closest('.scroll-x, input, textarea, select, [data-noswipe]');
      x = e.touches[0].clientX; y = e.touches[0].clientY; t = Date.now();
    };
    const end = (e: TouchEvent) => {
      if (!ok) return;
      ok = false;
      const c = e.changedTouches[0], dx = c.clientX - x, dy = c.clientY - y;
      if (Date.now() - t < 700 && Math.abs(dx) > 64 && Math.abs(dx) > Math.abs(dy) * 1.6) cb.current(dx < 0 ? 1 : -1);
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchend', end, { passive: true });
    return () => { el.removeEventListener('touchstart', start); el.removeEventListener('touchend', end); };
  }, [ref, enabled]);
}

/** "Phan Thiên Ân" -> "T. Ân"; "Nguyễn Lê Đăng Khoa" -> "Đ. Khoa" (chữ cái đầu của từ đứng trước tên + tên chính) */
export function shortName(full: string) {
  const w = full.normalize('NFC').trim().split(/\s+/).filter(Boolean);
  if (w.length < 2) return w[0] || '';
  return `${[...w[w.length - 2]][0].toLocaleUpperCase('vi')}. ${w[w.length - 1]}`;
}

/** Ẩn thanh điều hướng khi kéo xuống, hiện lại khi kéo lên */
export function useHideOnScroll() {
  const [hidden, setHidden] = useState(false);
  useEffect(() => {
    let last = window.scrollY, tick = false;
    const on = () => {
      if (tick) return;
      tick = true;
      requestAnimationFrame(() => {
        const y = window.scrollY, d = y - last;
        if (y < 60) setHidden(false);
        else if (d > 8) setHidden(true);
        else if (d < -8) setHidden(false);
        if (Math.abs(d) > 8 || y < 60) last = y;
        tick = false;
      });
    };
    const show = () => setHidden(false);
    window.addEventListener('scroll', on, { passive: true });
    window.addEventListener('hashchange', show);
    window.addEventListener('focusin', show);
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('hashchange', show); window.removeEventListener('focusin', show); };
  }, []);
  return hidden;
}
