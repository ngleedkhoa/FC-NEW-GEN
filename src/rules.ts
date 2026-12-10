/**
 * Quy tắc chấm điểm NGẦM. File này chỉ dùng để tính toán, không hiển thị công thức hay điểm chi tiết ra giao diện.
 * Giao diện chỉ hiện kết quả cuối: Overall (6X–9X), phong độ S/A/B/C/D, G, A, PL.
 */
import type { Match, Player } from './lib';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export const GRADE_RANK: Record<Grade, number> = { S: 4, A: 3, B: 2, C: 1, D: 0 };

/** [nền khi GA=0, bước giảm mỗi bàn khi GA<=2] theo vị trí */
const BASE: Record<string, [number, number]> = {
  GK: [6.9, 0.35],
  CB: [6.45, 0.25], RB: [6.45, 0.25], LB: [6.45, 0.25],
  CDM: [6.1, 0.2], CM: [6.1, 0.2],
  CAM: [5.9, 0.15], LM: [5.9, 0.15], RM: [5.9, 0.15], LW: [5.9, 0.15], RW: [5.9, 0.15],
  ST: [5.75, 0.1], CF: [5.75, 0.1],
};
/** Hệ số thưởng mỗi bậc ít bàn thua theo vị trí (tuyến dưới cao hơn) */
const DEF_COEF: Record<string, number> = {
  GK: 1.1, CB: 0.75, RB: 0.75, LB: 0.75, CDM: 0.7, CM: 0.7,
  CAM: 0.65, LM: 0.65, RM: 0.65, LW: 0.65, RW: 0.65, ST: 0.6, CF: 0.6,
};
/** Số bậc thưởng theo số bàn thua của đội */
const stepsFor = (ga: number) => (ga <= 3 ? 4 - ga : ga === 4 ? 0.25 : 0);
/** Điểm vị trí = nền/thủ trận + thưởng thủ môn (GA <= 4: +1.00) + thưởng ít bàn thua của đội */
function baseFor(pos: string, ga: number): number {
  const [b0, step] = BASE[pos] || BASE.CM;
  const base = ga <= 2 ? b0 - step * ga : Math.max(4, b0 - step * 2 - (ga - 2) * 0.45);
  return base + (pos === 'GK' && ga <= 4 ? 1 : 0) + stepsFor(ga) * (DEF_COEF[pos] ?? DEF_COEF.CM);
}
/** Hệ số [mỗi bàn thắng, mỗi kiến tạo] theo vị trí */
const COEF: Record<string, [number, number]> = {
  ST: [1.2, 0.75], CF: [1.2, 0.75],
  CAM: [1.3, 0.8], LW: [1.3, 0.8], RW: [1.3, 0.8], LM: [1.3, 0.8], RM: [1.3, 0.8],
  CM: [1.4, 0.85], CDM: [1.4, 0.85],
  CB: [1.5, 1.05], RB: [1.5, 1.05], LB: [1.5, 1.05],
  GK: [2.2, 1.35],
};
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Match_Score = Base_Match + Attack_Score + Result_Score + 0.75 (điểm ra sân). Lấy trung bình ba vị trí ưu tiên. */
export function matchTotal(positions: string[] | undefined, ga: number, g: number, a: number, res: 'W' | 'D' | 'L'): number {
  const ps = (positions && positions.length ? positions : ['CM']).slice(0, 3);
  const base = avg(ps.map(p => baseFor(p, ga)));
  const gk = avg(ps.map(p => (COEF[p] || COEF.CM)[0])), ak = avg(ps.map(p => (COEF[p] || COEF.CM)[1]));
  return base + g * gk + a * ak + (res === 'W' ? 0.75 : res === 'D' ? 0.25 : 0) + 0.75;
}
export const gradeFromTotal = (t: number): Grade => (t >= 9 ? 'S' : t >= 8 ? 'A' : t >= 6.5 ? 'B' : t >= 5.5 ? 'C' : 'D');

const goalSide = (g: Match['goals'][number]) => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);

export type Entry = { matchId: string; date: string; createdAt: number; total: number; grade: Grade; g: number; a: number; manual: boolean };

/** Điểm một cầu thủ trong một trận (null nếu không ra sân). Admin chỉnh tay thì lấy điểm đã chỉnh. */
export function playerMatch(p: { id: string; positions?: string[] }, m: Match): { total: number; manual: boolean; g: number; a: number } | null {
  const side = m.teamA.players.includes(p.id) ? 'A' : m.teamB.players.includes(p.id) ? 'B' : null;
  if (!side) return null;
  const a = m.goals.filter(x => goalSide(x) === 'A').length, b = m.goals.filter(x => goalSide(x) === 'B').length;
  const my = side === 'A' ? a : b, their = side === 'A' ? b : a;
  const g = m.goals.filter(x => x.scorer === p.id && x.kind !== 'og').length;
  const ast = m.goals.filter(x => x.assist === p.id).length;
  const o = m.scores?.[p.id];
  const manual = typeof o === 'number' && Number.isFinite(o);
  const ov = m.positions?.[p.id];
  const total = manual ? o : matchTotal(ov && ov.length ? ov : p.positions, their, g, ast, my > their ? 'W' : my === their ? 'D' : 'L');
  return { total, manual, g, a: ast };
}

/** Điểm hiển thị: làm tròn 1 chữ số thập phân, tối đa 10 */
export const shownScore = (t: number) => Math.min(10, Math.round(t * 10) / 10);

/** Các trận cầu thủ đã ra sân (theo thời gian), kèm hạng và tổng điểm ngầm */
export function entriesFor(p: Player, matches: Match[]): Entry[] {
  const out: Entry[] = [];
  for (const m of matches) {
    const r = playerMatch(p, m); if (!r) continue;
    out.push({ matchId: m.id, date: m.date, createdAt: m.createdAt, total: r.total, grade: gradeFromTotal(capped(r.total)), g: r.g, a: r.a, manual: r.manual });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt);
}

/** Match_Score dùng cho phong độ: kẹp trần 10 */
const capped = (t: number) => Math.min(10, t);

/**
 * Phong độ hiện tại = trung bình Match_Score (mỗi trận kẹp trần 10) của tối đa 3 trận gần nhất đã ra sân.
 * Mới có 1–2 trận thì lấy trung bình số trận hiện có; chưa đá trận nào thì mặc định B.
 * Chỉ phục vụ hiển thị / đánh giá form ngắn hạn: KHÔNG dùng cho thăng, giáng hạng Overall (tierFor giữ nguyên).
 */
export function currentForm(entries: Entry[]): Grade {
  const last = entries.slice(-3);
  return last.length ? gradeFromTotal(avg(last.map(e => capped(e.total)))) : 'B';
}

/** Thăng/giáng hạng theo tích lũy tối đa 3 trận gần nhất kể từ lần đổi hạng trước */
export function tierFor(start: number, entries: Entry[], manual?: number | null, manualAt?: number | null): number {
  let tier = Math.max(6, Math.min(9, start || 7));
  // Admin đặt mốc Overall: lấy mốc đó làm điểm xuất phát, chỉ tính các trận tạo sau thời điểm đặt
  if (manual && manual >= 6 && manual <= 9) { tier = manual; entries = entries.filter(e => e.createdAt > (manualAt || 0)); }
  let acc: Grade[] = [];
  for (const e of entries) {
    acc.push(e.grade); if (acc.length > 3) acc.shift();
    const good = acc.filter(x => x === 'S' || x === 'A').length, bad = acc.filter(x => x === 'D').length;
    if (good >= 2) { tier = Math.min(9, tier + 1); acc = []; }
    else if (bad >= 2) { tier = Math.max(6, tier - 1); acc = []; }
  }
  return tier;
}

export type Info = { tier: number; form: Grade | null; played: number; g: number; a: number; entries: Entry[] };
export function infoMap(players: Player[], matches: Match[]): Map<string, Info> {
  return new Map(players.map(p => {
    const entries = entriesFor(p, matches);
    return [p.id, { tier: tierFor(p.startTier ?? 7, entries, p.manualTier, p.manualAt), form: currentForm(entries), played: entries.length, g: entries.reduce((n, e) => n + e.g, 0), a: entries.reduce((n, e) => n + e.a, 0), entries }];
  }));
}

/** Hệ số ẩn để chia đội cân bằng (không hiển thị) */
export function strength(i?: Info): number {
  const f = i?.form;
  return (i?.tier ?? 7) * 10 + (f === 'S' ? 4 : f === 'A' ? 2 : f === 'C' ? -1 : f === 'D' ? -3 : 0);
}

/** Thứ tự ưu tiên khi chọn Team of the Week: hạng S→D trước, cùng hạng thì so tổng điểm ngầm (giá trị 0..1) */
export function perfOf(e: { grade: Grade; total: number }): number {
  return (GRADE_RANK[e.grade] / 4) * 0.8 + Math.max(0, Math.min(1, (e.total - 4) / 6)) * 0.2;
}

/** Cầu thủ MVP của trận (ngôi sao): điểm gốc cao nhất (không làm tròn, không chặn 10); bằng nhau thì nhiều G+A hơn, rồi theo thứ tự đội hình */
export function mvpOf(m: Match, players: { id: string; positions?: string[] }[]): string | null {
  let best: { id: string; total: number; ga: number } | null = null;
  for (const id of [...m.teamA.players, ...m.teamB.players]) {
    const p = players.find(x => x.id === id); const r = p && playerMatch(p, m);
    if (!r) continue;
    const cand = { id, total: r.total, ga: r.g + r.a };
    if (!best || cand.total > best.total + 1e-9 || (Math.abs(cand.total - best.total) <= 1e-9 && cand.ga > best.ga)) best = cand;
  }
  return best?.id ?? null;
}
