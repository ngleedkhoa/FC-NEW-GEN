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

type Player = { id: string; name: string; username: string; salt: string; hash: string; avatarVer: number; positions?: string[]; number?: number | null; formAdj?: number; startTier?: number; manualTier?: number | null; manualAt?: number | null;
  gpBonus?: number; gpSpent?: number; owned?: string[]; equipped?: string | null; dailyAt?: string; gpLog?: { at: number; amount: number; note: string }[] };
/** Vật phẩm cửa hàng: skin thẻ cầu thủ (màu CLB + hình mờ) */
type Item = { id: string; name: string; club?: string; price: number; c1: string; c2: string; pattern: 'vstripes' | 'hband' | 'diag' | 'plain'; num?: number | null; imgVer?: number };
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
type DB = { players: Player[]; matches: Match[]; comments: Comment[]; logoVer: number; items?: Item[] };

const DEFAULT_ITEMS: Item[] = [
  { id: 'card-messi', name: 'Messi', club: 'Barcelona', c1: '#004D98', c2: '#A50044', pattern: 'vstripes', num: 10, price: 1500 },
  { id: 'card-ronaldo', name: 'Ronaldo', club: 'Real Madrid', c1: '#C9A227', c2: '#0A1A4A', pattern: 'plain', num: 7, price: 1500 },
  { id: 'card-neymar', name: 'Neymar', club: 'PSG', c1: '#004170', c2: '#DA291C', pattern: 'hband', num: 10, price: 1200 },
  { id: 'card-yamal', name: 'Yamal', club: 'Barcelona', c1: '#A50044', c2: '#004D98', pattern: 'diag', num: 19, price: 1000 },
  { id: 'card-vandijk', name: 'Van Dijk', club: 'Liverpool', c1: '#C8102E', c2: '#5B0A18', pattern: 'plain', num: 4, price: 800 },
  { id: 'card-haaland', name: 'Haaland', club: 'Man City', c1: '#6CABDD', c2: '#1C2C5B', pattern: 'plain', num: 9, price: 1200 },
  { id: 'card-raphinha', name: 'Raphinha', club: 'Barcelona', c1: '#004D98', c2: '#7A0F34', pattern: 'hband', num: 11, price: 800 },
  { id: 'card-bruno', name: 'Bruno Fernandes', club: 'Man United', c1: '#DA291C', c2: '#2B0A0A', pattern: 'diag', num: 8, price: 800 },
  { id: 'card-debruyne', name: 'De Bruyne', club: 'Man City', c1: '#6CABDD', c2: '#0F1B3D', pattern: 'diag', num: 17, price: 1000 },
  { id: 'card-lewandowski', name: 'Lewandowski', club: 'Bayern Munich', c1: '#DC052D', c2: '#0A3A78', pattern: 'hband', num: 9, price: 1000 },
  { id: 'card-benzema', name: 'Benzema', club: 'Real Madrid', c1: '#D4B14A', c2: '#101B45', pattern: 'diag', num: 9, price: 1000 },
  { id: 'card-salah', name: 'Salah', club: 'Liverpool', c1: '#C8102E', c2: '#3E0612', pattern: 'diag', num: 11, price: 1000 },
  { id: 'card-hazard', name: 'Hazard', club: 'Chelsea', c1: '#034694', c2: '#0A1F4D', pattern: 'plain', num: 10, price: 800 },
];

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
  if (!db.items) db.items = DEFAULT_ITEMS.map(x => ({ ...x }));
  return db;
}
const saveDB = (db: DB) => kset(DB_KEY, JSON.stringify(db));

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

/* ---------- GenPoint (GP): kiếm từ trận đã đá, tiêu ở cửa hàng ---------- */
// Công thức Match_Score dưới đây là bản sao của src/rules.ts (api phải tự đóng gói). Sửa một nơi thì sửa cả hai.
const BASE: Record<string, [number, number]> = { GK: [6.9, 0.35], CB: [6.45, 0.25], RB: [6.45, 0.25], LB: [6.45, 0.25], CDM: [6.1, 0.2], CM: [6.1, 0.2], CAM: [5.9, 0.15], LM: [5.9, 0.15], RM: [5.9, 0.15], LW: [5.9, 0.15], RW: [5.9, 0.15], ST: [5.75, 0.1], CF: [5.75, 0.1] };
const DEF_COEF: Record<string, number> = { GK: 1.1, CB: 0.75, RB: 0.75, LB: 0.75, CDM: 0.7, CM: 0.7, CAM: 0.65, LM: 0.65, RM: 0.65, LW: 0.65, RW: 0.65, ST: 0.6, CF: 0.6 };
const COEF: Record<string, [number, number]> = { ST: [1.2, 0.75], CF: [1.2, 0.75], CAM: [1.3, 0.8], LW: [1.3, 0.8], RW: [1.3, 0.8], LM: [1.3, 0.8], RM: [1.3, 0.8], CM: [1.4, 0.85], CDM: [1.4, 0.85], CB: [1.5, 1.05], RB: [1.5, 1.05], LB: [1.5, 1.05], GK: [2.2, 1.35] };
const stepsFor = (ga: number) => (ga <= 3 ? 4 - ga : ga === 4 ? 0.25 : 0);
function baseFor(pos: string, ga: number): number {
  const [b0, step] = BASE[pos] || BASE.CM;
  const base = ga <= 2 ? b0 - step * ga : Math.max(4, b0 - step * 2 - (ga - 2) * 0.45);
  return base + (pos === 'GK' && ga <= 4 ? 1 : 0) + stepsFor(ga) * (DEF_COEF[pos] ?? DEF_COEF.CM);
}
const avgN = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
function matchTotal(positions: string[] | undefined, ga: number, g: number, a: number, res: 'W' | 'D' | 'L'): number {
  const ps = (positions && positions.length ? positions : ['CM']).slice(0, 3);
  const base = avgN(ps.map(p => baseFor(p, ga)));
  const gk = avgN(ps.map(p => (COEF[p] || COEF.CM)[0])), ak = avgN(ps.map(p => (COEF[p] || COEF.CM)[1]));
  return base + g * gk + a * ak + (res === 'W' ? 0.75 : res === 'D' ? 0.25 : 0) + 0.75;
}
const gradeOf = (t: number) => (t >= 9 ? 'S' : t >= 8 ? 'A' : t >= 6.5 ? 'B' : t >= 5.5 ? 'C' : 'D');
const goalSideOf = (g: Goal) => (g.kind === 'og' ? (g.side === 'A' ? 'B' : 'A') : g.side);
const GRADE_GP: Record<string, number> = { S: 200, A: 150, B: 100, C: 50, D: 0 };

/** GP kiếm từ các trận: thắng +100, hòa +50; phong độ trận S/A/B/C/D lần lượt +200/150/100/50/0 */
function earnedGP(p: Player, matches: Match[]): number {
  let gp = 0;
  for (const m of matches) {
    const side = m.teamA.players.includes(p.id) ? 'A' : m.teamB.players.includes(p.id) ? 'B' : null;
    if (!side) continue;
    const a = m.goals.filter(x => goalSideOf(x) === 'A').length, b = m.goals.filter(x => goalSideOf(x) === 'B').length;
    const my = side === 'A' ? a : b, their = side === 'A' ? b : a;
    const g = m.goals.filter(x => x.scorer === p.id && x.kind !== 'og').length, ast = m.goals.filter(x => x.assist === p.id).length;
    const o = m.scores?.[p.id];
    const ov = m.positions?.[p.id];
    const total = typeof o === 'number' && Number.isFinite(o) ? o : matchTotal(ov && ov.length ? ov : p.positions, their, g, ast, my > their ? 'W' : my === their ? 'D' : 'L');
    gp += (my > their ? 100 : my === their ? 50 : 0) + GRADE_GP[gradeOf(Math.min(10, total))];
  }
  return gp;
}
const balanceOf = (p: Player, db: DB) => Math.max(0, earnedGP(p, db.matches) + (p.gpBonus || 0) - (p.gpSpent || 0));
function addBonus(p: Player, amount: number, note: string) {
  p.gpBonus = (p.gpBonus || 0) + amount;
  p.gpLog = [{ at: Date.now(), amount, note }, ...(p.gpLog || [])].slice(0, 40);
}
const dayKey = () => new Date(Date.now() + 7 * 3600e3).toISOString().slice(0, 10); // ngày theo giờ Việt Nam (UTC+7)
const HEX = /^#[0-9a-fA-F]{6}$/;
const PATTERNS = ['vstripes', 'hband', 'diag', 'plain'];

/* ---------- Xử lý yêu cầu ---------- */
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const pub = (p: Player) => ({ id: p.id, name: p.name, avatarVer: p.avatarVer, positions: p.positions || [], number: p.number ?? null, formAdj: p.formAdj || 0, startTier: p.startTier ?? 7, manualTier: p.manualTier ?? null, manualAt: p.manualAt ?? null, equipped: p.equipped ?? null });
const meInfo = (p: Player, db: DB) => ({ ...pub(p), username: p.username, gp: balanceOf(p, db), owned: p.owned || [], dailyDone: p.dailyAt === dayKey(), gpLog: (p.gpLog || []).slice(0, 12) });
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
      players: db.players.map(p => (isAdmin ? { ...pub(p), username: p.username, gp: balanceOf(p, db) } : pub(p))),
      matches: db.matches, comments: db.comments, logoVer: db.logoVer, isAdmin, items: db.items,
      me: me ? meInfo(me, db) : null,
    });
  }

  // ----- Cửa hàng và Daily Game (cầu thủ đã đăng nhập) -----
  if (a === 'shop' || a === 'daily') {
    const me = auth?.r === 'player' ? db.players.find(p => p.id === auth.id) : null;
    if (!me) throw bad('Bạn cần đăng nhập', 401);
    if (a === 'shop' && b === 'buy' && method === 'POST') {
      const it = db.items!.find(x => x.id === body.itemId);
      if (!it) throw bad('Không tìm thấy vật phẩm', 404);
      if ((me.owned || []).includes(it.id)) throw bad('Bạn đã sở hữu vật phẩm này');
      if (balanceOf(me, db) < it.price) throw bad('Không đủ GP');
      me.owned = [...(me.owned || []), it.id];
      me.gpSpent = (me.gpSpent || 0) + it.price;
      me.gpLog = [{ at: Date.now(), amount: -it.price, note: `Mua thẻ ${it.name}` }, ...(me.gpLog || [])].slice(0, 40);
      await saveDB(db);
      return json({ ok: true });
    }
    if (a === 'shop' && b === 'equip' && method === 'POST') {
      const id = body.itemId ? String(body.itemId) : null;
      if (id && !(me.owned || []).includes(id)) throw bad('Bạn chưa sở hữu vật phẩm này');
      me.equipped = id;
      await saveDB(db);
      return json({ ok: true });
    }
    if (a === 'daily' && b === 'play' && method === 'POST') {
      if (me.dailyAt === dayKey()) throw bad('Hôm nay bạn đã sút rồi, mai quay lại nhé');
      const ax = Math.max(-1.6, Math.min(1.6, Number(body.ax) || 0)), ay = Math.max(0, Math.min(1.6, Number(body.ay) || 0));
      const col = ax < -0.4 ? 0 : ax > 0.4 ? 2 : 1, row: 'top' | 'low' = ay >= 0.75 ? 'top' : 'low';
      const wide = Math.abs(ax) > 1.15, over = ay > 1.2, weak = ay < 0.3;
      // thủ môn AI: 40% đọc đúng hướng, còn lại đoán ngẫu nhiên; cùng hướng thì cản được nếu đúng độ cao hoặc với xác suất 45%
      const read = Math.random() < 0.4;
      const kcol = read ? col : Math.floor(Math.random() * 3);
      const krow: 'top' | 'low' = Math.random() < 0.5 ? 'top' : 'low';
      let saved = false;
      if (!wide && !over) {
        if (weak) saved = true;
        else if (kcol === col) saved = (krow === row || Math.random() < 0.45) && !(Math.abs(ax) > 0.95 && Math.random() < 0.4);
      }
      const result = wide || over ? 'miss' : saved ? 'saved' : 'goal';
      const gp = 20 + (result === 'goal' ? 80 : 0);
      me.dailyAt = dayKey();
      addBonus(me, gp, result === 'goal' ? 'Daily Game: ghi bàn' : 'Daily Game: tham gia');
      await saveDB(db);
      return json({ result, gp, shot: { col, row, wide, over, weak, ax, ay }, keeper: { col: weak ? col : kcol, row: weak ? row : krow } });
    }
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
    // ----- Vật phẩm cửa hàng và thưởng GP -----
    if (b === 'items' && method === 'POST' && !c) {
      const name = String(body.name || '').trim().slice(0, 40);
      const price = Math.round(Number(body.price));
      if (!name) throw bad('Nhập tên vật phẩm');
      if (!Number.isFinite(price) || price < 0 || price > 1_000_000) throw bad('Giá GP không hợp lệ');
      const it: Item = { id: 'it-' + uid(), name, club: String(body.club || '').trim().slice(0, 40) || undefined, price,
        c1: HEX.test(body.c1) ? body.c1 : '#4b35e0', c2: HEX.test(body.c2) ? body.c2 : '#0a0824', pattern: PATTERNS.includes(body.pattern) ? body.pattern : 'plain',
        num: Number.isInteger(Number(body.num)) && Number(body.num) >= 0 && Number(body.num) <= 99 && body.num !== '' && body.num !== null ? Number(body.num) : null };
      const img = String(body.image || '');
      if (img) {
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 1_200_000) throw bad('Ảnh không hợp lệ hoặc quá lớn');
        await kset(`fcng:img:item:${it.id}`, img); it.imgVer = Date.now();
      }
      db.items!.push(it);
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'items' && c && method === 'PUT') {
      const it = db.items!.find(x => x.id === c);
      if (!it) throw bad('Không tìm thấy vật phẩm', 404);
      if (body.name !== undefined) { const n = String(body.name).trim().slice(0, 40); if (!n) throw bad('Tên không được trống'); it.name = n; }
      if (body.club !== undefined) it.club = String(body.club).trim().slice(0, 40) || undefined;
      if (body.price !== undefined) { const p = Math.round(Number(body.price)); if (!Number.isFinite(p) || p < 0 || p > 1_000_000) throw bad('Giá GP không hợp lệ'); it.price = p; }
      if (HEX.test(body.c1)) it.c1 = body.c1;
      if (HEX.test(body.c2)) it.c2 = body.c2;
      if (PATTERNS.includes(body.pattern)) it.pattern = body.pattern;
      const img = String(body.image || '');
      if (img) {
        if (!/^data:image\/(jpeg|png|webp);base64,/.test(img) || img.length > 1_200_000) throw bad('Ảnh không hợp lệ hoặc quá lớn');
        await kset(`fcng:img:item:${it.id}`, img); it.imgVer = Date.now();
      } else if (body.removeImage) { await kset(`fcng:img:item:${it.id}`, ''); it.imgVer = undefined; }
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'items' && c && method === 'DELETE') {
      const it = db.items!.find(x => x.id === c);
      if (!it) throw bad('Không tìm thấy vật phẩm', 404);
      // hoàn GP cho người đã mua, gỡ khỏi người đang dùng
      for (const p of db.players) {
        if ((p.owned || []).includes(c)) { p.owned = p.owned!.filter(x => x !== c); addBonus(p, it.price, `Hoàn GP: thẻ ${it.name} bị gỡ khỏi cửa hàng`); }
        if (p.equipped === c) p.equipped = null;
      }
      db.items = db.items!.filter(x => x.id !== c);
      await saveDB(db);
      return json({ ok: true });
    }
    if (b === 'gp' && method === 'POST') {
      const p = db.players.find(x => x.id === body.playerId);
      const amount = Math.round(Number(body.amount));
      if (!p) throw bad('Không tìm thấy cầu thủ', 404);
      if (!Number.isFinite(amount) || amount === 0 || Math.abs(amount) > 1_000_000) throw bad('Số GP không hợp lệ');
      addBonus(p, amount, String(body.note || '').trim().slice(0, 60) || (amount > 0 ? 'Admin thưởng GP' : 'Admin trừ GP'));
      await saveDB(db);
      return json({ ok: true, gp: balanceOf(p, db) });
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
