import { useEffect, useRef, useState } from 'react';
import { fmtDate, playerRows, score, TYPE_LABEL, type Data, type Match } from '../lib';
import { Crest } from './ui';

/** Bộ đếm số (khoảnh khắc "counter-rolls" của skill): các chữ số lăn một lần rồi dừng đúng số thật. */
function useRoll(host: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    let dead = false;
    (async () => {
      try {
        (window as any).__momentsManual = true;
        const url = '/assets/moments/moments.js';
        const m: any = await import(/* @vite-ignore */ url);
        if (!dead && host.current) await m.default.mount(host.current);
      } catch { /* số vẫn hiện nguyên */ }
    })();
    return () => { dead = true; };
  }, [host]);
}

/** Số chạy từ 0 lên giá trị thật sau `delay` ms (chạy khi kết quả bắt đầu hiện) */
function useRise(target: number, delay: number, dur = 600) {
  const [v, setV] = useState(0);
  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) { setV(target); return; }
    let raf = 0;
    const t0 = performance.now() + delay;
    const tick = (t: number) => {
      const k = Math.min(1, Math.max(0, (t - t0) / dur));
      setV(Math.round(target * (1 - Math.pow(1 - k, 3))));
      if (k < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, delay, dur]);
  return v;
}

/** Mặt sân: các vạch kẻ vẽ lần lượt (CSS, không dùng thư viện) */
function Pitch() {
  const d = (t: number) => ({ ['--d' as any]: `${t}s` });
  return (
    <>
      <div className="hp-bg" aria-hidden />
      <svg className="hp" viewBox="0 0 300 200" preserveAspectRatio="xMidYMid slice" aria-hidden>
        <g className="hp-lines">
          <rect pathLength="1" style={d(0.2)} x="8" y="8" width="284" height="184" rx="4" />
          <line pathLength="1" style={d(0.6)} x1="150" y1="8" x2="150" y2="192" />
          <circle pathLength="1" style={d(0.85)} cx="150" cy="100" r="26" />
          <rect pathLength="1" style={d(1.15)} x="8" y="58" width="46" height="84" />
          <rect pathLength="1" style={d(1.25)} x="246" y="58" width="46" height="84" />
          <rect pathLength="1" style={d(1.45)} x="8" y="78" width="18" height="44" />
          <rect pathLength="1" style={d(1.55)} x="274" y="78" width="18" height="44" />
          <circle className="hp-spot" style={d(1.7)} cx="150" cy="100" r="2" />
          <circle className="hp-spot" style={d(1.75)} cx="38" cy="100" r="1.8" />
          <circle className="hp-spot" style={d(1.8)} cx="262" cy="100" r="1.8" />
        </g>
      </svg>
    </>
  );
}

function Latest({ m, data }: { m?: Match; data: Data }) {
  const s = m ? score(m) : { a: 0, b: 0 };
  const ra = useRise(s.a, 1700), rb = useRise(s.b, 1800);
  if (!m) {
    return (
      <div className="vis-card block3d p-5 text-center">
        <div className="mx-auto w-16 h-16 vi" style={{ ['--vd' as any]: '1.4s' }}><Crest own logoVer={data.logoVer} size={64} /></div>
        <p className="font-bold text-xl mt-3 vi" style={{ ['--vd' as any]: '1.6s' }}>Chưa có trận nào</p>
        <p className="text-sm text-mist mt-1 vi" style={{ ['--vd' as any]: '1.8s' }}>Kết quả hiện ở đây ngay sau trận đầu tiên.</p>
      </div>
    );
  }
  const own = (side: 'A' | 'B') => side === 'A' || m.type === 'noibo';
  const vd = (t: number) => ({ ['--vd' as any]: `${t}s` });
  return (
    <div className="vis-card block3d p-4">
      <div className="flex items-center justify-between text-[.7rem] font-bold tracking-wider mb-3 vi" style={vd(1.4)}>
        <span className="text-violet-200">{TYPE_LABEL[m.type]} · Trận gần nhất</span><span className="text-mist">{fmtDate(m.date)}</span>
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {(['A', 'B'] as const).map((side, i) => {
          const t = side === 'A' ? m.teamA : m.teamB;
          const badge = (
            <div key={side} className="flex flex-col items-center gap-1.5 min-w-0 text-center vi" style={vd(i === 0 ? 1.5 : 1.7)}>
              <div className="w-11 h-11 [&>*]:w-full! [&>*]:h-full!"><Crest own={own(side)} logoVer={data.logoVer} size={44} /></div>
              <span className="font-bold text-sm leading-snug break-words max-w-full">{t.name}</span>
            </div>
          );
          return i === 0 ? [badge, <div key="s" className="scoreboard flex items-center gap-2 vi" style={vd(1.6)} aria-label={`Tỉ số ${s.a} ${s.b}`}><span className="score text-4xl tabular-nums">{ra}</span><span className="text-violet-300/60 font-bold">:</span><span className="score text-4xl tabular-nums">{rb}</span></div>] : badge;
        })}
      </div>
    </div>
  );
}

export function Hero({ data, last }: { data: Data; last?: Match }) {
  const stats = useRef<HTMLDivElement>(null);
  const figures: [string, number][] = [['Trận', data.matches.length], ['Bàn thắng', playerRows(data.players, data.matches).reduce((n, r) => n + r.goals, 0)], ['Cầu thủ', data.players.length]];
  const key = figures.map(f => f[1]).join('-');
  return (
    <section className="hero" aria-labelledby="hero-h">
      <div>
        <h1 id="hero-h" className="h-display text-[clamp(2rem,9vw,4.2rem)] text-white">
          <span className="ln"><span>Kết quả và thống kê</span></span>
          <span className="ln"><span className="text-violet-300">FC New Gen</span></span>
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
      <div className="visual">
        <Pitch />
        <Latest m={last} data={data} />
      </div>
    </section>
  );
}

function RollRow({ figures, host }: { figures: [string, number][]; host: React.RefObject<HTMLDivElement | null> }) {
  useRoll(host);
  return (
    <div ref={host} data-moment="counter-rolls" className="mt-7 flex flex-wrap items-baseline gap-x-8 gap-y-3">
      {figures.map(([l, v]) => (
        <div key={l} className="flex items-baseline gap-2">
          <p className="t-stat" data-count>{v}</p>
          <p className="text-sm text-mist">{l}</p>
        </div>
      ))}
    </div>
  );
}
