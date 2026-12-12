import { useEffect, useRef, type ReactNode } from 'react';
import { X } from 'lucide-react';
import { topMates } from '../lineup';
import type { Info } from '../rules';
import type { Match, Player, Row } from '../lib';
import { Avatar, FormBadge, Ovr } from './ui';

/** Thẻ cầu thủ: nổi lên và xoay vào. Thống kê bên trái, avatar có khung theo hạng bên phải. */
export function PlayerCard({ row, info, matches, players, infos, onClose, period, action }: { row: Row; info: Info; matches: Match[]; players: Player[]; infos: Map<string, Info>; onClose: () => void; period?: string; action?: ReactNode }) {
  const { p } = row;
  const tilt = useRef<HTMLDivElement>(null);
  const mates = topMates(p.id, matches).slice(0, 3);
  const mate = (id: string) => players.find(x => x.id === id);
  const total = row.wins + row.draws + row.losses;

  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => { document.body.style.overflow = prev; window.removeEventListener('keydown', key); };
  }, [onClose]);

  const move = (e: React.PointerEvent) => {
    if (e.pointerType !== 'mouse' || !tilt.current) return;
    const r = tilt.current.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    tilt.current.style.transform = `rotateY(${x * 7}deg) rotateX(${-y * 7}deg)`;
  };
  const leave = () => { if (tilt.current) tilt.current.style.transform = ''; };
  const stats = [['PL', row.played], ['G', row.goals], ['A', row.assists], ['G+A', row.ga]] as const;

  return (
    <div data-noswipe role="dialog" aria-modal="true" aria-label={`Hồ sơ ${p.name}`} className="pc-backdrop fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-black/80" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className="min-h-full grid place-items-center p-4" onMouseDown={e => e.target === e.currentTarget && onClose()}>
        <div className="pc-stage w-full max-w-xl">
          <div className={`pc-card fut t${info.tier} panel-solid relative overflow-hidden !gap-0 !p-0 cursor-default`}>
            <button onClick={onClose} aria-label="Đóng hồ sơ" className="absolute right-2 top-2 z-10 w-11 h-11 grid place-items-center rounded-lg hover:bg-white/10 cursor-pointer transition-colors"><X size={18} /></button>
            <div ref={tilt} onPointerMove={move} onPointerLeave={leave} className="pc-tilt p-5 sm:p-7">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-4 sm:gap-6 items-center">
                <div className="min-w-0 pr-8">
                  <div className="flex items-end gap-3">
                    <Ovr tier={info.tier} className="text-6xl sm:text-7xl" />
                    <div className="pb-1.5 space-y-1">
                      <div className="text-xs text-mist whitespace-nowrap">{period ? 'Phong độ tháng' : 'Phong độ hiện tại'}</div>
                      <FormBadge grade={info.form} />
                    </div>
                  </div>
                  <h2 className="font-extrabold text-2xl sm:text-3xl leading-tight break-words mt-3">{p.name}</h2>
                  <div className="flex flex-wrap items-center gap-1.5 mt-2">
                    {p.number != null && <span className="tag bg-blue-500/20 text-blue-100 border-blue-400/40"><span>Số {p.number}</span></span>}
                    {(p.positions || []).slice(0, 3).map(x => <span key={x} className="tag bg-violet-500/20 text-violet-100 border-violet-400/45"><span>{x}</span></span>)}
                    {p.number == null && !p.positions?.length && <span className="text-xs text-mist">Chưa chọn số áo và vị trí</span>}
                  </div>
                  {period && <p className="mt-4 -mb-3 text-xs font-semibold text-violet-200 whitespace-nowrap">Thống kê {period}</p>}
                  <dl className="grid grid-cols-4 gap-2 mt-5">
                    {stats.map(([l, v], i) => (
                      <div key={l} className="pc-stat fut-stat" style={{ ['--i' as any]: i }}>
                        <dd className="score text-3xl sm:text-4xl">{v}</dd>
                        <dt className="text-xs font-semibold text-mist mt-0.5">{l}</dt>
                      </div>
                    ))}
                  </dl>
                </div>
                <div className="pc-photo">
                  <Avatar p={p} size={96} tier={info.tier} animate />
                  <span className="pc-num" aria-hidden>{p.number ?? ''}</span>
                </div>
              </div>

              {total > 0 && (
                <div className="mt-5" aria-label={`Thắng ${row.wins}, hòa ${row.draws}, thua ${row.losses}`}>
                  <div className="flex h-2 rounded-full overflow-hidden bg-black/40">
                    <span style={{ width: `${(row.wins / total) * 100}%` }} className="bg-emerald-400 transition-all duration-700" />
                    <span style={{ width: `${(row.draws / total) * 100}%` }} className="bg-slate-400 transition-all duration-700" />
                    <span style={{ width: `${(row.losses / total) * 100}%` }} className="bg-rose-400 transition-all duration-700" />
                  </div>
                  <p className="mt-1.5 text-xs text-mist">Thắng {row.wins} · Hòa {row.draws} · Thua {row.losses}</p>
                </div>
              )}

              <div className="mt-5 pt-4 border-t border-line">
                <h3 className="text-sm font-bold text-violet-200 mb-3">Đồng đội chơi cùng nhiều nhất</h3>
                {mates.length === 0 ? <p className="text-sm text-mist">Chưa có dữ liệu trong {period || 'bộ lọc hiện tại'}.</p> : (
                  <ul className="space-y-2">
                    {mates.map((m, i) => (
                      <li key={m.id} className="flex items-center gap-3 min-w-0">
                        <Avatar p={mate(m.id)} size={i === 0 ? 40 : 32} tier={infos.get(m.id)?.tier} />
                        <span className={`flex-1 min-w-0 break-words ${i === 0 ? 'font-bold' : 'text-sm text-white/85'}`}>{mate(m.id)?.name}</span>
                        <span className="shrink-0 text-sm text-mist">{m.n} trận</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              {action && <div className="mt-5">{action}</div>}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
