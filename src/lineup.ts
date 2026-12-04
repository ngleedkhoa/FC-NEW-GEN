/** Thuật toán chọn đội hình (không dùng thư viện ngoài): chấm điểm từ thống kê + xếp theo vị trí yêu thích */
import type { Match, Player } from './lib';

export type Size = 5 | 7;
export type Formation = { id: string; lines: [number, number, number] }; // số người hàng thủ - giữa - công (chưa kể thủ môn)
export type Slot = { code: string; x: number; y: number }; // x, y tính theo % của sân (y nhỏ = gần khung thành đối phương)
export type Stat = { p: number; g: number; a: number; w: number; d: number; l: number; cs: number; ga: number };

export const FORMATIONS: Record<Size, Formation[]> = {
  5: [{ id: '2-1-1', lines: [2, 1, 1] }, { id: '1-2-1', lines: [1, 2, 1] }, { id: '1-1-2', lines: [1, 1, 2] }],
  7: [{ id: '2-3-1', lines: [2, 3, 1] }, { id: '3-2-1', lines: [3, 2, 1] }, { id: '2-2-2', lines: [2, 2, 2] }, { id: '3-1-2', lines: [3, 1, 2] }],
};

const DEF: Record<number, string[]> = { 1: ['CB'], 2: ['LB', 'RB'], 3: ['LB', 'CB', 'RB'] };
const MID: Record<number, string[]> = { 1: ['CM'], 2: ['CM', 'CM'], 3: ['LM', 'CM', 'RM'] };
const FWD: Record<number, string[]> = { 1: ['ST'], 2: ['ST', 'CF'], 3: ['LW', 'ST', 'RW'] };

export function buildSlots(f: Formation): Slot[] {
  const out: Slot[] = [{ code: 'GK', x: 50, y: 86 }];
  const ys = [67, 45, 22];
  [DEF, MID, FWD].forEach((tbl, i) => {
    const codes = tbl[f.lines[i]] || [];
    codes.forEach((code, k) => out.push({ code, x: ((k + 1) / (codes.length + 1)) * 100, y: ys[i] }));
  });
  return out;
}

/** Mức phù hợp giữa vị trí trên sơ đồ (hàng) và vị trí yêu thích của cầu thủ (cột) */
const FAM: Record<string, Record<string, number>> = {
  GK: {},
  CB: { CDM: .65, LB: .6, RB: .6 }, LB: { LM: .7, CB: .6, RB: .55, LW: .5 }, RB: { RM: .7, CB: .6, LB: .55, RW: .5 },
  CDM: { CM: .85, CB: .7, CAM: .5 }, CM: { CDM: .85, CAM: .85, LM: .6, RM: .6 }, CAM: { CM: .85, CF: .7, ST: .6, RW: .65, LW: .65, CDM: .5 },
  LM: { LW: .85, CM: .65, LB: .6, RM: .6 }, RM: { RW: .85, CM: .65, RB: .6, LM: .6 },
  LW: { LM: .85, RW: .7, ST: .65, CF: .6, CAM: .6 }, RW: { RM: .85, LW: .7, ST: .65, CF: .6, CAM: .6 },
  ST: { CF: .95, RW: .65, LW: .65, CAM: .6 }, CF: { ST: .95, CAM: .75, RW: .6, LW: .6 },
};
export function compat(code: string, prefs?: string[]) {
  if (!prefs?.length) return code === 'GK' ? 0.08 : 0.5;
  let b = 0;
  for (const p of prefs) b = Math.max(b, p === code ? 1 : FAM[code]?.[p] ?? 0);
  return code === 'GK' ? Math.max(b, 0.05) : Math.max(b, 0.22);
}

/* ---------- Thống kê và chấm điểm ---------- */
const goalSide = (g: Match['goals'][number]) => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);

export function collect(players: Player[], matches: Match[]): Map<string, Stat> {
  const map = new Map<string, Stat>(players.map(p => [p.id, { p: 0, g: 0, a: 0, w: 0, d: 0, l: 0, cs: 0, ga: 0 }]));
  for (const m of matches) {
    const a = m.goals.filter(g => goalSide(g) === 'A').length, b = m.goals.filter(g => goalSide(g) === 'B').length;
    for (const side of ['A', 'B'] as const) {
      const mine = side === 'A' ? a : b, theirs = side === 'A' ? b : a;
      for (const id of (side === 'A' ? m.teamA : m.teamB).players) {
        const s = map.get(id); if (!s) continue;
        s.p++; s.ga += theirs; if (theirs === 0) s.cs++;
        mine > theirs ? s.w++ : mine < theirs ? s.l++ : s.d++;
      }
    }
    for (const g of m.goals) {
      if (g.scorer && g.kind !== 'og') { const s = map.get(g.scorer); if (s) s.g++; }
      if (g.assist) { const s = map.get(g.assist); if (s) s.a++; }
    }
  }
  return map;
}

const GROUP: Record<string, 'def' | 'mid' | 'fwd'> = { GK: 'def', CB: 'def', LB: 'def', RB: 'def', CDM: 'mid', CM: 'mid', CAM: 'mid', LM: 'mid', RM: 'mid', RW: 'fwd', LW: 'fwd', ST: 'fwd', CF: 'fwd' };
const W = { def: [0.2, 0.45, 0.35], mid: [0.45, 0.35, 0.2], fwd: [0.65, 0.3, 0.05] } as const;

/** Điểm 0–10 của một cầu thủ khi chơi ở vị trí `code` (0 nếu chưa ra sân) */
export function rating(st: Stat | undefined, code: string): number {
  if (!st || !st.p) return 0;
  const p = st.p;
  const att = (3 * st.g + 2 * st.a) / p, team = (st.w + 0.4 * st.d - 0.25 * st.l) / p, def = st.cs / p - (0.25 * st.ga) / p;
  const [wa, wt, wd] = W[GROUP[code] || 'mid'];
  const val = (p / (p + 1.5)) * (wa * att + wt * team + wd * def) + Math.min(p, 10) * 0.03;
  return Math.round((5 + 4.8 * Math.tanh(val * 0.8)) * 10) / 10;
}

/* ---------- Chọn người ---------- */
export function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Đội hình tốt nhất. seed 0 = tốt nhất; seed > 0 = phương án thay thế (thêm nhiễu nhỏ) */
export function bestLineup(slots: Slot[], players: Player[], stats: Map<string, Stat>, seed: number, onlyPlayed: boolean): (string | null)[] {
  const rnd = mulberry32(seed * 7919 + 13);
  let pool = players.filter(p => !onlyPlayed || (stats.get(p.id)?.p || 0) > 0);
  if (!onlyPlayed && pool.length < slots.length) pool = players;
  const noise = seed === 0 ? 0 : 0.22;
  const val = new Map<string, number>();
  const V = (si: number, p: Player) => {
    const k = si + ':' + p.id;
    if (!val.has(k)) val.set(k, Math.pow(compat(slots[si].code, p.positions), 1.2) * (0.25 + rating(stats.get(p.id), slots[si].code) / 10) + noise * rnd());
    return val.get(k)!;
  };
  const res: (string | null)[] = slots.map(() => null);
  const used = new Set<string>();
  const order = slots.map((_, i) => i).sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : 0));
  for (const si of order) {
    let best: Player | null = null, bv = -1;
    for (const p of pool) if (!used.has(p.id)) { const v = V(si, p); if (v > bv) { bv = v; best = p; } }
    if (best) { res[si] = best.id; used.add(best.id); }
  }
  // cải thiện bằng hoán đổi / thay người
  const byId = new Map(pool.map(p => [p.id, p]));
  for (let it = 0; it < 40; it++) {
    let improved = false;
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      if (!res[i] || !res[j]) continue;
      const pi = byId.get(res[i]!)!, pj = byId.get(res[j]!)!;
      if (V(i, pj) + V(j, pi) > V(i, pi) + V(j, pj) + 1e-9) { [res[i], res[j]] = [res[j], res[i]]; improved = true; }
    }
    for (let i = 0; i < slots.length; i++) {
      const cur = res[i] ? V(i, byId.get(res[i]!)!) : -1;
      for (const p of pool) if (!used.has(p.id) && V(i, p) > cur + 1e-9) { if (res[i]) used.delete(res[i]!); res[i] = p.id; used.add(p.id); improved = true; break; }
    }
    if (!improved) break;
  }
  return res;
}

/**
 * Chia hai đội đều nhau (chênh tối đa 1 người). Thủ môn (GK) được chia đều hai bên.
 * balanced = true: cân bằng theo điểm phong độ (xếp rắn), vẫn có độ ngẫu nhiên.
 */
export function splitTeams(ids: string[], players: Player[], scores: Map<string, number>, balanced: boolean): { a: string[]; b: string[] } {
  const shuffle = <T,>(x: T[]) => { const r = [...x]; for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; } return r; };
  const a: string[] = [], b: string[] = [];
  if (balanced) {
    const order = shuffle(ids).map(id => ({ id, v: (scores.get(id) || 0) + Math.random() * 10 })).sort((x, y) => y.v - x.v);
    order.forEach((o, i) => (i % 4 === 0 || i % 4 === 3 ? a : b).push(o.id));
  } else {
    const isGk = (id: string) => !!players.find(p => p.id === id)?.positions?.includes('GK');
    const gks = shuffle(ids.filter(isGk)), rest = shuffle(ids.filter(id => !isGk(id)));
    const first = Math.random() < 0.5;
    gks.forEach((id, i) => ((i % 2 === 0) === first ? a : b).push(id));
    for (const id of rest) (a.length < b.length ? a : b.length < a.length ? b : Math.random() < 0.5 ? a : b).push(id);
  }
  return Math.random() < 0.5 ? { a, b } : { a: b, b: a };
}

/** Xếp ngẫu nhiên lại các cầu thủ đang có vào các vị trí (thủ môn ưu tiên người thích GK) */
export function shuffleAssign(slots: Slot[], cur: (string | null)[], players: Player[]): (string | null)[] {
  const ids = cur.filter((x): x is string => !!x);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  const gk = ids.findIndex(id => players.find(p => p.id === id)?.positions?.includes('GK'));
  if (gk > 0) [ids[0], ids[gk]] = [ids[gk], ids[0]];
  const res: (string | null)[] = slots.map(() => null);
  const empty = cur.map((x, i) => (x ? -1 : i)).filter(i => i >= 0);
  let k = 0;
  for (let i = 0; i < slots.length; i++) if (!empty.includes(i) && k < ids.length) res[i] = ids[k++];
  return res;
}

/* ---------- Ngày / tuần (thứ Hai là đầu tuần) ---------- */
const pad = (n: number) => String(n).padStart(2, '0');
const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseIso = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
export const addDays = (s: string, n: number) => { const d = parseIso(s); d.setDate(d.getDate() + n); return toIso(d); };
export const weekStart = (s: string) => addDays(s, -((parseIso(s).getDay() + 6) % 7));

/** Đồng đội chơi cùng đội nhiều nhất */
export function topMates(id: string, matches: Match[]): { id: string; n: number }[] {
  const c = new Map<string, number>();
  for (const m of matches) {
    const side = m.teamA.players.includes(id) ? m.teamA : m.teamB.players.includes(id) ? m.teamB : null;
    if (side) for (const o of side.players) if (o !== id) c.set(o, (c.get(o) || 0) + 1);
  }
  return [...c].map(([k, n]) => ({ id: k, n })).sort((a, b) => b.n - a.n);
}
