import { useCallback, useEffect, useRef, useState, type RefObject } from 'react';

export type Player = { id: string; name: string; avatarVer: number; username?: string; positions?: string[]; number?: number | null; formAdj?: number; startTier?: number; manualTier?: number | null; manualAt?: number | null };
export const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CM', 'CDM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];
export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').toLowerCase();
/** Cầu Ngoài: người chơi ngoài CLB (derby, nội bộ). Không có tài khoản, không được chấm điểm. Dùng làm người ghi bàn / kiến tạo bằng mã GUEST. */
export const GUEST = 'guest';
export const GUEST_NAME = 'Cầu Ngoài';
export type Goal = { id: string; side: 'A' | 'B'; kind?: 'normal' | 'pen' | 'og'; scorer: string | null; assist: string | null };
export type Match = {
  id: string; type: 'noibo' | 'keo' | 'derby'; date: string; createdAt: number; size?: 5 | 7;
  teamA: { name: string; players: string[]; guest?: boolean }; teamB: { name: string; players: string[]; guest?: boolean };
  goals: Goal[];
  scores?: Record<string, number>; // điểm trận do admin chỉnh tay (id cầu thủ → điểm)
  positions?: Record<string, string[]>; // vị trí thi đấu thực tế trong trận do admin chỉnh (tối đa 3), thay cho vị trí yêu thích
};
export type Comment = { id: string; matchId: string; playerId: string; text: string; at: number };
/** Quả Bóng Vàng: một đợt bình chọn kín trong tháng. results chỉ có sau khi công bố. */
export type BallotView = { month: string; startAt: number | null; endAt: number | null; locked: boolean; status: 'upcoming' | 'open' | 'closed'; reason: 'locked' | 'ended' | 'all' | null; candidates: string[]; voted: number; total: number; myVote: string[] | null; canVote: boolean; results: { id: string; points: number; firsts: number; votes: number }[] | null };
export const fmtMonth = (m: string) => m.split('-').reverse().join('/');
import type { Tournament } from './tournament';
export type Data = { players: Player[]; matches: Match[]; comments: Comment[]; logoVer: number; isAdmin: boolean; ballots: BallotView[]; me: Player | null; tournaments: Tournament[] };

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
  const get = () => (location.hash.replace(/^#\/?/, '') || (location.pathname.replace(/\/+$/, '') === '/admin' ? 'admin' : 'matches'));
  const [h, setH] = useState(get);
  useEffect(() => { const f = () => { setH(get()); window.scrollTo(0, 0); }; addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }, []);
  return h;
}

/* ---------- Thống kê ---------- */
/** Phản lưới (OG): bàn được tính cho đội còn lại; hiển thị ở đội đã phản lưới */
export const goalSide = (g: Goal): 'A' | 'B' => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);
export const score = (m: Match) => ({ a: m.goals.filter(g => goalSide(g) === 'A').length, b: m.goals.filter(g => goalSide(g) === 'B').length });
export const TYPE_LABEL = { keo: 'Kèo', derby: 'Derby', noibo: 'Nội bộ' } as const;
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
      if (g.scorer && g.kind !== 'og') { const r = map.get(g.scorer); if (r) { r.goals++; r.ga++; } }
      if (g.assist) { const r = map.get(g.assist); if (r) { r.assists++; r.ga++; } }
    }
  }
  return [...map.values()];
}

export function clubForm(matches: Match[]) {
  const keo = matches.filter(m => m.type !== 'noibo').sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt);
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

/** "Phan Thiên Ân" -> "Thiên Ân"; "Nguyễn Lê Đăng Khoa" -> "Đăng Khoa" (bỏ họ, giữ tối đa 2 từ cuối) */
export function givenName(full: string) {
  const w = full.normalize('NFC').trim().split(/\s+/);
  return w.slice(w.length > 2 ? -2 : -1).join(' ');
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

/** Số chạy từ giá trị cũ đến giá trị mới (tắt khi người dùng chọn giảm chuyển động) */
export function useCount(target: number, ms = 700) {
  const [v, setV] = useState(0);
  const prev = useRef(0);
  useEffect(() => {
    const from = prev.current;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || from === target) { setV(target); prev.current = target; return; }
    let raf = 0;
    const t0 = performance.now();
    const tick = (t: number) => {
      const k = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - k, 3);
      setV(Math.round(from + (target - from) * e));
      if (k < 1) raf = requestAnimationFrame(tick); else prev.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, ms]);
  return v;
}

/** Kéo chuột để cuộn ngang trong các vùng .scroll-x (điện thoại dùng vuốt tay tự nhiên) */
export function useDragScroll() {
  useEffect(() => {
    let el: HTMLElement | null = null, sx = 0, sl = 0, moved = false;
    const down = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse' || e.button !== 0) return;
      const tg = e.target as HTMLElement;
      const t = tg.closest('.scroll-x') as HTMLElement | null;
      if (!t || t.scrollWidth <= t.clientWidth || tg.closest('input, select, textarea')) return;
      el = t; sx = e.clientX; sl = t.scrollLeft; moved = false;
    };
    const move = (e: PointerEvent) => {
      if (!el) return;
      const dx = e.clientX - sx;
      if (!moved && Math.abs(dx) > 5) { moved = true; el.classList.add('dragging'); }
      if (moved) el.scrollLeft = sl - dx;
    };
    const up = () => {
      if (!el) return;
      el.classList.remove('dragging');
      if (moved) {
        const stop = (ev: Event) => { ev.stopPropagation(); ev.preventDefault(); };
        window.addEventListener('click', stop, { capture: true, once: true });
        setTimeout(() => window.removeEventListener('click', stop, true), 60);
      }
      el = null; moved = false;
    };
    document.addEventListener('pointerdown', down);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => { document.removeEventListener('pointerdown', down); window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up); };
  }, []);
}

/** Scroll Reveal: các khối (thẻ, bảng, tiêu đề mục, tab...) hiện dần khi cuộn tới. Tự tắt nếu máy bật giảm chuyển động. */
export function useScrollReveal() {
  useEffect(() => {
    const root = document.getElementById('main');
    if (!root || !('IntersectionObserver' in window) || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const SEL = '.panel, .block3d, .fut, article, .tabs, h2, [data-reveal]';
    const SKIP = '.reveal, .pc-card, .hero, .visual, .pitch-box, .sr-only, .modal-in, .modal-bg, .skeleton, [data-noreveal], [role="dialog"]';
    const io = new IntersectionObserver(entries => {
      let i = 0;
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const el = e.target as HTMLElement;
        el.style.setProperty('--sr-d', `${Math.min(i++, 6) * 70}ms`);
        el.setAttribute('data-sr', 'in');
        io.unobserve(el);
      }
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    const prep = (el: Element) => {
      if (el.hasAttribute('data-sr') || el.closest(SKIP) || el.parentElement?.closest('[data-sr]')) return;
      el.setAttribute('data-sr', 'pending');
      io.observe(el);
    };
    const scan = (n: Element) => { if (n.matches(SEL)) prep(n); n.querySelectorAll(SEL).forEach(prep); };
    scan(root);
    const mo = new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.nodeType === 1) scan(n as Element); })));
    mo.observe(root, { childList: true, subtree: true });
    return () => { mo.disconnect(); io.disconnect(); };
  }, []);
}
