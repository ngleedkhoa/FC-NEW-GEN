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

type Player = { id: string; name: string; username: string; salt: string; hash: string; avatarVer: number; positions?: string[] };
const POSITIONS = ['GK', 'CB', 'RB', 'LB', 'CM', 'CDM', 'CAM', 'RM', 'LM', 'RW', 'LW', 'ST', 'CF'];
type Goal = { id: string; side: 'A' | 'B'; scorer: string | null; assist: string | null };
type Match = {
  id: string; type: 'noibo' | 'keo'; date: string; createdAt: number;
  teamA: { name: string; players: string[] }; teamB: { name: string; players: string[] };
  goals: Goal[];
};
type Comment = { id: string; matchId: string; playerId: string; text: string; at: number };
type DB = { players: Player[]; matches: Match[]; comments: Comment[]; logoVer: number };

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
  return raw ? JSON.parse(raw) : { players: [], matches: [], comments: [], logoVer: 0 };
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
  const type = input?.type === 'noibo' ? 'noibo' : input?.type === 'keo' ? 'keo' : null;
  if (!type) throw bad('Loại trận không hợp lệ');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(input.date || '')) throw bad('Ngày không hợp lệ');
  const ids = new Set(db.players.map(p => p.id));
  const lineup = (a: any) => [...new Set<string>(Array.isArray(a) ? a : [])].filter(x => ids.has(x));
  const nm = (s: any, d: string) => String(s || '').trim().slice(0, 40) || d;
  const A = lineup(input.teamA?.players);
  const B = type === 'noibo' ? lineup(input.teamB?.players).filter(x => !A.includes(x)) : [];
  if (!A.length) throw bad(type === 'keo' ? 'Hãy chọn đội hình cho đội mình' : 'Hãy chọn đội hình cho Đội A');
  if (type === 'noibo' && !B.length) throw bad('Hãy chọn đội hình cho Đội B');
  const teamA = { name: nm(input.teamA?.name, type === 'keo' ? 'FC NEW GEN' : 'Đội A'), players: A };
  const teamB = { name: nm(input.teamB?.name, type === 'keo' ? 'Đội khách' : 'Đội B'), players: B };
  const goals: Goal[] = (Array.isArray(input.goals) ? input.goals : []).slice(0, 100).flatMap((g: any): Goal[] => {
    const side = g?.side === 'B' ? 'B' : 'A';
    const roster = side === 'A' ? A : B;
    const tracked = side === 'A' || type === 'noibo';
    if (!tracked) return [{ id: g.id || uid(), side, scorer: null, assist: null }];
    if (!roster.includes(g.scorer)) return [];
    const assist = roster.includes(g.assist) && g.assist !== g.scorer ? g.assist : null;
    return [{ id: g.id || uid(), side, scorer: g.scorer, assist }];
  });
  return { id, type, date: input.date, createdAt, teamA, teamB, goals };
}

/* ---------- Xử lý yêu cầu ---------- */
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });
const pub = (p: Player) => ({ id: p.id, name: p.name, avatarVer: p.avatarVer, positions: p.positions || [] });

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

  if (a === 'data' && method === 'GET') {
    const isAdmin = auth?.r === 'admin' || verify(req.headers.get('x-admin'))?.r === 'admin';
    const me = auth?.r === 'player' ? db.players.find(p => p.id === auth.id) : null;
    return json({
      players: db.players.map(p => (isAdmin ? { ...pub(p), username: p.username } : pub(p))),
      matches: db.matches, comments: db.comments, logoVer: db.logoVer, isAdmin,
      me: me ? { ...pub(me), username: me.username } : null,
    });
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
      if (!(auth?.r === 'admin' || (auth?.r === 'player' && cm.playerId === auth.id))) throw bad('Không có quyền', 403);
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
      const name = String(body.name || '').trim().slice(0, 40);
      if (!p || !name) throw bad('Dữ liệu không hợp lệ');
      p.name = name;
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
    if (b === 'logo' && method === 'POST') {
      const s = String(body.dataUrl || '');
      if (!/^data:image\/(jpeg|png|webp);base64,/.test(s) || s.length > 600_000) throw bad('Logo không hợp lệ hoặc quá lớn');
      await kset('fcng:img:logo', s);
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
