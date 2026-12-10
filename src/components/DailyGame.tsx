import { useEffect, useRef, useState } from 'react';
import { call, fmtGP, type Data } from '../lib';

type Res = { result: 'goal' | 'saved' | 'miss'; gp: number; shot: { col: number; row: 'top' | 'low'; wide: boolean; over: boolean; ax: number; ay: number }; keeper: { col: number; row: 'top' | 'low' } };
const COL_X = [24.7, 50, 75.3];
const ROW_Y = { top: 17, low: 36 };

/** Giây còn lại đến 00:00 giờ Việt Nam (UTC+7) */
const untilReset = () => { const now = Date.now() + 7 * 3600e3; return Math.max(0, (Math.floor(now / 864e5) + 1) * 864e5 - now); };
const fmtLeft = (ms: number) => { const s = Math.floor(ms / 1000); return [Math.floor(s / 3600), Math.floor((s % 3600) / 60), s % 60].map(n => String(n).padStart(2, '0')).join(':'); };

/** Daily Game: mỗi ngày một lượt sút penalty, thủ môn AI cản. Vuốt từ quả bóng về phía khung thành để sút. */
export function DailyGame({ data, reload }: { data: Data; reload: () => void }) {
  const me = data.me;
  const field = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<'ready' | 'flying' | 'done'>('ready');
  const [res, setRes] = useState<Res | null>(null);
  const [aim, setAim] = useState<{ x: number; y: number } | null>(null);
  const [ball, setBall] = useState({ x: 50, y: 80, s: 1 });
  const [keeper, setKeeper] = useState({ x: 50, y: 27, r: 0 });
  const [err, setErr] = useState('');
  const [left, setLeft] = useState(untilReset());
  const [banner, setBanner] = useState(false);
  const locked = !!me?.dailyDone || phase !== 'ready';

  useEffect(() => { const i = setInterval(() => setLeft(untilReset()), 1000); return () => clearInterval(i); }, []);

  const shoot = async (ax: number, ay: number) => {
    if (locked) return;
    setErr(''); setPhase('flying');
    try {
      const r = await call<Res>('daily/play', 'POST', { ax, ay });
      const { shot, keeper: k } = r;
      const x = shot.wide ? (ax < 0 ? 5 : 95) : shot.over ? Math.max(20, Math.min(80, 50 + ax * 22)) : COL_X[shot.col];
      const y = shot.over ? 2 : shot.wide ? 30 : ROW_Y[shot.row];
      requestAnimationFrame(() => {
        setBall({ x, y, s: 0.55 });
        setKeeper({ x: COL_X[k.col], y: ROW_Y[k.row] + 4, r: (k.col - 1) * 38 });
      });
      setTimeout(() => { setRes(r); setPhase('done'); setBanner(true); reload(); }, 900);
    } catch (e: any) { setErr(e.message); setPhase('ready'); reload(); }
  };

  const pos = (e: React.PointerEvent) => {
    const r = field.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };
  const down = (e: React.PointerEvent) => {
    if (locked) return;
    const s = pos(e);
    const move = (ev: PointerEvent) => { const r = field.current!.getBoundingClientRect(); setAim({ x: ev.clientX - r.left, y: ev.clientY - r.top }); };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      setAim(null);
      const r = field.current!.getBoundingClientRect();
      const dx = ev.clientX - r.left - s.x, dy = ev.clientY - r.top - s.y;
      if (-dy < 24) { setErr('Vuốt từ quả bóng lên phía khung thành để sút'); return; }
      shoot(Math.max(-1.6, Math.min(1.6, dx / (r.width * 0.3))), Math.max(0, Math.min(1.6, -dy / (r.height * 0.45))));
    };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
    setAim({ x: s.x, y: s.y });
  };

  if (!me) return <div className="panel p-6 text-center"><p className="text-mist">Đăng nhập ở mục <a href="#/profile" className="text-violet-300 font-semibold underline underline-offset-2">Cá Nhân</a> để chơi Daily Game và nhận GP.</p></div>;

  const message = res?.result === 'goal' ? 'VÀO!' : res?.result === 'saved' ? 'Thủ môn bắt được' : res?.result === 'miss' ? (res.shot.over ? 'Bóng bay quá xà ngang' : 'Bóng đi ra ngoài') : '';
  const f = field.current?.getBoundingClientRect();

  return (
    <div className="space-y-4">
      <div className="panel p-4 sm:p-5">
        <h2 className="font-extrabold text-xl">Daily Game: Sút penalty</h2>
        <p className="text-sm text-mist mt-1">Mỗi ngày một lượt. Vuốt từ quả bóng lên khung thành để sút: vuốt sang trái hoặc phải để chọn góc, vuốt ngắn sút thấp, vuốt dài sút cao. Chỉ cần tham gia là nhận 20 GP, ghi bàn nhận tổng 100 GP.</p>
      </div>

      <div ref={field} onPointerDown={down} className={`dg-field select-none ${locked ? 'opacity-95' : ''}`} role="img" aria-label="Sân sút penalty">
        <div className="dg-goal" />
        <div className="dg-keeper" style={{ left: `${keeper.x}%`, top: `${keeper.y}%`, transform: `translate(-50%, -50%) rotate(${keeper.r}deg)` }}>
          <svg viewBox="0 0 60 80" aria-hidden><circle cx="30" cy="14" r="9" fill="#fcd9b6" /><path d="M14 26 L46 26 L50 58 L10 58 Z" fill="#f7c948" /><path d="M14 30 L2 18 M46 30 L58 18" stroke="#f7c948" strokeWidth="8" strokeLinecap="round" /><circle cx="2" cy="16" r="6" fill="#fff" /><circle cx="58" cy="16" r="6" fill="#fff" /><path d="M20 58 L18 78 M40 58 L42 78" stroke="#1a1255" strokeWidth="9" strokeLinecap="round" /></svg>
        </div>
        <div className="dg-spot" />
        <div className="dg-ball" style={{ left: `${ball.x}%`, top: `${ball.y}%`, transform: `translate(-50%, -50%) scale(${ball.s})` }}>
          <svg viewBox="0 0 40 40" aria-hidden><circle cx="20" cy="20" r="18" fill="#fff" stroke="#1a1255" strokeWidth="2" /><path d="M20 10 L28 16 L25 26 L15 26 L12 16 Z" fill="#1a1255" /></svg>
        </div>
        {aim && f && phase === 'ready' && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none" aria-hidden>
            <line x1={`${ball.x}%`} y1={`${ball.y}%`} x2={aim.x} y2={aim.y} stroke="#c4b5fd" strokeWidth="3" strokeDasharray="6 6" strokeLinecap="round" />
            <circle cx={aim.x} cy={aim.y} r="7" fill="#c4b5fd" />
          </svg>
        )}
        {banner && res && (
          <div className={`dg-banner ${res.result === 'goal' ? 'goal' : ''}`} role="status">
            <div className="font-extrabold text-3xl">{message}</div>
            <div className="text-lg font-bold mt-1">+{fmtGP(res.gp)} GP</div>
          </div>
        )}
      </div>

      {err && <p className="text-sm text-rose-300" role="alert">{err}</p>}
      {!locked && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs text-mist">Không vuốt được? Chọn hướng sút:</span>
          {[['Sút trái', -0.9], ['Sút giữa', 0], ['Sút phải', 0.9]].map(([l, ax]) => <button key={l as string} className="btn btn-ghost" onClick={() => shoot(ax as number, 0.9)}>{l}</button>)}
        </div>
      )}
      {(me.dailyDone || phase === 'done') && (
        <div className="panel p-4 flex items-center justify-between gap-3">
          <span className="text-sm">{res ? `Kết quả: ${message}. Bạn nhận ${fmtGP(res.gp)} GP.` : 'Hôm nay bạn đã sút rồi.'}</span>
          <span className="text-sm text-mist whitespace-nowrap">Lượt mới sau <b className="text-white tabular-nums">{fmtLeft(left)}</b></span>
        </div>
      )}
    </div>
  );
}
