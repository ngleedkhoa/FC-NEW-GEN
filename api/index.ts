/**
 * API duy nhất của FC NEW GEN (mọi đường dẫn /api/* được rewrite về file này).
 * Viết độc lập, không import file khác trong dự án để Vercel đóng gói an toàn.
 * Lưu trữ: Upstash Redis (Vercel) hoặc file data/store.json (chạy local).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const DEFAULT_PASS = 'fcnewgen123';
const DB_KEY = 'fcng:db';
const ON_VERCEL = !!process.env.VERCEL;
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || (ON_VERCEL ? '' : 'fcnewgenadmin');
const SECRET = process.env.SESSION_SECRET || ADMIN_PASSWORD || 'fcng-dev-secret';

type Player = { id: string; name: string; username: string; salt: string; hash: string; avatarVer: number; positions?: string[]; number?: number | null; formAdj?: number; startTier?: number; manualTier?: number | null; manualAt?: number | null };
const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CM', 'CDM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];
type Goal = { id: string; side: 'A' | 'B'; kind: 'normal' | 'pen' | 'og'; scorer: string | null; assist: string | null };
type Match = {
  id: string; type: 'noibo' | 'keo' | 'derby'; date: string; createdAt: number; size: 5 | 7;
  teamA: { name: string; players: string[]; guest?: boolean }; teamB: { name: string; players: string[]; guest?: boolean };
  goals: Goal[];
  scores?: Record<string, number>;
  positions?: Record<string, string[]>;
};
type Comment = { id: string; matchId: string; playerId: string; text: string; at: number };
/** Quả Bóng Vàng: bình chọn kín cầu thủ hay nhất tháng. votes[mã người bình chọn] = danh sách tối đa 7 cầu thủ theo thứ tự hạng 1 đến 7 */
type Ballot = { month: string; startAt?: number | null; endAt?: number | null; locked: boolean; votes: Record<string, string[]> };
/** Giải đấu: nhiều giải độc lập. Đội có logo lưu riêng (fcng:img:tt:<id>). Slot trận: t:<đội> | g:<bảng>:<hạng> | w:<trận> | null (miễn đấu) */
type TPlayer = { id: string; name: string; playerId: string | null };
type TEvent = { side: 'home' | 'away'; type: 'goal' | 'pen' | 'og' | 'yellow' | 'red'; player: string | null; assist: string | null };
type TTeam = { id: string; name: string; group: string | null; logo: number; players?: TPlayer[] };
type TFixture = { id: string; stage: 'league' | 'group' | 'ko'; group: string | null; round: number; index: number; home: string | null; away: string | null; hs: number | null; as: number | null; pen: 'home' | 'away' | null; events?: TEvent[] };
type Tournament = { id: string; name: string; format: 'league' | 'knockout' | 'group_ko'; groups: number; teams: TTeam[]; fixtures: TFixture[]; ties: Record<string, string[]>; createdAt: number };
type DB = { players: Player[]; matches: Match[]; comments: Comment[]; logoVer: number; ballots?: Record<string, Ballot>; tournaments?: Tournament[] };

/* ---------- Lưu trữ ---------- */
const redisUrl = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
const redisToken = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
const useRedis = !!(redisUrl && redisToken);
const FILE = path.resolve(process.cwd(), 'data', 'store.json');

async function redis(cmd: (string | number)[]) {
  const res = await fetch(redisUrl!.replace(/\/+$/, ''), {
    method: 'POST',
    headers: { Authorization: `Bearer ${redisToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify(cmd),
  });
  const j: any = await res.json().catch(() => ({}));
  if (!res.ok || j.error) throw new Error(j.error || `Redis ${res.status}`);
  return j.result;
}
async function kget(k: string): Promise<string | null> {
  if (useRedis) return (await redis(['GET', k])) ?? null;
  try { return JSON.parse(fs.readFileSync(FILE, 'utf8'))[k] ?? null; } catch { return null; }
}
async function kset(k: string, v: string) {
  if (useRedis) { await redis(['SET', k, v]); return; }
  let m: Record<string, string> = {};
  try { m = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  m[k] = v;
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(m));
}
async function loadDB(): Promise<DB> {
  const raw = await kget(DB_KEY);
  const db: DB = raw ? JSON.parse(raw) : { players: [], matches: [], comments: [], logoVer: 0 };
  // dọn dữ liệu của hệ thống GP / cửa hàng cũ (nếu có), lần lưu tới sẽ xóa hẳn
  delete (db as any).items;
  for (const p of db.players as any[]) for (const k of ['gpBonus', 'gpSpent', 'owned', 'equipped', 'dailyAt', 'gpLog']) delete p[k];
  return db;
}
const saveDB = (db: DB) => kset(DB_KEY, JSON.stringify(db));
async function kdel(k: string) {
  if (useRedis) { await redis(['DEL', k]); return; }
  let m: Record<string, string> = {};
  try { m = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch {}
  delete m[k];
  fs.mkdirSync(path.dirname(FILE), { recursive: true });
  fs.writeFileSync(FILE, JSON.stringify(m));
}

/* ---------- Bảo mật ---------- */
const hashPw = (pw: string, salt: string) => crypto.scryptSync(pw, salt, 32).toString('hex');
function newCred(pw: string) { const salt = crypto.randomBytes(12).toString('hex'); return { salt, hash: hashPw(pw, salt) }; }
const hmac = (s: string) => crypto.createHmac('sha256', SECRET).update(s).digest('base64url');
function sign(p: object) { const b = Buffer.from(JSON.stringify({ ...p, exp: Date.now() + 30 * 864e5 })).toString('base64url'); return `${b}.${hmac(b)}`; }
function verify(t: string | null): { r: 'admin' | 'player'; id?: string } | null {
  if (!t) return null;
  const [b, s] = t.split('.');
  if (!b || !s || hmac(b) !== s) return null;
  try { const p = JSON.parse(Buffer.from(b, 'base64url').toString()); return p.exp > Date.now() ? p : null; } catch { return null; }
}
const slug = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D').toLowerCase().replace(/[^a-z0-9]/g, '');
const uid = () => crypto.randomBytes(6).toString('hex');
const safeEq = (a: string, b: string) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

class HttpError extends Error { constructor(public status: number, msg: string) { super(msg); } }
const bad = (m: string, s = 400) => new HttpError(s, m);

/* ---------- Kiểm tra dữ liệu trận ---------- */
function cleanMatch(input: any, db: DB, id: string, createdAt: number): Match {
  const type = ['noibo', 'keo', 'derby'].includes(input?.type) ? (input.type as Match['type']) : null;
  if (!type) throw bad('Loại trận không hợp lệ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '')) throw bad('Ngày không hợp lệ');
  const ids = new Set(db.players.map(p => p.id));
  const lineup = (a: any) => [...new Set<string>(Array.isArray(a) ? a : [])].filter(x => ids.has(x));
  const nm = (s: any, d: string) => String(s || '').trim().slice(0, 40) || d;
  const A = lineup(input.teamA?.players);
  // Kèo: đối thủ không có cầu thủ mình. Nội bộ / Derby: đội B có cầu thủ mình.
  const B = type === 'keo' ? [] : lineup(input.teamB?.players).filter(x => !A.includes(x));
  if (!A.length) throw bad(type === 'noibo' ? 'Hãy chọn đội hình cho Đội A' : 'Hãy chọn đội hình cho đội mình');
  if (type === 'noibo' && !B.length) throw bad('Hãy chọn đội hình cho Đội B');
  // Cầu Ngoài: chỉ có ở derby và nội bộ, có thể ở cả hai đội; không có tài khoản, không được chấm điểm
  const gA = type !== 'keo' && !!input.teamA?.guest, gB = type !== 'keo' && !!input.teamB?.guest;
  const teamA = { name: nm(input.teamA?.name, type === 'noibo' ? 'Đội A' : 'FC NEW GEN'), players: A, ...(gA ? { guest: true } : {}) };
  const teamB = { name: nm(input.teamB?.name, type === 'keo' ? 'Đội khách' : type === 'derby' ? 'Đối thủ' : 'Đội B'), players: B, ...(gB ? { guest: true } : {}) };
  const goals: Goal[] = (Array.isArray(input.goals) ? input.goals : []).slice(0, 100).flatMap((g: any): Goal[] => {
    const side = g?.side === 'B' ? 'B' : 'A';
    const kind = g?.kind === 'pen' ? 'pen' : g?.kind === 'og' ? 'og' : 'normal';
    const roster = side === 'A' ? A : B;
    const generic = side === 'B' && type !== 'noibo'; // người của đội đối thủ, không có trong CLB
    const hasGuest = side === 'A' ? gA : gB;
    const inTeam = (x: any) => roster.includes(x) || (x === 'guest' && hasGuest);
    const scorer = inTeam(g?.scorer) ? g.scorer : null;
    if (!scorer && !generic) return [];
    const assist = kind === 'normal' && inTeam(g?.assist) && g.assist !== scorer ? g.assist : null;
    return [{ id: g.id || uid(), side, kind, scorer, assist }];
  });
  const scores: Record<string, number> = {};
  for (const [k, v] of Object.entries(input.scores && typeof input.scores === 'object' ? input.scores : {})) {
    const n = Number(v);
    if ((A.includes(k) || B.includes(k)) && v !== '' && v !== null && Number.isFinite(n)) scores[k] = Math.max(0, Math.min(10, Math.round(n * 100) / 100));
  }
  const VALID = ['GK', 'CB', 'RB', 'LB', 'CM', 'CDM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];
  const positions: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(input.positions && typeof input.positions === 'object' ? input.positions : {})) {
    if (!(A.includes(k) || B.includes(k)) || !Array.isArray(v)) continue;
    const list = [...new Set((v as unknown[]).map(String).filter(x => VALID.includes(x)))].slice(0, 3);
    if (list.length) positions[k] = list;
  }
  return { id, type, date: input.date, createdAt, size: input.size === 5 ? 5 : 7, teamA, teamB, goals, ...(Object.keys(scores).length ? { scores } : {}), ...(Object.keys(positions).length ? { positions } : {}) };
}

/* ---------- Giải đấu: sinh lịch ---------- */
const T_FORMATS = ['league', 'knockout', 'group_ko'];
const T_GROUPS = 'ABCDEFGH'.split('');
const tRef = (id: string) => `t:${id}`;
/** Vòng tròn một lượt (thuật toán xoay vòng). Trả về danh sách vòng, mỗi vòng là các cặp [sân nhà, khách] */
function roundRobin(ids: string[]): [string, string][][] {
  const arr: (string | null)[] = [...ids];
  if (arr.length % 2) arr.push(null);
  const n = arr.length, rounds: [string, string][][] = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      let a = arr[i], b = arr[n - 1 - i];
      if (a === null || b === null) continue;
      if (r % 2) [a, b] = [b, a];
      pairs.push([a, b]);
    }
    rounds.push(pairs);
    arr.splice(1, 0, arr.pop()!);
  }
  return rounds;
}
/** Thứ tự xếp hạt giống trong nhánh: 1 gặp N, 4 gặp 5, ... */
function seedOrder(n: number): number[] {
  let a = [1];
  while (a.length < n) { const m = a.length * 2; a = a.flatMap(x => [x, m + 1 - x]); }
  return a;
}
/** Nhánh loại trực tiếp từ cặp vòng đầu; các vòng sau nối theo người thắng */
function koFixtures(first: [string | null, string | null][]): TFixture[] {
  const out: TFixture[] = [];
  let refs: [string | null, string | null][] = first;
  for (let round = 0; ; round++) {
    const ids = refs.map(([h, a], index) => {
      const id = uid();
      out.push({ id, stage: 'ko', group: null, round, index, home: h, away: a, hs: null, as: null, pen: null });
      return id;
    });
    if (ids.length <= 1) return out;
    refs = Array.from({ length: ids.length / 2 }, (_, i) => [`w:${ids[2 * i]}`, `w:${ids[2 * i + 1]}`] as [string, string]);
  }
}
function makeSchedule(t: Tournament): TFixture[] {
  const teams = t.teams;
  if (teams.length < 2) throw bad('Cần ít nhất 2 đội để tạo lịch');
  const leg = (members: TTeam[], group: string | null): TFixture[] =>
    roundRobin(members.map(x => x.id)).flatMap((pairs, round) => pairs.map(([h, a], index): TFixture => ({
      id: uid(), stage: group ? 'group' : 'league', group, round, index, home: tRef(h), away: tRef(a), hs: null, as: null, pen: null,
    })));
  if (t.format === 'league') return leg(teams, null);
  if (t.format === 'knockout') {
    const n = teams.length, N = 2 ** Math.ceil(Math.log2(n)), order = seedOrder(N);
    const ref = (sd: number) => (sd <= n ? tRef(teams[sd - 1].id) : null);
    return koFixtures(Array.from({ length: N / 2 }, (_, i) => [ref(order[2 * i]), ref(order[2 * i + 1])] as [string | null, string | null]));
  }
  if (![2, 4, 8].includes(t.groups)) throw bad('Bảng + loại trực tiếp cần 2, 4 hoặc 8 bảng');
  const names = T_GROUPS.slice(0, t.groups);
  if (teams.some(x => !names.includes(x.group as string))) throw bad('Hãy chia tất cả đội vào bảng trước khi tạo lịch');
  const fixtures: TFixture[] = [];
  for (const g of names) {
    const members = teams.filter(x => x.group === g);
    if (members.length < 2) throw bad(`Bảng ${g} cần ít nhất 2 đội`);
    fixtures.push(...leg(members, g));
  }
  // Mỗi cặp bảng: nhất bảng này gặp nhì bảng kia (chéo nhau), như thể thức phổ biến
  const qual: [string | null, string | null][] = [];
  for (let i = 0; i < names.length; i += 2) {
    const A = names[i], B = names[i + 1];
    qual.push([`g:${A}:1`, `g:${B}:2`], [`g:${B}:1`, `g:${A}:2`]);
  }
  return [...fixtures, ...koFixtures(qual)];
}

/* ---------- Quả Bóng Vàng ---------- */
const BALLOT_POINTS = [15, 12, 10, 8, 6, 4, 2];
const BALLOT_PICKS = BALLOT_POINTS.length;
const MONTH_RE = /^\d{4}-(0[1-9]|1[0-2])$/;
/** Ứng viên: cầu thủ đã ra sân ít nhất một trận trong tháng */
function ballotCandidates(db: DB, month: string): string[] {
  const ids = new Set<string>();
  for (const m of db.matches) if (m.date.startsWith(month)) for (const id of [...m.teamA.players, ...m.teamB.players]) ids.add(id);
  return db.players.filter(p => ids.has(p.id)).map(p => p.id);
}
/** Trạng thái: kết quả chỉ hiện khi admin khóa, hết giờ, hoặc mọi người cần bình chọn đều đã bình chọn */
function ballotState(b: Ballot, db: DB) {
  const cands = ballotCandidates(db, b.month);
  const voters = db.players.filter(p => cands.some(c => c !== p.id));
  const voted = voters.filter(p => b.votes[p.id]).length;
  const now = Date.now();
  const ended = !!b.endAt && now > b.endAt;
  const allVoted = voters.length > 0 && voted === voters.length;
  const revealed = b.locked || ended || allVoted;
  const status = revealed ? 'closed' : !b.startAt || now >= b.startAt ? 'open' : 'upcoming';
  return { cands, voters, voted, revealed, status, reason: b.locked ? 'locked' : ended ? 'ended' : allVoted ? 'all' : null };
}
function ballotView(b: Ballot, db: DB, meId?: string) {
  const st = ballotState(b, db);
  let results: { id: string; points: number; firsts: number; votes: number }[] | null = null;
  if (st.revealed) {
    const acc = new Map<string, { points: number; firsts: number; votes: number }>();
    for (const picks of Object.values(b.votes)) picks.forEach((id, i) => { const r = acc.get(id) || { points: 0, firsts: 0, votes: 0 }; r.points += BALLOT_POINTS[i] || 0; if (i === 0) r.firsts++; r.votes++; acc.set(id, r); });
    const nameOf = (id: string) => db.players.find(p => p.id === id)?.name || '';
    results = st.cands.map(id => ({ id, ...(acc.get(id) || { points: 0, firsts: 0, votes: 0 }) }))
      .sort((x, y) => y.points - x.points || y.firsts - x.firsts || y.votes - x.votes || nameOf(x.id).localeCompare(nameOf(y.id), 'vi'));
  }
  return {
    month: b.month, startAt: b.startAt ?? null, endAt: b.endAt ?? null, locked: b.locked, status: st.status, reason: st.reason,
    candidates: st.cands, voted: st.voted, total: st.voters.length,
    myVote: meId ? b.votes[meId] || null : null, canVote: !!meId && st.voters.some(p => p.id === meId), results,
  };
}

/* ---------- Xử lý yêu cầu ---------- */
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const pub = (p: Player) => ({ id: p.id, name: p.name, avatarVer: p.avatarVer, positions: p.positions || [], number: p.number ?? null, formAdj: p.formAdj || 0, startTier: p.startTier ?? 7, manualTier: p.manualTier ?? null, manualAt: p.manualAt ?? null });
const DEFAULT_ICON = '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';

async function route(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const method = req.method;
  const auth = verify((req.headers.get('authorization') || '').replace(/^Bearer /, '') || null);
  const body: any = method === 'GET' || method === 'DELETE' ? {} : await req.json().catch(() => ({}));
  const [a, b, c, d] = parts;

  if (a === 'health') return json({ ok: true, redis: useRedis, adminPasswordSet: !!ADMIN_PASSWORD });

  // Ảnh (avatar / logo)
  if (a === 'img' && method === 'GET') {
    const raw = await kget(`fcng:img:${b}${c ? ':' + c : ''}`);
    const m = raw && /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(raw);
    if (!m) return new Response(null, { status: 404 });
    return new Response(Buffer.from(m[2], 'base64'), { headers: { 'Content-Type': m[1], 'Cache-Control': 'public, max-age=31536000, immutable' } });
  }

  // Icon web / app: lấy từ logo CLB (bản có nền vuông), chưa có thì dùng icon mặc định
  if (a === 'icon' && method === 'GET') {
    const raw = await kget('fcng:img:icon');
    const m = raw && /^data:(image\/[\w+.-]+);base64,(.+)$/.exec(raw);
    const bytes = m ? Buffer.from(m[2], 'base64') : Buffer.from(DEFAULT_ICON, 'base64');
    return new Response(bytes, { headers: { 'Content-Type': m ? m[1] : 'image/png', 'Cache-Control': url.searchParams.has('v') ? 'public, max-age=31536000, immutable' : 'public, max-age=60' } });
  }

  if (a === 'login' && method === 'POST') {
    const db = await loadDB();
    const u = db.players.find(p => p.username === String(body.username || '').trim().toLowerCase());
    if (!u || !safeEq(hashPw(String(body.password || ''), u.salt), u.hash)) throw bad('Sai tên đăng nhập hoặc mật khẩu', 401);
    return json({ token: sign({ r: 'player', id: u.id }), me: { ...pub(u), username: u.username } });
  }
  if (a === 'admin' && b === 'login' && method === 'POST') {
    if (!ADMIN_PASSWORD) throw bad('Chưa đặt biến ADMIN_PASSWORD trên Vercel', 500);
    if (!safeEq(String(body.password || ''), ADMIN_PASSWORD)) throw bad('Mật khẩu admin không đúng', 401);
    return json({ token: sign({ r: 'admin' }) });
  }

  const db = await loadDB();

  if (a === 'manifest' && method === 'GET') {
    const v = db.logoVer || 0;
    const adm = new URL(req.url).searchParams.get('app') === 'admin'; // bản cài từ trang admin mở thẳng trang admin
    const icon = (sizes: string, purpose: string) => ({ src: `/api/icon?v=${v}`, sizes, type: 'image/png', purpose });
    return new Response(JSON.stringify({
      id: adm ? '/admin' : '/', name: adm ? 'FC New Gen Admin' : 'FC New Gen', short_name: adm ? 'FC Admin' : 'FC New Gen', description: 'Kết quả và thống kê FC New Gen',
      start_url: adm ? '/admin' : '/', scope: '/', display: 'standalone', background_color: '#05050d', theme_color: '#05050d', lang: 'vi',
      icons: [icon('512x512', 'any'), icon('512x512', 'maskable'), icon('192x192', 'any')],
    }), { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'public, max-age=300' } });
  }

  if (a === 'data' && method === 'GET') {
    const isAdmin = auth?.r === 'admin' || verify(req.headers.get('x-admin'))?.r === 'admin';
    const me = auth?.r === 'player' ? db.players.find(p => p.id === auth.id) : null;
    return json({
      players: db.players.map(p => (isAdmin ? { ...pub(p), username: p.username } : pub(p))),
      matches: db.matches, comments: db.comments, logoVer: db.logoVer, isAdmin,
      tournaments: [...(db.tournaments || [])].sort((x, y) => y.createdAt - x.createdAt),
      ballots: Object.values(db.ballots || {}).sort((x, y) => y.month.localeCompare(x.month)).map(b => ballotView(b, db, me?.id)),
      me: me ? { ...pub(me), username: me.username } : null,
    });
  }

  // ----- Bình chọn Quả Bóng Vàng -----
  if (a === 'ballot' && b === 'vote' && method === 'POST') {
    const me = auth?.r === 'player' ? db.players.find(p => p.id === auth.id) : null;
    if (!me) throw bad('Bạn cần đăng nhập để bình chọn', 401);
    const bl = db.ballots?.[String(body.month)];
    if (!bl) throw bad('Không tìm thấy đợt bình chọn', 404);
    const st = ballotState(bl, db);
    if (st.status === 'upcoming') throw bad('Đợt bình chọn này chưa mở');
    if (st.status === 'closed') throw bad('Đợt bình chọn này đã đóng');
    const options = st.cands.filter(c => c !== me.id);
    const picks: string[] = Array.isArray(body.picks) ? body.picks.map(String) : [];
    if (!options.length) throw bad('Không có ứng viên để bạn bình chọn');
    if (new Set(picks).size !== picks.length || picks.some(x => !options.includes(x))) throw bad('Lựa chọn không hợp lệ (không chọn trùng, không tự bình chọn cho mình)');
    if (picks.length !== Math.min(BALLOT_PICKS, options.length)) throw bad(`Hãy chọn đủ ${Math.min(BALLOT_PICKS, options.length)} cầu thủ theo thứ tự hạng 1 đến ${Math.min(BALLOT_PICKS, options.length)}`);
    bl.votes[me.id] = picks;
    await saveDB(db);
    return json({ ok: true });
  }

  // ----- Cầu thủ đã đăng nhập -----
  if (a === 'me') {
    const me = auth?.r === 'player' ? db.players.find(p => p.id === auth.id) : null;
    if (!me) throw bad('Bạn cần đăng nhập', 401);
    if (b === 'update' && method === 'POST') {
      if (!safeEq(hashPw(String(body.currentPassword || ''), me.salt), me.hash)) throw bad('Mật khẩu hiện tại không đúng', 401);
      if (body.username !== undefined) {
        const un = String(body.username).trim().toLowerCase();
        if (!/^[a-z0-9_.-]{3,30}$/.test(un)) throw bad('Tên đăng nhập 3–30 ký tự: chữ thường không dấu, số, _ . -');
        if (db.players.some(p => p.id !== me.id && p.username === un)) throw bad('Tên đăng nhập đã có người dùng');
        me.username = un;
      }
      if (body.newPassword) {
        if (String(body.newPassword).length < 4) throw bad('Mật khẩu mới tối thiểu 4 ký tự');
        Object.assign(me, newCred(String(body.newPassword)));
      }
      await saveDB(db);
      return json({ me: { ...pub(me), username: me.username } });
    }
    if (b === 'positions' && method === 'POST') {
      const list = [...new Set<string>(Array.isArray(body.positions) ? body.positions : [])].filter(x => POSITIONS.includes(x));
      if (list.length > 3) throw bad('Chọn tối đa 3 vị trí');
      me.positions = list;
      await saveDB(db);
      return json({ me: { ...pub(me), username: me.username } });
    }
    if (b === 'number' && method === 'POST') {
      const raw = body.number;
      if (raw === null || raw === '' || raw === undefined) me.number = null;
      else {
        const n = Number(raw);
        if (!Number.isInteger(n) || n < 0 || n > 99) throw bad('Số áo phải từ 0 đến 99');
        me.number = n;
      }
      await saveDB(db);
      return json({ me: { ...pub(me), username: me.username } });
    }
    if (b === 'avatar' && method === 'POST') {
      const s = String(body.dataUrl || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(s) || s.length > 400_000) throw bad('Ảnh không hợp lệ hoặc quá lớn');
      await kset(`fcng:img:avatar:${me.id}`, s);
      me.avatarVer = Date.now();
      await saveDB(db);
      return json({ me: { ...pub(me), username: me.username } });
    }
  }

  // ----- Bình luận -----
  if (a === 'comments') {
    if (method === 'POST') {
      if (auth?.r !== 'player') throw bad('Đăng nhập để bình luận', 401);
      const text = String(body.text || '').trim().slice(0, 500);
      if (!text || !db.matches.some(m => m.id === body.matchId)) throw bad('Bình luận không hợp lệ');
      db.comments.push({ id: uid(), matchId: body.matchId, playerId: auth.id!, text, at: Date.now() });
      await saveDB(db);
      return json({ ok: true });
    }
    if (method === 'DELETE') {
      const cm = db.comments.find(x => x.id === b);
      if (!cm) throw bad('Không tìm thấy', 404);
      if (!(auth?.r === 'player' && cm.playerId === auth.id)) throw bad('Chỉ người viết mới xóa được bình luận của mình', 403);
      db.comments = db.comments.filter(x => x.id !== b);
      await saveDB(db);
      return json({ ok: true });
    }
  }

  // ----- Admin -----
  if (a === 'admin') {
    if (auth?.r !== 'admin') throw bad('Cần đăng nhập admin', 401);
    if (b === 'players' && method === 'POST' && !c) {
      const name = String(body.name || '').trim().replace(/\s+/g, ' ').slice(0, 40);
      const base = slug(name);
      if (!base) throw bad('Nhập họ tên cầu thủ');
      let un = base, n = 2;
      while (db.players.some(p => p.username === un)) un = base + n++;
      db.players.push({ id: uid(), name, username: un, avatarVer: 0, ...newCred(DEFAULT_PASS) });
      await saveDB(db);
      return json({ ok: true, username: un, password: DEFAULT_PASS });
    }
    if (b === 'players' && c && method === 'POST' && d === 'reset') {
      const p = db.players.find(x => x.id === c);
      if (!p) throw bad('Không tìm thấy', 404);
      Object.assign(p, newCred(DEFAULT_PASS));
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'players' && c && method === 'PUT') {
      const p = db.players.find(x => x.id === c);
      if (!p) throw bad('Không tìm thấy', 404);
      const name = String(body.name ?? '').trim().slice(0, 40);
      const hasAdj = body.formAdj !== undefined, hasTier = body.startTier !== undefined, hasManual = body.manualTier !== undefined;
      if (!name && !hasAdj && !hasTier && !hasManual) throw bad('Dữ liệu không hợp lệ');
      if (hasTier) {
        const t = Number(body.startTier);
        if (!Number.isInteger(t) || t < 6 || t > 9) throw bad('Overall phải từ 6X đến 9X');
        p.startTier = t;
      }
      if (hasManual) {
        if (body.manualTier === null || body.manualTier === '') { p.manualTier = null; p.manualAt = null; }
        else {
          const t = Number(body.manualTier);
          if (!Number.isInteger(t) || t < 6 || t > 9) throw bad('Overall phải từ 6X đến 9X');
          p.manualTier = t; p.manualAt = Date.now();
        }
      }
      if (name) p.name = name;
      if (hasAdj) {
        const n = Number(body.formAdj);
        if (!Number.isFinite(n)) throw bad('Phong độ không hợp lệ');
        p.formAdj = Math.max(-100, Math.min(100, Math.round(n)));
      }
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'players' && c && method === 'DELETE') {
      if (db.matches.some(m => m.teamA.players.includes(c) || m.teamB.players.includes(c))) throw bad('Cầu thủ này đã có trong trận đấu nên không thể xoá');
      db.players = db.players.filter(p => p.id !== c);
      db.comments = db.comments.filter(x => x.playerId !== c);
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'matches' && method === 'POST') {
      db.matches.push(cleanMatch(body, db, uid(), Date.now()));
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'matches' && c && method === 'PUT') {
      const i = db.matches.findIndex(m => m.id === c);
      if (i < 0) throw bad('Không tìm thấy trận', 404);
      db.matches[i] = cleanMatch(body, db, c, db.matches[i].createdAt);
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'matches' && c && method === 'DELETE') {
      db.matches = db.matches.filter(m => m.id !== c);
      db.comments = db.comments.filter(x => x.matchId !== c);
      await saveDB(db);
      return json({ ok: true });
    }
    // ----- Quả Bóng Vàng (admin chỉ đặt khung thời gian và khóa, không xem được phiếu trước khi công bố) -----
    if (b === 'ballot' && method === 'POST' && !c) {
      const month = String(body.month || '');
      if (!MONTH_RE.test(month)) throw bad('Tháng không hợp lệ');
      const num = (v: any) => (v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : NaN);
      const startAt = num(body.startAt), endAt = num(body.endAt);
      if (Number.isNaN(startAt) || Number.isNaN(endAt)) throw bad('Thời gian không hợp lệ');
      if (startAt !== null && endAt !== null && endAt <= startAt) throw bad('Giờ kết thúc phải sau giờ bắt đầu');
      db.ballots = db.ballots || {};
      if (!db.ballots[month] && ballotCandidates(db, month).length < 2) throw bad('Tháng này chưa có đủ 2 cầu thủ ra sân để bình chọn');
      const cur = db.ballots[month] || { month, locked: false, votes: {} };
      db.ballots[month] = { ...cur, startAt, endAt };
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'ballot' && c && d === 'lock' && method === 'POST') {
      const bl = db.ballots?.[c];
      if (!bl) throw bad('Không tìm thấy đợt bình chọn', 404);
      bl.locked = !!body.locked;
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'ballot' && c && !d && method === 'DELETE') {
      if (!db.ballots?.[c]) throw bad('Không tìm thấy đợt bình chọn', 404);
      delete db.ballots[c];
      await saveDB(db);
      return json({ ok: true });
    }
    // ----- Giải đấu -----
    if (b === 'tournament') {
      db.tournaments = db.tournaments || [];
      const tl = db.tournaments;
      const tid = parts[2], sub = parts[3], sid = parts[4], act = parts[5];
      const find = (id: string) => { const t = tl.find(x => x.id === id); if (!t) throw bad('Không tìm thấy giải đấu', 404); return t; };
      const member = (t: Tournament, id: string) => { const x = t.teams.find(y => y.id === id); if (!x) throw bad('Không tìm thấy đội', 404); return x; };
      const tn = (v: any) => String(v ?? '').trim().slice(0, 60);
      const clearSchedule = (t: Tournament) => { t.fixtures = []; t.ties = {}; };
      const groupsOf = (format: string, groups: any) => {
        if (!T_FORMATS.includes(format)) throw bad('Thể thức không hợp lệ');
        const g = format === 'group_ko' ? Number(groups) : 0;
        if (format === 'group_ko' && ![2, 4, 8].includes(g)) throw bad('Bảng + loại trực tiếp cần 2, 4 hoặc 8 bảng');
        return g;
      };
      if (!tid && method === 'POST') {
        const name = tn(body.name);
        if (!name) throw bad('Nhập tên giải');
        const format = String(body.format);
        const t: Tournament = { id: uid(), name, format: format as Tournament['format'], groups: groupsOf(format, body.groups), teams: [], fixtures: [], ties: {}, createdAt: Date.now() };
        tl.push(t);
        await saveDB(db);
        return json({ ok: true, id: t.id });
      }
      if (tid && !sub && method === 'PUT') {
        const t = find(tid);
        if (body.name !== undefined) { const n = tn(body.name); if (!n) throw bad('Nhập tên giải'); t.name = n; }
        if (body.format !== undefined || body.groups !== undefined) {
          const format = String(body.format ?? t.format);
          const groups = groupsOf(format, body.groups ?? t.groups);
          if (format !== t.format || groups !== t.groups) {
            t.format = format as Tournament['format']; t.groups = groups;
            t.teams.forEach(x => { x.group = null; });
            clearSchedule(t);
          }
        }
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && !sub && method === 'DELETE') {
        const t = find(tid);
        for (const x of t.teams) await kdel(`fcng:img:tt:${x.id}`);
        db.tournaments = tl.filter(x => x.id !== tid);
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'team' && !sid && method === 'POST') {
        const t = find(tid);
        const name = tn(body.name);
        if (!name) throw bad('Nhập tên đội');
        if (t.teams.length >= 32) throw bad('Tối đa 32 đội mỗi giải');
        t.teams.push({ id: uid(), name, group: null, logo: 0 });
        clearSchedule(t);
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'team' && sid && !act && method === 'PUT') {
        const t = find(tid), x = member(t, sid);
        if (body.name !== undefined) { const n = tn(body.name); if (!n) throw bad('Nhập tên đội'); x.name = n; }
        if (body.group !== undefined) {
          const g = body.group === null || body.group === '' ? null : String(body.group);
          if (g !== null && (t.format !== 'group_ko' || !T_GROUPS.slice(0, t.groups).includes(g))) throw bad('Bảng không hợp lệ');
          if (g !== x.group) { x.group = g; clearSchedule(t); }
        }
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'team' && sid && !act && method === 'DELETE') {
        const t = find(tid);
        member(t, sid);
        t.teams = t.teams.filter(y => y.id !== sid);
        await kdel(`fcng:img:tt:${sid}`);
        clearSchedule(t);
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'team' && sid && act === 'logo' && method === 'POST') {
        const t = find(tid), x = member(t, sid);
        const s = String(body.dataUrl || '');
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(s) || s.length > 1_200_000) throw bad('Logo không hợp lệ hoặc quá lớn');
        await kset(`fcng:img:tt:${sid}`, s);
        x.logo = Date.now();
        await saveDB(db);
        return json({ ok: true });
      }
      // cầu thủ của đội: chọn từ CLB (playerId) hoặc nhập tên
      if (tid && sub === 'team' && sid && act === 'player' && !parts[6] && method === 'POST') {
        const t = find(tid), x = member(t, sid);
        const club = body.playerId ? db.players.find(p => p.id === body.playerId) : undefined;
        if (body.playerId && !club) throw bad('Không tìm thấy cầu thủ', 404);
        const name = club ? club.name : tn(body.name);
        if (!name) throw bad('Nhập tên cầu thủ');
        if (club && t.teams.some(y => y.players?.some(p => p.playerId === club.id))) throw bad('Cầu thủ này đã ở một đội trong giải');
        x.players = x.players || [];
        if (x.players.length >= 40) throw bad('Tối đa 40 cầu thủ mỗi đội');
        x.players.push({ id: uid(), name, playerId: club ? club.id : null });
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'team' && sid && act === 'player' && parts[6] && method === 'DELETE') {
        const t = find(tid), x = member(t, sid), pid = parts[6];
        if (t.fixtures.some(f => f.events?.some(e => e.player === pid || e.assist === pid))) throw bad('Cầu thủ đã có số liệu trong trận. Hãy xóa các sự kiện đó trước.');
        x.players = (x.players || []).filter(p => p.id !== pid);
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'schedule' && method === 'POST') {
        const t = find(tid);
        t.fixtures = makeSchedule(t);
        t.ties = {};
        await saveDB(db);
        return json({ ok: true, count: t.fixtures.length });
      }
      if (tid && sub === 'fixture' && sid && method === 'PUT') {
        const t = find(tid);
        const f = t.fixtures.find(y => y.id === sid);
        if (!f) throw bad('Không tìm thấy trận', 404);
        if (!f.home || !f.away) throw bad('Trận này chưa có đủ hai đội');
        const num = (v: any) => {
          if (v === null || v === undefined || v === '') return null;
          const n = Number(v);
          if (!Number.isInteger(n) || n < 0 || n > 99) throw bad('Tỉ số phải là số nguyên từ 0 đến 99');
          return n;
        };
        f.hs = num(body.hs); f.as = num(body.as);
        f.pen = f.stage === 'ko' && f.hs !== null && f.hs === f.as && (body.pen === 'home' || body.pen === 'away') ? body.pen : null;
        if (Array.isArray(body.events)) {
          const known = new Set(t.teams.flatMap(x => (x.players || []).map(p => p.id)));
          const who = (v: any) => (typeof v === 'string' && known.has(v) ? v : null);
          f.events = body.events.slice(0, 80).map((e: any): TEvent => {
            if (!['home', 'away'].includes(e?.side) || !['goal', 'pen', 'og', 'yellow', 'red'].includes(e?.type)) throw bad('Sự kiện không hợp lệ');
            const player = who(e.player);
            if (!player && (e.type === 'yellow' || e.type === 'red')) throw bad('Chọn cầu thủ bị thẻ');
            return { side: e.side, type: e.type, player, assist: e.type === 'goal' && e.assist !== player ? who(e.assist) : null };
          });
        }
        await saveDB(db);
        return json({ ok: true });
      }
      if (tid && sub === 'ties' && method === 'PUT') {
        const t = find(tid);
        const key = String(body.key || '');
        const order: string[] = Array.isArray(body.order) ? body.order.map(String) : [];
        const members = key.split(',');
        if (!key || members.some(m => !t.teams.some(x => x.id === m))) throw bad('Nhóm hòa không hợp lệ');
        if (!order.length) delete t.ties[key];
        else {
          if (order.length !== members.length || members.some(m => !order.includes(m))) throw bad('Thứ tự chưa đủ các đội trong nhóm hòa');
          t.ties[key] = order;
        }
        await saveDB(db);
        return json({ ok: true });
      }
    }
    if (b === 'logo' && method === 'POST') {
      const s = String(body.dataUrl || '');
      const ic = String(body.iconUrl || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(s) || s.length > 1_200_000) throw bad('Logo không hợp lệ hoặc quá lớn');
      if (ic && (!/^data:image\/(jpeg|png|webp);base64,/.test(ic) || ic.length > 1_200_000)) throw bad('Icon không hợp lệ hoặc quá lớn');
      await kset('fcng:img:logo', s);
      if (ic) await kset('fcng:img:icon', ic);
      db.logoVer = Date.now();
      await saveDB(db);
      return json({ ok: true });
    }
  }
  throw bad('Không tìm thấy', 404);
}

export default {
  async fetch(req: Request): Promise<Response> {
    try { return await route(req); }
    catch (e: any) {
      if (e instanceof HttpError) return json({ error: e.message }, e.status);
      console.error(e);
      return json({ error: 'Lỗi máy chủ (kiểm tra kết nối Redis tại /api/health)' }, 500);
    }
  },
};
