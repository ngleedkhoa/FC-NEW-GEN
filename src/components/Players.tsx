import { useMemo, useState } from 'react';
import { ArrowDown, Crown } from 'lucide-react';
import { inRange, playerRows, type Data, type Row } from '../lib';
import { Avatar, DateFilter, Empty, PageTitle, Seg } from './ui';
import { PlayerCard } from './PlayerCard';

type Key = 'goals' | 'assists' | 'ga' | 'played' | 'wins';
const cols: { k: Key; l: string }[] = [
  { k: 'played', l: 'Trận' }, { k: 'goals', l: 'Bàn thắng' }, { k: 'assists', l: 'Kiến tạo' }, { k: 'ga', l: 'B+KT' }, { k: 'wins', l: 'Thắng' },
];

export function Players({ data }: { data: Data }) {
  const [type, setType] = useState<'all' | 'keo' | 'noibo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<Key>('ga');
  const [open, setOpen] = useState<string | null>(null);

  const ms = useMemo(() => data.matches.filter(m => (type === 'all' || (type === 'keo' ? m.type !== 'noibo' : m.type === 'noibo')) && inRange(m, from, to)), [data.matches, type, from, to]);
  const rows = useMemo(
    () => playerRows(data.players, ms).sort((a, b) => b[sort] - a[sort] || b.ga - a.ga || b.goals - a.goals || a.p.name.localeCompare(b.p.name, 'vi')),
    [data.players, ms, sort],
  );
  const top = (k: 'goals' | 'assists' | 'ga') => [...rows].sort((a, b) => b[k] - a[k] || a.played - b.played)[0];
  const cards: { t: string; k: 'goals' | 'assists' | 'ga'; r?: Row }[] = [
    { t: 'Vua phá lưới', k: 'goals', r: top('goals') }, { t: 'Vua kiến tạo', k: 'assists', r: top('assists') }, { t: 'Bàn thắng + kiến tạo', k: 'ga', r: top('ga') },
  ];
  const sel = rows.find(r => r.p.id === open);

  return (
    <section>
      <PageTitle title="Cầu thủ" />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất cả' }, { id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội bộ' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {data.players.length === 0 ? <Empty>Chưa có cầu thủ nào.</Empty> : (
        <>
          <ul className="grid sm:grid-cols-3 gap-3 mb-5">
            {cards.map(c => {
              const has = c.r && c.r[c.k] > 0;
              return (
                <li key={c.t}>
                  <button type="button" disabled={!has} onClick={() => c.r && setOpen(c.r.p.id)} className="block3d w-full p-4 flex items-center gap-3.5 text-left cursor-pointer disabled:cursor-default">
                    <span className="relative shrink-0"><Avatar p={c.r?.p} size={50} />{has && <Crown size={15} aria-hidden className="absolute -top-2 -right-1 text-amber-300 fill-amber-300/30" />}</span>
                    <span className="min-w-0 flex-1"><span className="block text-sm text-violet-100/90">{c.t}</span><span className="block font-bold break-words">{has ? c.r!.p.name : '—'}</span></span>
                    <span className="score text-4xl">{c.r?.[c.k] || 0}</span>
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="panel overflow-hidden">
            <div className="scroll-x">
              <table className="w-full text-sm min-w-[600px]">
                <caption className="sr-only">Bảng thống kê cầu thủ. Bấm vào một cầu thủ để xem hồ sơ.</caption>
                <thead>
                  <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20">
                    <th scope="col" className="text-left pl-4 pr-2 py-3 w-14">Hạng</th>
                    <th scope="col" className="text-left py-3 sticky-col">Cầu thủ</th>
                    {cols.map(c => (
                      <th key={c.k} scope="col" className="px-3 py-1 text-center">
                        <button onClick={() => setSort(c.k)} aria-label={`Sắp xếp theo ${c.l}`} className={`inline-flex items-center gap-1 min-h-11 px-1 cursor-pointer hover:text-white transition-colors ${sort === c.k ? 'text-violet-300' : ''}`}>
                          {c.l}{sort === c.k && <ArrowDown size={12} aria-hidden />}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.p.id} onClick={() => setOpen(r.p.id)} className="border-b border-line/60 last:border-0 hover:bg-violet-500/10 transition-colors cursor-pointer">
                      <td className="pl-4 pr-2 py-2.5 text-mist font-semibold tabular-nums">{i + 1}</td>
                      <td className="py-2.5 sticky-col pr-3">
                        <button type="button" onClick={e => { e.stopPropagation(); setOpen(r.p.id); }} aria-label={`Xem hồ sơ ${r.p.name}`} className="flex items-center gap-3 min-w-0 min-h-11 text-left cursor-pointer w-full">
                          <Avatar p={r.p} size={36} />
                          <span className="min-w-0">
                            <span className="block font-semibold break-words">{r.p.name}</span>
                            {(r.p.number != null || !!r.p.positions?.length) && (
                              <span className="flex flex-wrap items-center gap-1 mt-1">
                                {r.p.number != null && <span className="tag bg-blue-500/20 text-blue-100 border-blue-400/40 !text-[.68rem]"><span>Số {r.p.number}</span></span>}
                                {(r.p.positions || []).map(x => <span key={x} className="tag bg-violet-500/20 text-violet-100 border-violet-400/45 !text-[.68rem]"><span>{x}</span></span>)}
                              </span>
                            )}
                          </span>
                        </button>
                      </td>
                      {cols.map(c => <td key={c.k} className={`px-3 text-center tabular-nums ${sort === c.k ? 'font-bold text-white' : 'text-mist'} ${c.k === 'ga' ? 'text-violet-200 font-bold' : ''}`}>{r[c.k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
      {sel && <PlayerCard key={sel.p.id} row={sel} matches={ms} players={data.players} onClose={() => setOpen(null)} />}
    </section>
  );
}
