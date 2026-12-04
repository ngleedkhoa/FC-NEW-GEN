import { useEffect, useMemo, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, RefreshCw, RotateCcw, Shuffle } from 'lucide-react';
import { fmtDate, inRange, shortName, type Data, type Player } from '../lib';
import { FORMATIONS, addDays, bestLineup, buildSlots, collect, compat, rating, shuffleAssign, weekStart, type Size } from '../lineup';
import { Avatar, DateFilter, Empty, PageTitle, Seg } from './ui';
import { RandomTeams } from './RandomTeams';

type Mode = 'best' | 'random' | 'week';
type Assign = (string | null)[];

const MODE_TEXT: Record<Mode, string> = {
  best: 'Chọn những cầu thủ có điểm cao nhất, xếp đúng vị trí yêu thích. Điểm được chấm tự động từ bàn thắng, kiến tạo, kết quả trận và hàng thủ.',
  random: 'Chọn những cầu thủ sẽ đá, bấm Random để chia thành hai đội đều nhau cho trận nội bộ.',
  week: 'Những cầu thủ nổi bật nhất trong tuần (thứ Hai đến Chủ nhật), chấm điểm chỉ từ các trận của tuần đó.',
};

export function Lineup({ data }: { data: Data }) {
  const [mode, setMode] = useState<Mode>('best');
  const [size, setSize] = useState<Size>(7);
  const [fid, setFid] = useState('');
  const [seed, setSeed] = useState(0);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [wk, setWk] = useState<string | null>(null);
  const [custom, setCustom] = useState<Assign | null>(null);
  const [sel, setSel] = useState<string | null>(null); // 'slot:3' | 'bench:id'

  const formation = FORMATIONS[size].find(f => f.id === fid) || FORMATIONS[size][0];
  const slots = useMemo(() => buildSlots(formation), [formation]);

  // tuần mặc định: tuần của trận mới nhất
  const latest = useMemo(() => data.matches.reduce((m, x) => (x.date > m ? x.date : m), ''), [data.matches]);
  const week = wk ?? (latest ? weekStart(latest) : '');

  const periodMatches = useMemo(() => {
    if (mode === 'week') return data.matches.filter(m => week && m.date >= week && m.date <= addDays(week, 6));
    return data.matches.filter(m => inRange(m, from, to));
  }, [data.matches, mode, from, to, week]);
  const stats = useMemo(() => collect(data.players, periodMatches), [data.players, periodMatches]);

  // chữ ký dữ liệu: dữ liệu tải lại mỗi 30 giây không được làm đổi đội hình đang xem
  const sig = useMemo(() => JSON.stringify([data.matches.map(m => [m.id, m.date, m.goals.length]), data.players.map(p => [p.id, p.positions])]), [data]);
  const generated = useMemo<Assign>(() => {
    return bestLineup(slots, data.players, stats, seed, true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, slots, seed, from, to, week, sig]);
  useEffect(() => { setCustom(null); setSel(null); }, [generated]);
  const assign = custom ?? generated;

  const pl = (id: string | null) => data.players.find(p => p.id === id);
  const benchList = data.players.filter(p => !assign.includes(p.id)).sort((a, b) => (stats.get(b.id)?.p || 0) - (stats.get(a.id)?.p || 0) || a.name.localeCompare(b.name, 'vi'));
  const rated = assign.map((id, i) => (id ? rating(stats.get(id), slots[i].code) : 0));
  const filled = assign.filter(Boolean).length;
  const avg = filled ? Math.round((rated.reduce((a, b) => a + b, 0) / filled) * 10) / 10 : 0;

  const setAssign = (a: Assign) => { setCustom(a); setSel(null); };
  const swap = (i: number, j: number) => { const a = [...assign]; [a[i], a[j]] = [a[j], a[i]]; setAssign(a); };
  const place = (i: number, id: string) => {
    const a = [...assign]; const from = a.indexOf(id);
    if (from >= 0) a[from] = a[i];
    a[i] = id; setAssign(a);
  };
  const tap = (src: string) => {
    if (!sel) { setSel(src); return; }
    if (sel === src) { setSel(null); return; }
    const [k1, v1] = sel.split(':'), [k2, v2] = src.split(':');
    if (k1 === 'slot' && k2 === 'slot') swap(+v1, +v2);
    else if (k1 === 'bench' && k2 === 'slot') place(+v2, v1);
    else if (k1 === 'slot' && k2 === 'bench') place(+v1, v2);
    else setSel(src);
  };
  const drop = (src: string, target: { slot?: number; bench?: boolean }) => {
    const [k, v] = [src.split(':')[0], src.slice(src.indexOf(':') + 1)];
    if (target.bench) { if (k === 'slot') { const a = [...assign]; a[+v] = null; setAssign(a); } return; }
    if (target.slot === undefined) return;
    if (k === 'slot') { if (+v !== target.slot) swap(+v, target.slot); } else place(target.slot, v);
  };

  // kéo thả bằng chuột và cảm ứng
  const onDown = (e: RPointerEvent) => {
    const el = (e.target as HTMLElement).closest<HTMLElement>('[data-src]');
    if (!el || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const src = el.dataset.src!, x0 = e.clientX, y0 = e.clientY;
    let moved = false;
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - x0, dy = ev.clientY - y0;
      if (!moved && Math.hypot(dx, dy) > 6) { moved = true; el.classList.add('dragging-token'); }
      if (moved) el.style.transform = `translate3d(${dx}px, ${dy}px, 0) scale(1.1)`;
    };
    const up = (ev: PointerEvent) => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', up);
      el.style.transform = ''; el.classList.remove('dragging-token');
      if (!moved) { tap(src); return; }
      const hit = document.elementsFromPoint(ev.clientX, ev.clientY);
      for (const h of hit) {
        const s = (h as HTMLElement).closest?.<HTMLElement>('[data-slot]');
        if (s) { drop(src, { slot: Number(s.dataset.slot) }); return; }
        if ((h as HTMLElement).closest?.('[data-benchzone]')) { drop(src, { bench: true }); return; }
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const keyTap = (src: string) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(src); } };

  if (data.players.length === 0) return (<section><PageTitle title="Đội hình" /><Empty>Chưa có cầu thủ nào để xếp đội hình.</Empty></section>);

  const weekLabel = week ? `${fmtDate(week).slice(0, 5)} – ${fmtDate(addDays(week, 6)).slice(0, 5)}` : '';

  return (
    <section>
      <PageTitle title="Đội hình" />
      <div className="space-y-3 mb-5">
        <Seg full value={mode} onChange={m => { setMode(m); setSeed(0); }} options={[{ id: 'best', label: 'Tiêu biểu' }, { id: 'random', label: 'Random' }, { id: 'week', label: 'Đội hình của tuần' }]} />
        <p className="text-sm text-mist">{MODE_TEXT[mode]}</p>
        {mode !== 'random' && (<>
        <div className="grid sm:grid-cols-[auto_1fr] gap-3">
          <Seg value={String(size)} onChange={v => { setSize(Number(v) as Size); setFid(''); }} options={[{ id: '5', label: 'Sân 5' }, { id: '7', label: 'Sân 7' }]} />
          <Seg full value={formation.id} onChange={setFid} options={FORMATIONS[size].map(f => ({ id: f.id, label: f.id }))} />
        </div>
        {mode === 'best' && <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />}
        {mode === 'week' && (
          <div className="flex items-center gap-2">
            <button className="btn btn-ghost !px-3" aria-label="Tuần trước" onClick={() => setWk(addDays(week, -7))}><ChevronLeft size={16} /></button>
            <div className="flex-1 text-center text-sm font-semibold">{week ? `Tuần ${weekLabel}` : 'Chưa có trận nào'}<span className="block text-xs font-normal text-mist">{periodMatches.length} trận trong tuần</span></div>
            <button className="btn btn-ghost !px-3" aria-label="Tuần sau" onClick={() => setWk(addDays(week, 7))}><ChevronRight size={16} /></button>
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" onClick={() => { setSeed(s => s + 1); setCustom(null); }}><RefreshCw size={15} />Đội hình khác</button>
          <button className="btn btn-ghost" onClick={() => setAssign(shuffleAssign(slots, assign, data.players))}><Shuffle size={15} />Xếp vị trí ngẫu nhiên</button>
          {custom && <button className="btn btn-ghost" onClick={() => setCustom(null)}><RotateCcw size={15} />Đặt lại</button>}
        </div>
        </>)}
      </div>

      {mode === 'random' ? <RandomTeams data={data} /> : (<>
      {filled === 0 && <p className="mb-4 text-sm text-amber-200" role="status">Chưa có cầu thủ nào ra sân trong khoảng này, hãy chọn kỳ khác hoặc tự kéo cầu thủ từ ghế dự bị vào sân.</p>}
      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] gap-5 items-start">
        <div data-noswipe onPointerDown={onDown} className="pitch-wrap select-none">
          <div className="pitch-box">
            <svg className="pitch-lines" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
              <rect x="6" y="6" width="288" height="388" rx="4" /><line x1="6" y1="200" x2="294" y2="200" /><circle cx="150" cy="200" r="34" />
              <rect x="85" y="6" width="130" height="54" /><rect x="120" y="6" width="60" height="22" />
              <rect x="85" y="340" width="130" height="54" /><rect x="120" y="372" width="60" height="22" />
            </svg>
            {slots.map((s, i) => (
              <div key={i} data-slot={i} onClick={() => assign[i] ? undefined : sel && tap(`slot:${i}`)} className={`slot-ring ${sel === `slot:${i}` ? 'sel' : ''}`} style={{ left: `${s.x}%`, top: `${s.y}%` }}>
                {!assign[i] && <span>{s.code}</span>}
              </div>
            ))}
            {assign.map((id, i) => {
              const p = pl(id); if (!id || !p) return null;
              const fit = compat(slots[i].code, p.positions);
              return (
                <div key={id} className="token-pos" style={{ left: `${slots[i].x}%`, top: `${slots[i].y}%` }} data-slot={i}>
                  <div data-src={`slot:${i}`} role="button" tabIndex={0} onKeyDown={keyTap(`slot:${i}`)} aria-label={`${p.name}, vị trí ${slots[i].code}`} className={`token ${sel === `slot:${i}` ? 'sel' : ''}`}>
                    <div className="token-avatar"><Avatar p={p} size={52} /><span className="token-code">{slots[i].code}</span><span className="token-rate">{rated[i] ? rated[i].toFixed(1) : '–'}</span></div>
                    <span className={`token-name ${fit < 0.6 ? 'off' : ''}`}>{shortName(p.name)}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-mist mt-2">Kéo cầu thủ để đổi chỗ, hoặc chạm một người rồi chạm người/ghế dự bị cần thay. Kéo ra khỏi sân để đưa vào ghế dự bị.</p>
        </div>

        <div className="space-y-4 min-w-0">
          <div className="panel p-4 sm:p-5">
            <div className="flex items-baseline justify-between gap-3 mb-3">
              <h2 className="font-extrabold text-xl">Đội hình {size} người · {formation.id}</h2>
              <span className="text-sm text-mist whitespace-nowrap">Điểm TB <b className="text-white text-base">{avg ? avg.toFixed(1) : '–'}</b></span>
            </div>
            <ul className="divide-y divide-line/50">
              {assign.map((id, i) => {
                const p = pl(id); const st = id ? stats.get(id) : undefined;
                return (
                  <li key={i}>
                    <button type="button" onClick={() => tap(`slot:${i}`)} className={`w-full min-h-12 py-1.5 flex items-center gap-3 text-left cursor-pointer rounded-lg px-1 transition-colors ${sel === `slot:${i}` ? 'bg-violet-500/20' : 'hover:bg-white/5'}`}>
                      <span className="w-11 shrink-0 text-center text-xs font-bold text-violet-200 bg-violet-500/15 border border-line rounded-md py-0.5">{slots[i].code}</span>
                      {p ? (<>
                        <Avatar p={p} size={32} />
                        <span className="flex-1 min-w-0"><span className="block font-semibold break-words">{p.name}</span>
                          <span className="block text-xs text-mist">{st?.p ? `${st.p} trận · ${st.g} bàn · ${st.a} kiến tạo` : 'Chưa có số liệu trong kỳ này'}</span></span>
                        <span className="shrink-0 text-sm font-bold tabular-nums">{rated[i] ? rated[i].toFixed(1) : '–'}</span>
                      </>) : <span className="flex-1 text-sm text-mist">Trống, chạm để chọn người</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div data-noswipe data-benchzone onPointerDown={onDown} className="panel p-4 sm:p-5">
            <h2 className="font-extrabold text-lg mb-3">Dự bị ({benchList.length})</h2>
            {benchList.length === 0 ? <p className="text-sm text-mist">Tất cả cầu thủ đang trong đội hình.</p> : (
              <ul className="flex flex-wrap gap-2">
                {benchList.map((p: Player) => (
                  <li key={p.id}>
                    <div data-src={`bench:${p.id}`} role="button" tabIndex={0} onKeyDown={keyTap(`bench:${p.id}`)} className={`bench-chip ${sel === `bench:${p.id}` ? 'sel' : ''}`}>
                      <Avatar p={p} size={26} /><span>{shortName(p.name)}</span>{!!p.positions?.length && <em>{p.positions.join(' ')}</em>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
      </>)}
    </section>
  );
}
