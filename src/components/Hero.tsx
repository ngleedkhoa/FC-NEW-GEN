import { useEffect, useRef } from 'react';
import { fmtDate, score, TYPE_LABEL, type Data, type Match } from '../lib';
import { Crest } from './ui';

const PALETTE = { bg: '#05050d', surface: '#0d0a2e', ink: '#f1efff', muted: '#b4afe6', accent: '#7c4dff', accentInk: '#ffffff' };

/** Quả cầu sáng (hiệu ứng của skill) làm nền khung hình; lỗi thì vẫn còn nền CSS. */
function useOrb(ref: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let dead = false, inst: any;
    (async () => {
      try {
        const m: any = await import(/* @vite-ignore */ '/assets/effects/fx.js');
        inst = await m.default.mount(ref.current, 'orb-sphere', { palette: PALETTE, seed: 21 });
        if (dead) inst?.destroy?.();
      } catch { /* giữ nền CSS */ }
    })();
    return () => { dead = true; inst?.destroy?.(); };
  }, [ref]);
}

/** Bộ đếm số (khoảnh khắc "counter-rolls" của skill): các chữ số lăn một lần rồi dừng đúng số thật. */
function useRoll(host: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        (window as any).__momentsManual = true;
        const m: any = await import(/* @vite-ignore */ '/assets/moments/moments.js');
        if (!dead && host.current) await m.default.mount(host.current);
      } catch { /* số vẫn hiện nguyên */ }
    })();
    return () => { dead = true; };
  }, [host]);
}

function Latest({ m, data }: { m?: Match; data: Data }) {
  if (!m) {
    return (
      <div className="vis-card block3d p-5 text-center">
        <div className="mx-auto w-16 h-16"><Crest own logoVer={data.logoVer} size={64} /></div>
        <p className="font-bold text-xl mt-3">Chưa có trận nào</p>
        <p className="text-sm text-mist mt-1">Kết quả hiện ở đây ngay sau trận đầu tiên.</p>
      </div>
    );
  }
  const s = score(m), own = (side: 'A' | 'B') => side === 'A' || m.type === 'noibo';
  return (
    <div className="vis-card block3d p-4">
      <div className="flex items-center justify-between text-[.7rem] font-bold tracking-wider mb-3">
        <span className="text-violet-200">{TYPE_LABEL[m.type]} · trận gần nhất</span><span className="text-mist">{fmtDate(m.date)}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {(['A', 'B'] as const).map((side, i) => {
          const t = side === 'A' ? m.teamA : m.teamB;
          const badge = (
            <div key={side} className="flex flex-col items-center gap-1.5 min-w-0 text-center">
              <div className="w-11 h-11 [&>*]:w-full! [&>*]:h-full!"><Crest own={own(side)} logoVer={data.logoVer} size={44} /></div>
              <span className="font-bold text-sm leading-snug break-words max-w-full">{t.name}</span>
            </div>
          );
          return i === 0 ? [badge, <div key="s" className="scoreboard flex items-center gap-2"><span className="score text-4xl">{s.a}</span><span className="text-violet-300/60 font-bold">:</span><span className="score text-4xl">{s.b}</span></div>] : badge;
        })}
      </div>
    </div>
  );
}

export function Hero({ data, last }: { data: Data; last?: Match }) {
  const frame = useRef<HTMLDivElement>(null);
  const stats = useRef<HTMLDivElement>(null);
  useOrb(frame);
  const figures: [string, number][] = [['Trận', data.matches.length], ['Bàn thắng', data.matches.reduce((n, m) => n + m.goals.length, 0)], ['Cầu thủ', data.players.length]];
  const key = figures.map(f => f[1]).join('-');
  return (
    <section className="hero" aria-labelledby="hero-h">
      <div>
        <div className="eyebrow mb-3" style={{ animation: 'fadeup .52s var(--ease-enter) backwards' }}>FC New Gen · đá kèo và nội bộ</div>
        <h1 id="hero-h" className="h-display text-[clamp(2rem,9.2vw,4.4rem)] text-white">
          <span className="ln"><span>Kết quả các trận</span></span>
          <span className="ln"><span>đá kèo của</span></span>
          <span className="ln"><span className="text-grad">FC New Gen</span></span>
        </h1>
        <div className="hero-after">
          <p className="text-mist mt-5 max-w-md text-base leading-relaxed">Tỉ số, bàn thắng và kiến tạo của từng cầu thủ, cập nhật sau mỗi trận.</p>
          <div className="flex flex-wrap gap-3 mt-6">
            <a className="btn btn-primary" href="#/form">Xem phong độ đội</a>
            <a className="btn btn-ghost" href="#/players">Xem bảng cầu thủ</a>
          </div>
          <RollRow key={key} figures={figures} host={stats} />
        </div>
      </div>
      <div ref={frame} className="visual" data-visual>
        <svg className="pitch" viewBox="0 0 400 300" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#c4b5fd" strokeWidth="1.5" aria-hidden><rect x="20" y="20" width="360" height="260" rx="6" /><line x1="200" y1="20" x2="200" y2="280" /><circle cx="200" cy="150" r="42" /><rect x="20" y="95" width="56" height="110" /><rect x="324" y="95" width="56" height="110" /></svg>
        <Latest m={last} data={data} />
      </div>
    </section>
  );
}

function RollRow({ figures, host }: { figures: [string, number][]; host: React.RefObject<HTMLDivElement | null> }) {
  useRoll(host);
  return (
    <div ref={host} data-moment="counter-rolls" className="grid grid-cols-3 gap-3 mt-7 max-w-md">
      {figures.map(([l, v]) => (
        <div key={l} className="block3d px-3 py-3.5 text-center">
          <p className="t-stat" data-count>{v}</p>
          <p className="text-xs font-semibold text-violet-100/90 mt-1.5">{l}</p>
        </div>
      ))}
    </div>
  );
}
