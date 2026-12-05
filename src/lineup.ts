/** Thuật toán chọn đội hình (không dùng thư viện ngoài): chấm điểm từ thống kê + xếp theo vị trí yêu thích */
import type { Match, Player } from './lib';

export type Size = 5 | 7;
export type Formation = { id: string; lines: [number, number, number] }; // số người hàng thủ - giữa - công (chưa kể thủ môn)
export type Slot = { code: string; x: number; y: number }; // x, y tính theo % của sân (y nhỏ = gần khung thành đối phương)
export type Stat = { p: number; g: number; a: number; w: number; d: number; l: number; cs: number; ga: number };

export const FORMATIONS: Record<Size, Formation[]> = {
  5: [{ id: '2-1-1', lines: [2, 1, 1] }, { id: '1-2-1', lines: [1, 2, 1] }, { id: '1-1-2', lines: [1, 1, 2] }, { id: '2-2', lines: [2, 0, 2] }],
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

/* ---------- Chọn người ---------- */
/** Đội hình tốt nhất theo hiệu suất (perf 0..1) và mức phù hợp vị trí. Chỉ xét người có trong perf. */
export function bestLineup(slots: Slot[], players: Player[], perf: Map<string, number>): (string | null)[] {
  const pool = players.filter(p => perf.has(p.id));
  const V = (si: number, p: Player) => Math.pow(compat(slots[si].code, p.positions), 1.2) * (0.25 + (perf.get(p.id) || 0));
  const res: (string | null)[] = slots.map(() => null);
  const used = new Set<string>();
  const order = slots.map((_, i) => i).sort((a, b) => (a === 0 ? -1 : b === 0 ? 1 : 0));
  for (const si of order) {
    let best: Player | null = null, bv = -1;
    for (const p of pool) if (!used.has(p.id)) { const v = V(si, p); if (v > bv) { bv = v; best = p; } }
    if (best) { res[si] = best.id; used.add(best.id); }
  }
  const byId = new Map(pool.map(p => [p.id, p]));
  for (let it = 0; it < 40; it++) {
    let improved = false;
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
      if (!res[i] || !res[j]) continue;
      const pi = byId.get(res[i]!)!, pj = byId.get(res[j]!)!;
      if (V(i, pj) + V(j, pi) > V(i, pi) + V(j, pj) + 1e-9) { [res[i], res[j]] = [res[j], res[i]]; improved = true; }
    }
    if (!improved) break;
  }
  return res;
}

const GROUPS: Record<string, 'gk' | 'def' | 'mid' | 'fwd'> = { GK: 'gk', CB: 'def', LB: 'def', RB: 'def', CDM: 'mid', CM: 'mid', CAM: 'mid', LM: 'mid', RM: 'mid', ST: 'fwd', CF: 'fwd', LW: 'fwd', RW: 'fwd' };

/**
 * Chia hai đội đều số người, sức mạnh xấp xỉ nhau và phân bổ vị trí đều.
 * Thử nhiều cách chia ngẫu nhiên rồi chọn ngẫu nhiên trong nhóm tốt nhất, nên mỗi lần bấm có thể ra tổ hợp khác mà vẫn cân bằng.
 */
export function splitBalanced(ids: string[], players: Player[], power: Map<string, number>): { a: string[]; b: string[] } {
  const n = ids.length, na = Math.ceil(n / 2);
  const vec = new Map(ids.map(id => {
    const ps = (players.find(p => p.id === id)?.positions || []).slice(0, 3);
    const v = { gk: 0, def: 0, mid: 0, fwd: 0 };
    ps.forEach(p => { const g = GROUPS[p]; if (g) v[g] += 1 / ps.length; });
    return [id, v];
  }));
  const cost = (A: string[], B: string[]) => {
    const sum = (t: string[]) => t.reduce((s, id) => s + (power.get(id) || 70), 0);
    const grp = (t: string[], k: 'gk' | 'def' | 'mid' | 'fwd') => t.reduce((s, id) => s + vec.get(id)![k], 0);
    let c = Math.abs(sum(A) / A.length - sum(B) / (B.length || 1)) * 3;
    c += Math.abs(grp(A, 'gk') - grp(B, 'gk')) * 12;
    for (const k of ['def', 'mid', 'fwd'] as const) c += Math.abs(grp(A, k) - grp(B, k)) * 4;
    return c;
  };
  const cand: { a: string[]; b: string[]; c: number }[] = [];
  for (let it = 0; it < 1500; it++) {
    const r = [...ids];
    for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
    const A = r.slice(0, na), B = r.slice(na);
    cand.push({ a: A, b: B, c: cost(A, B) });
  }
  cand.sort((x, y) => x.c - y.c);
  const pick = cand[Math.floor(Math.random() * Math.min(8, cand.length))];
  return Math.random() < 0.5 ? { a: pick.a, b: pick.b } : { a: pick.b, b: pick.a };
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
