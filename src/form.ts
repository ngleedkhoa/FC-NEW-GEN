/** Phong độ cầu thủ: S A B C D. Tính tự động từ các trận gần đây, trừ điểm theo tuần không ra sân, admin có thể chỉnh tay. */
import type { Match } from './lib';

export type Grade = 'S' | 'A' | 'B' | 'C' | 'D';
export const GRADES: { g: Grade; min: number; mid: number }[] = [
  { g: 'S', min: 78, mid: 88 }, { g: 'A', min: 62, mid: 70 }, { g: 'B', min: 46, mid: 54 }, { g: 'C', min: 30, mid: 38 }, { g: 'D', min: 0, mid: 15 },
];
export type FormInfo = { score: number; auto: number; adj: number; grade: Grade; played8w: number; weeksSince: number | null };

const day = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Math.floor(Date.UTC(y, m - 1, d) / 864e5); };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export const gradeOf = (score: number): Grade => GRADES.find(x => score >= x.min)!.g;

function matchScore(m: Match, id: string) {
  const mine = m.teamA.players.includes(id) ? 'A' : 'B';
  const side = (g: Match['goals'][number]) => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);
  const a = m.goals.filter(g => side(g) === 'A').length, b = m.goals.filter(g => side(g) === 'B').length;
  const my = mine === 'A' ? a : b, their = mine === 'A' ? b : a;
  const goals = m.goals.filter(g => g.scorer === id && g.kind !== 'og').length;
  const assists = m.goals.filter(g => g.assist === id).length;
  return Math.min(100, 45 * (my > their ? 1 : my === their ? 0.5 : 0) + 18 * goals + 12 * assists + (their === 0 ? 10 : 0));
}

/**
 * - Lấy tối đa 6 trận gần nhất trong 8 tuần, trận mới có trọng số cao hơn.
 * - Ít trận thì điểm bị kéo xuống (cần khoảng 4 trận trong 8 tuần để tính đủ).
 * - Mỗi tuần chưa ra sân trừ 8 điểm (tối đa 40). Ra sân lại là hết bị trừ.
 * - adj: phần điểm admin chỉnh tay.
 */
export function formFor(id: string, matches: Match[], adj: number, todayStr: string): FormInfo {
  const t = day(todayStr);
  const mine = matches
    .filter(m => day(m.date) <= t && (m.teamA.players.includes(id) || m.teamB.players.includes(id)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  const weeksSince = mine.length ? Math.floor((t - day(mine[0].date)) / 7) : null;
  const win = mine.filter(m => t - day(m.date) < 56).slice(0, 6);
  let num = 0, den = 0;
  win.forEach((m, k) => { const w = Math.pow(0.85, k); num += matchScore(m, id) * w; den += w; });
  const perf = den ? num / den : 0;
  const base = perf * (0.55 + 0.45 * Math.min(1, win.length / 4));
  const penalty = weeksSince === null ? 40 : Math.min(40, weeksSince * 8);
  const auto = clamp(base - penalty, 0, 100);
  const score = clamp(auto + adj, 0, 100);
  return { score: Math.round(score), auto: Math.round(auto), adj, grade: gradeOf(score), played8w: win.length, weeksSince };
}

/** Điểm chỉnh tay để cầu thủ đang ở đúng hạng admin chọn (tự động tính lại khi cầu thủ ra sân hay nghỉ) */
export function adjForGrade(grade: Grade, auto: number) {
  return clamp(Math.round(GRADES.find(x => x.g === grade)!.mid - auto), -100, 100);
}
