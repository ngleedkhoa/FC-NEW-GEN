/**
 * Quy tắc chấm điểm NGẦM. File này chỉ dùng để tính toán, không hiển thị công thức hay điểm chi tiết ra giao diện.
 * Giao diện chỉ hiện kết quả cuối: Overall (6X–9X), phong độ S/A/B/C/D, G, A, PL.
 */
import type { Match, Player } from './lib';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export const GRADE_RANK: Record<Grade, number> = { S: 4, A: 3, B: 2, C: 1, D: 0 };

/** Điểm nền và thủ trận theo vị trí, dựa trên số bàn đội thủng lưới (GA) */
function baseFor(pos: string, ga: number): number {
  const lo = (v: number) => Math.max(4, v);
  switch (pos) {
    case 'GK': return ga === 0 ? 8 : ga === 1 ? 7 : ga === 2 ? 6 : lo(6 - (ga - 2) * 0.5);
    case 'CB': case 'LB': case 'RB': return ga === 0 ? 7.5 : ga === 1 ? 6.75 : ga === 2 ? 6.25 : ga === 3 ? 6 : lo(6 - ga * 0.35);
    case 'CDM': case 'CM': return ga === 0 ? 7.5 : ga === 1 ? 6.75 : ga === 2 ? 6.25 : ga === 3 ? 6 : lo(6 - ga * 0.2);
    case 'ST': case 'CF': return lo(6 - ga * 0.125);
    default: return lo(6 - ga * 0.15); // CAM, LW, RW, LM, RM
  }
}
/** Hệ số [mỗi bàn thắng, mỗi kiến tạo] theo vị trí */
const COEF: Record<string, [number, number]> = {
  ST: [2.5, 1.5], CF: [2.5, 1.5], CAM: [3, 2], LW: [3, 2], RW: [3, 2], LM: [3, 2], RM: [3, 2],
  CM: [3.5, 2.5], CDM: [3.5, 2.5], CB: [4.5, 3], RB: [4.5, 3], LB: [4.5, 3], GK: [6, 4],
};
const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

/** Tổng điểm một trận của một cầu thủ: nền + thủ + công + kết quả đội. Lấy trung bình ba vị trí ưu tiên. */
export function matchTotal(positions: string[] | undefined, ga: number, g: number, a: number, res: 'W' | 'D' | 'L'): number {
  const ps = (positions && positions.length ? positions : ['CM']).slice(0, 3);
  const base = avg(ps.map(p => baseFor(p, ga)));
  const gk = avg(ps.map(p => (COEF[p] || COEF.CM)[0])), ak = avg(ps.map(p => (COEF[p] || COEF.CM)[1]));
  return base + g * gk + a * ak + (res === 'W' ? 0.75 : res === 'D' ? 0.25 : 0);
}
export const gradeFromTotal = (t: number): Grade => (t >= 9 ? 'S' : t >= 8 ? 'A' : t >= 6.5 ? 'B' : t >= 5 ? 'C' : 'D');

const goalSide = (g: Match['goals'][number]) => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);

export type Entry = { matchId: string; date: string; createdAt: number; total: number; grade: Grade; g: number; a: number };

/** Các trận cầu thủ đã ra sân (theo thời gian), kèm hạng và tổng điểm ngầm */
export function entriesFor(p: Player, matches: Match[]): Entry[] {
  const out: Entry[] = [];
  for (const m of matches) {
    const side = m.teamA.players.includes(p.id) ? 'A' : m.teamB.players.includes(p.id) ? 'B' : null;
    if (!side) continue;
    const a = m.goals.filter(x => goalSide(x) === 'A').length, b = m.goals.filter(x => goalSide(x) === 'B').length;
    const my = side === 'A' ? a : b, their = side === 'A' ? b : a;
    const g = m.goals.filter(x => x.scorer === p.id && x.kind !== 'og').length;
    const ast = m.goals.filter(x => x.assist === p.id).length;
    const total = matchTotal(p.positions, their, g, ast, my > their ? 'W' : my === their ? 'D' : 'L');
    out.push({ matchId: m.id, date: m.date, createdAt: m.createdAt, total, grade: gradeFromTotal(total), g, a: ast });
  }
  return out.sort((x, y) => x.date.localeCompare(y.date) || x.createdAt - y.createdAt);
}

/** Phong độ hiện tại = phong độ trung bình của tối đa 3 trận gần nhất */
export function currentForm(entries: Entry[]): Grade | null {
  const last = entries.slice(-3);
  return last.length ? gradeFromTotal(avg(last.map(e => e.total))) : null;
}

/** Thăng/giáng hạng theo tích lũy tối đa 3 trận gần nhất kể từ lần đổi hạng trước */
export function tierFor(start: number, entries: Entry[]): number {
  let tier = Math.max(6, Math.min(9, start || 7));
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
    return [p.id, { tier: tierFor(p.startTier ?? 7, entries), form: currentForm(entries), played: entries.length, g: entries.reduce((n, e) => n + e.g, 0), a: entries.reduce((n, e) => n + e.a, 0), entries }];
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
