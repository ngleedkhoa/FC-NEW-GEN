import { useEffect, useMemo, useState, type PointerEvent as RPointerEvent } from 'react';
import { ChevronLeft, ChevronRight, RotateCcw } from 'lucide-react';
import { fmtDate, shortName, type Data, type Player } from '../lib';
import { FORMATIONS, addDays, bestLineup, buildSlots, compat, weekStart, type Size } from '../lineup';
import { infoMap, perfOf, type Grade } from '../rules';
import { Avatar, Empty, FormBadge, PageTitle, Seg } from './ui';

type Assign = (string | null)[];
type Pick = { grade: Grade; total: number; g: number; a: number };

/** Team of the Week: những cầu thủ có phong độ cao nhất trong trận (hoặc các trận) của tuần, xếp đúng vị trí trên sân 5 hoặc sân 7 */
export function Lineup({ data }: { data: Data }) {
  const [userSize, setUserSize] = useState<Size | null>(null);
  const [fid, setFid] = useState('');
  const [wk, setWk] = useState<string | null>(null);
  const [scope, setScope] = useState('week'); // 'week' hoặc id một trận
  const [custom, setCustom] = useState<Assign | null>(null);
  const [sel, setSel] = useState<string | null>(null);

  const latest = useMemo(() => data.matches.reduce((m, x) => (x.date > m ? x.date : m), ''), [data.matches]);
  const week = wk ?? (latest ? weekStart(latest) : '');
  const weekMatches = useMemo(() => data.matches.filter(m => week && m.date >= week && m.date <= addDays(week, 6)).sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt), [data.matches, week]);
  const scoped = scope === 'week' ? weekMatches : weekMatches.filter(m => m.id === scope);
  const useScoped = scoped.length ? scoped : weekMatches;

  const autoSize: Size = useScoped.length && useScoped.every(m => m.size === 5) ? 5 : 7;
  const size = userSize ?? autoSize;
  const formation = FORMATIONS[size].find(f => f.id === fid) || FORMATIONS[size][0];
  const slots = useMemo(() => buildSlots(formation), [formation]);

  const infos = useMemo(() => infoMap(data.players, data.matches), [data.players, data.matches]);
  // phong độ tốt nhất của mỗi cầu thủ trong phạm vi đã chọn
  const picks = useMemo(() => {
    const ids = new Set(useScoped.map(m => m.id));
    const out = new Map<string, Pick>();
    for (const [id, inf] of infos) {
      let best: Pick | null = null, bp = -1;
      for (const e of inf.entries) if (ids.has(e.matchId)) { const v = perfOf(e); if (v > bp) { bp = v; best = { grade: e.grade, total: e.total, g: e.g, a: e.a }; } }
      if (best) out.set(id, best);
    }
    return out;
  }, [infos, useScoped]);

  const sig = useMemo(() => JSON.stringify([data.matches.map(m => [m.id, m.date, m.goals.length]), data.players.map(p => [p.id, p.positions])]), [data]);
  const generated = useMemo<Assign>(() => {
    const perf = new Map([...picks].map(([id, p]) => [id, perfOf(p)]));
    return bestLineup(slots, data.players, perf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, picks, sig]);
  useEffect(() => { setCustom(null); setSel(null); }, [generated]);
  const assign = custom ?? generated;

  const pl = (id: string | null) => data.players.find(p => p.id === id);
  const benchList = data.players.filter(p => !assign.includes(p.id)).sort((a, b) => Number(picks.has(b.id)) - Number(picks.has(a.id)) || a.name.localeCompare(b.name, 'vi'));
  const filled = assign.filter(Boolean).length;

  const setAssign = (a: Assign) => { setCustom(a); setSel(null); };
  const swap = (i: number, j: number) => { const a = [...assign]; [a[i], a[j]] = [a[j], a[i]]; setAssign(a); };
  const place = (i: number, id: string) => { const a = [...assign]; const f = a.indexOf(id); if (f >= 0) a[f] = a[i]; a[i] = id; setAssign(a); };
  const tap = (src: string) => {
    if (!sel) { setSel(src); return; }
    if (sel === src) { setSel(null); return; }
    const [k1, v1] = [sel.split(':')[0], sel.slice(sel.indexOf(':') + 1)], [k2, v2] = [src.split(':')[0], src.slice(src.indexOf(':') + 1)];
    if (k1 === 'slot' && k2 === 'slot') swap(+v1, +v2);
    else if (k1 === 'bench' && k2 === 'slot') place(+v2, v1);
    else if (k1 === 'slot' && k2 === 'bench') place(+v1, v2);
    else setSel(src);
  };
  const drop = (src: string, target: { slot?: number; bench?: boolean }) => {
    const k = src.split(':')[0], v = src.slice(src.indexOf(':') + 1);
    if (target.bench) { if (k === 'slot') { const a = [...assign]; a[+v] = null; setAssign(a); } return; }
    if (target.slot === undefined) return;
    if (k === 'slot') { if (+v !== target.slot) swap(+v, target.slot); } else place(target.slot, v);
  };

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
      for (const h of document.elementsFromPoint(ev.clientX, ev.clientY)) {
        const s = (h as HTMLElement).closest?.<HTMLElement>('[data-slot]');
        if (s) { drop(src, { slot: Number(s.dataset.slot) }); return; }
        if ((h as HTMLElement).closest?.('[data-benchzone]')) { drop(src, { bench: true }); return; }
      }
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up); window.addEventListener('pointercancel', up);
  };
  const keyTap = (src: string) => (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(src); } };

  if (data.matches.length === 0) return (<section><PageTitle title="Team of the Week" /><Empty>Chưa có trận đấu nào để chọn đội hình tiêu biểu.</Empty></section>);

  const weekLabel = week ? `${fmtDate(week).slice(0, 5)} – ${fmtDate(addDays(week, 6)).slice(0, 5)}` : '';

  return (
    <section>
      <PageTitle title="Team of the Week" />
      <div className="space-y-3 mb-5">
        <div className="flex items-center gap-2">
          <button className="btn btn-ghost !px-3" aria-label="Tuần trước" onClick={() => { setWk(addDays(week, -7)); setScope('week'); }}><ChevronLeft size={16} /></button>
          <div className="flex-1 text-center text-sm font-semibold">Tuần {weekLabel}<span className="block text-xs font-normal text-mist">{weekMatches.length ? `${weekMatches.length} trận trong tuần` : 'Tuần này chưa có trận'}</span></div>
          <button className="btn btn-ghost !px-3" aria-label="Tuần sau" onClick={() => { setWk(addDays(week, 7)); setScope('week'); }}><ChevronRight size={16} /></button>
        </div>
        {weekMatches.length > 1 && <Seg full value={scope} onChange={setScope} options={[{ id: 'week', label: 'Cả tuần' }, ...weekMatches.map((m, i) => ({ id: m.id, label: `Trận ${i + 1}` }))]} />}
        <div className="grid sm:grid-cols-[auto_1fr] gap-3">
          <Seg value={String(size)} onChange={v => { setUserSize(Number(v) as Size); setFid(''); }} options={[{ id: '5', label: 'Sân 5' }, { id: '7', label: 'Sân 7' }]} />
          <Seg full value={formation.id} onChange={setFid} options={FORMATIONS[size].map(f => ({ id: f.id, label: f.id }))} />
        </div>
        {custom && <button className="btn btn-ghost" onClick={() => setCustom(null)}><RotateCcw size={15} />Đặt lại đội hình tiêu biểu</button>}
      </div>

      {filled === 0 && <p className="mb-4 text-sm text-amber-200" role="status">Chưa có cầu thủ nào ra sân trong khoảng này. Hãy chọn tuần khác hoặc tự kéo cầu thủ từ ghế dự bị vào sân.</p>}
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
              const pk = picks.get(id);
              return (
                <div key={id} className="token-pos" style={{ left: `${slots[i].x}%`, top: `${slots[i].y}%` }} data-slot={i}>
                  <div data-src={`slot:${i}`} role="button" tabIndex={0} onKeyDown={keyTap(`slot:${i}`)} aria-label={`${p.name}, vị trí ${slots[i].code}`} className={`token ${sel === `slot:${i}` ? 'sel' : ''}`}>
                    <div className="token-avatar"><Avatar p={p} size={52} tier={infos.get(id)?.tier} /><span className="token-code">{slots[i].code}</span>{pk && <span className="token-rate">{pk.grade}</span>}</div>
                    <span className={`token-name ${fit < 0.6 ? 'off' : ''}`}>{shortName(p.name)}</span>
                  </div>
                </div>
              );
            })}
          </div>
          <p className="text-xs text-mist mt-2">Kéo cầu thủ để đổi chỗ, hoặc chạm một người rồi chạm người hay ghế dự bị cần thay. Kéo ra khỏi sân để đưa vào ghế dự bị.</p>
        </div>

        <div className="space-y-4 min-w-0">
          <div className="panel p-4 sm:p-5">
            <h2 className="font-extrabold text-xl mb-3">Đội hình {size} người · {formation.id}</h2>
            <ul className="divide-y divide-line/50">
              {assign.map((id, i) => {
                const p = pl(id); const pk = id ? picks.get(id) : undefined;
                return (
                  <li key={i}>
                    <button type="button" onClick={() => tap(`slot:${i}`)} className={`w-full min-h-12 py-1.5 flex items-center gap-3 text-left cursor-pointer rounded-lg px-1 transition-colors ${sel === `slot:${i}` ? 'bg-violet-500/20' : 'hover:bg-white/5'}`}>
                      <span className="w-11 shrink-0 text-center text-xs font-bold text-violet-200 bg-violet-500/15 border border-line rounded-md py-0.5">{slots[i].code}</span>
                      {p ? (<>
                        <Avatar p={p} size={32} tier={infos.get(p.id)?.tier} />
                        <span className="flex-1 min-w-0"><span className="block font-semibold break-words">{p.name}</span>
                          <span className="block text-xs text-mist">{pk ? `${pk.g} G · ${pk.a} A` : 'Không ra sân trong kỳ này'}</span></span>
                        {pk && <FormBadge grade={pk.grade} />}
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
                      <Avatar p={p} size={26} tier={infos.get(p.id)?.tier} /><span>{shortName(p.name)}</span>{picks.get(p.id) && <em>{picks.get(p.id)!.grade}</em>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
