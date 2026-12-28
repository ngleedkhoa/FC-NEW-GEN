/**
 * Giải đấu: kiểu dữ liệu và logic tính toán (bảng xếp hạng, tiebreak, sơ đồ).
 * Dùng chung cho trang công khai và trang admin. Phía server chỉ lưu dữ liệu, còn lịch và bảng được tính ở đây.
 */
export type Format = 'league' | 'knockout' | 'group_ko';
export const FORMATS: { id: Format; label: string; hint: string }[] = [
  { id: 'league', label: 'Chung bảng', hint: 'Tất cả đội đấu vòng tròn một lượt, xếp hạng chung cả giải.' },
  { id: 'knockout', label: 'Loại trực tiếp', hint: 'Thua là bị loại. Nếu số đội không phải lũy thừa của 2, các đội hạt giống cao được miễn đấu vòng đầu.' },
  { id: 'group_ko', label: 'Bảng + loại trực tiếp', hint: 'Vòng bảng đấu vòng tròn, mỗi bảng 2 đội đi tiếp. Chọn 2, 4 hoặc 8 bảng.' },
];
export const GROUP_NAMES = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
export type TPlayer = { id: string; name: string; playerId: string | null };
export type TEvent = { side: 'home' | 'away'; type: 'goal' | 'pen' | 'og' | 'yellow' | 'red'; player: string | null; assist: string | null };
export type TTeam = { id: string; name: string; group: string | null; logo: number; players?: TPlayer[] };
export type Fixture = { id: string; stage: 'league' | 'group' | 'ko'; group: string | null; round: number; index: number; home: string | null; away: string | null; hs: number | null; as: number | null; pen: 'home' | 'away' | null; events?: TEvent[] };
export type Tournament = { id: string; name: string; format: Format; groups: number; teams: TTeam[]; fixtures: Fixture[]; ties: Record<string, string[]>; createdAt: number };
export type Row = { id: string; pl: number; w: number; d: number; l: number; gf: number; ga: number; gd: number; pts: number; pos: number; tieKey?: string };

const tid = (ref: string | null) => (ref && ref.startsWith('t:') ? ref.slice(2) : null);
export const teamName = (t: Tournament, id: string | null) => t.teams.find(x => x.id === id)?.name ?? '?';

/** Thống kê của các đội (chỉ tính các trận giữa những đội trong danh sách) */
function statsOf(members: string[], ms: Fixture[]) {
  const m = new Map<string, Row>();
  for (const id of members) m.set(id, { id, pl: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, gd: 0, pts: 0, pos: 0 });
  for (const f of ms) {
    const h = m.get(tid(f.home)!), a = m.get(tid(f.away)!);
    if (!h || !a || f.hs === null || f.as === null) continue;
    const hs = f.hs, as = f.as;
    h.pl++; a.pl++; h.gf += hs; h.ga += as; a.gf += as; a.ga += hs;
    if (hs > as) { h.w++; a.l++; h.pts += 3; }
    else if (hs < as) { a.w++; h.l++; a.pts += 3; }
    else { h.d++; a.d++; h.pts++; a.pts++; }
  }
  for (const r of m.values()) r.gd = r.gf - r.ga;
  return m;
}
/** Hiệu số → tổng bàn thắng (xếp cao hơn nếu lớn hơn) */
const cmp = (a: Row, b: Row) => b.pts - a.pts || b.gd - a.gd || b.gf - a.gf;
export const tieKeyOf = (ids: string[]) => [...ids].sort().join(',');

/**
 * Thứ tự: điểm → hiệu số → bàn thắng. Nếu vẫn bằng nhau thì xét kết quả đối đầu giữa các đội đó
 * (áp dụng lại cùng quy tắc trong nhóm này). Nếu vẫn hòa hoàn toàn thì dùng thứ tự đá luân lưu admin đã nhập.
 */
function orderIds(members: string[], ms: Fixture[], ties: Record<string, string[]>): { id: string; tieKey?: string }[] {
  if (members.length < 2) return members.map(id => ({ id }));
  const st = statsOf(members, ms);
  const sorted = [...members].sort((x, y) => cmp(st.get(x)!, st.get(y)!));
  const out: { id: string; tieKey?: string }[] = [];
  for (let i = 0; i < sorted.length;) {
    let j = i + 1;
    while (j < sorted.length && cmp(st.get(sorted[i])!, st.get(sorted[j])!) === 0) j++;
    const group = sorted.slice(i, j);
    if (group.length === 1) out.push({ id: group[0] });
    else if (group.length === members.length) {
      const key = tieKeyOf(group), order = ties[key];
      if (order && order.length === group.length && group.every(x => order.includes(x))) order.forEach(id => out.push({ id }));
      else group.forEach(id => out.push({ id, tieKey: key }));
    } else out.push(...orderIds(group, ms, ties));
    i = j;
  }
  return out;
}

/** Bảng xếp hạng của một bảng (group) hoặc của cả giải (null) */
export function standingsOf(t: Tournament, group: string | null): Row[] {
  const members = t.teams.filter(x => group === null || x.group === group).map(x => x.id);
  const set = new Set(members);
  const ms = t.fixtures.filter(f => f.stage !== 'ko' && set.has(tid(f.home)!) && set.has(tid(f.away)!) && f.hs !== null && f.as !== null);
  const st = statsOf(members, ms);
  return orderIds(members, ms, t.ties).map((o, i) => ({ ...st.get(o.id)!, pos: i + 1, tieKey: o.tieKey }));
}

/** Các nhóm đội còn hòa hoàn toàn, cần đá luân lưu để phân hạng */
export function pendingTies(t: Tournament): { key: string; members: string[]; group: string | null }[] {
  const scopes: (string | null)[] = t.format === 'group_ko' ? GROUP_NAMES.slice(0, t.groups) : [null];
  const out: { key: string; members: string[]; group: string | null }[] = [];
  for (const g of scopes) {
    const seen = new Set<string>();
    for (const r of standingsOf(t, g)) if (r.tieKey && !seen.has(r.tieKey)) {
      seen.add(r.tieKey);
      out.push({ key: r.tieKey, members: r.tieKey.split(','), group: g });
    }
  }
  return out;
}

/** Đội đứng ở một vị trí (ví dụ "nhất bảng A"); null nếu chưa xác định */
export function teamOf(t: Tournament, ref: string | null): string | null {
  if (!ref) return null;
  if (ref.startsWith('t:')) return ref.slice(2);
  if (ref.startsWith('g:')) {
    const [, g, r] = ref.split(':');
    const row = standingsOf(t, g)[Number(r) - 1];
    return row && !row.tieKey ? row.id : null;
  }
  if (ref.startsWith('w:')) return winnerOf(t, ref.slice(2));
  return null;
}

/** Đội thắng một trận: có miễn đấu thì đội còn lại thắng; hòa ở vòng loại thì dùng kết quả luân lưu */
export function winnerOf(t: Tournament, fid: string): string | null {
  const f = t.fixtures.find(x => x.id === fid);
  if (!f) return null;
  if (f.home === null) return teamOf(t, f.away);
  if (f.away === null) return teamOf(t, f.home);
  const h = teamOf(t, f.home), a = teamOf(t, f.away);
  if (!h || !a || f.hs === null || f.as === null) return null;
  if (f.hs !== f.as) return f.hs > f.as ? h : a;
  return f.pen === 'home' ? h : f.pen === 'away' ? a : null;
}

/** Tên vòng loại trực tiếp theo số trận của vòng đó */
export function koName(t: Tournament, round: number): string {
  const n = t.fixtures.filter(f => f.stage === 'ko' && f.round === round).length;
  return n === 1 ? 'Chung kết' : n === 2 ? 'Bán kết' : n === 4 ? 'Tứ kết' : `Vòng 1/${n * 2}`;
}

/** Nhãn của một vị trí khi đội chưa được xác định */
export function refLabel(t: Tournament, ref: string | null): string {
  if (!ref) return 'Miễn đấu';
  if (ref.startsWith('t:')) return teamName(t, ref.slice(2));
  if (ref.startsWith('g:')) {
    const [, g, r] = ref.split(':');
    return `${r === '1' ? 'Nhất' : r === '2' ? 'Nhì' : `Hạng ${r}`} bảng ${g}`;
  }
  const f = t.fixtures.find(x => x.id === ref.slice(2));
  return f ? `Thắng ${koName(t, f.round)} (trận ${f.index + 1})` : '?';
}

export const stageOrder = (f: Fixture) => (f.stage === 'ko' ? 1 : 0);
/** Tiêu đề nhóm trận khi hiển thị lịch */
export function fixtureHeading(t: Tournament, f: Fixture): string {
  if (f.stage === 'ko') return koName(t, f.round);
  if (f.stage === 'group') return `Bảng ${f.group} · Vòng ${f.round + 1}`;
  return `Vòng ${f.round + 1}`;
}

export type PlayerStat = { id: string; name: string; teamId: string; playerId: string | null; goals: number; assists: number; yellow: number; red: number };
/** Số liệu cầu thủ trong giải (phản lưới không tính là bàn thắng của cầu thủ) */
export function playerStats(t: Tournament): PlayerStat[] {
  const m = new Map<string, PlayerStat>();
  for (const team of t.teams) for (const p of team.players || []) m.set(p.id, { id: p.id, name: p.name, teamId: team.id, playerId: p.playerId, goals: 0, assists: 0, yellow: 0, red: 0 });
  for (const e of t.fixtures.flatMap(f => f.events || [])) {
    const x = m.get(e.player!);
    if (x) { if (e.type === 'goal' || e.type === 'pen') x.goals++; else if (e.type === 'yellow') x.yellow++; else if (e.type === 'red') x.red++; }
    const as = m.get(e.assist!);
    if (as && e.type === 'goal') as.assists++;
  }
  return [...m.values()];
}
/** Số liệu cả đội, gồm cả vòng loại trực tiếp (không tính luân lưu vào bàn thắng) */
export function teamStats(t: Tournament) {
  const m = new Map(t.teams.map(x => [x.id, { id: x.id, pl: 0, w: 0, d: 0, l: 0, gf: 0, ga: 0, yellow: 0, red: 0 }]));
  for (const f of t.fixtures) {
    const h = m.get(teamOf(t, f.home)!), a = m.get(teamOf(t, f.away)!);
    if (!h || !a) continue;
    for (const e of f.events || []) {
      const s = e.side === 'home' ? h : a;
      if (e.type === 'yellow') s.yellow++; else if (e.type === 'red') s.red++;
    }
    if (f.hs === null || f.as === null) continue;
    h.pl++; a.pl++; h.gf += f.hs; h.ga += f.as; a.gf += f.as; a.ga += f.hs;
    if (f.hs > f.as) { h.w++; a.l++; } else if (f.hs < f.as) { a.w++; h.l++; } else { h.d++; a.d++; }
  }
  return [...m.values()].sort((a, b) => (b.gf - b.ga) - (a.gf - a.ga) || b.gf - a.gf);
}
