import { useMemo, useState } from 'react';
import { ArrowDown, Crown } from 'lucide-react';
import { inRange, playerRows, type Data, type Row } from '../lib';
import { Avatar, DateFilter, Empty, PageTitle, Seg } from './ui';

type Key = 'goals' | 'assists' | 'ga' | 'played' | 'wins';
const cols: { k: Key; l: string }[] = [
  { k: 'played', l: 'Trận' }, { k: 'goals', l: 'Bàn thắng' }, { k: 'assists', l: 'Kiến tạo' }, { k: 'ga', l: 'B+KT' }, { k: 'wins', l: 'Thắng' },
];

export function Players({ data }: { data: Data }) {
  const [type, setType] = useState<'all' | 'keo' | 'noibo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<Key>('ga');
  const rows = useMemo(() => {
    const ms = data.matches.filter(m => (type === 'all' || (type === 'keo' ? m.type !== 'noibo' : m.type === 'noibo')) && inRange(m, from, to));
    return playerRows(data.players, ms).sort((a, b) => b[sort] - a[sort] || b.ga - a.ga || b.goals - a.goals || a.p.name.localeCompare(b.p.name));
  }, [data, type, from, to, sort]);
  const top = (k: 'goals' | 'assists' | 'ga') => [...rows].sort((a, b) => b[k] - a[k] || a.played - b.played)[0];
  const cards: { t: string; k: 'goals' | 'assists' | 'ga'; r?: Row }[] = [
    { t: 'Vua phá lưới', k: 'goals', r: top('goals') }, { t: 'Vua kiến tạo', k: 'assists', r: top('assists') }, { t: 'Bàn thắng + Kiến tạo', k: 'ga', r: top('ga') },
  ];

  return (
    <section>
      <PageTitle eyebrow="Thống kê cá nhân" title="Cầu Thủ" />
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất cả' }, { id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội bộ' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {data.players.length === 0 ? <Empty>Chưa có cầu thủ nào. Admin sẽ thêm cầu thủ sớm!</Empty> : (
        <>
          <div className="grid sm:grid-cols-3 gap-4 mb-6">
            {cards.map(c => (
              <div key={c.t} className="block3d p-4 flex items-center gap-3.5">
                <div className="relative">
                  <Avatar p={c.r?.p} size={52} />
                  {c.r && c.r[c.k] > 0 && <Crown size={15} className="absolute -top-2 -right-1 text-amber-300 fill-amber-300/30" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="eyebrow">{c.t}</div>
                  <div className="font-bold truncate">{c.r && c.r[c.k] > 0 ? c.r.p.name : '—'}</div>
                </div>
                <div className="score text-5xl">{c.r?.[c.k] || 0}</div>
              </div>
            ))}
          </div>
          <div className="panel overflow-hidden">
            <div className="scroll-x">
              <table className="w-full text-sm min-w-[600px]">
                <thead>
                  <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20">
                    <th className="text-left px-4 py-3 w-10">#</th><th className="text-left py-3 sticky-col">Cầu thủ</th>
                    {cols.map(c => (
                      <th key={c.k} className="px-3 py-3 text-center">
                        <button onClick={() => setSort(c.k)} className={`inline-flex items-center gap-1 min-h-11 px-1 cursor-pointer hover:text-white ${sort === c.k ? 'text-violet-300' : ''}`}>
                          {c.l}{sort === c.k && <ArrowDown size={12} />}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.p.id} className="border-b border-line/60 last:border-0 hover:bg-violet-500/10 transition-colors">
                      <td className="px-4 py-2.5 text-mist font-display text-lg">{i + 1}</td>
                      <td className="py-2.5 sticky-col pr-3"><div className="flex items-center gap-3 min-w-0"><Avatar p={r.p} size={36} /><div className="min-w-0"><div className="font-semibold break-words">{r.p.name}</div>{(r.p.number != null || !!r.p.positions?.length) && <div className="flex flex-wrap items-center gap-1 mt-1">{r.p.number != null && <span className="score !text-base !text-shadow-none px-1.5 rounded bg-blue-500/20 text-blue-200 border border-line">#{r.p.number}</span>}{(r.p.positions || []).map(x => <span key={x} className="text-[.62rem] font-bold px-1.5 rounded bg-violet-500/20 text-violet-200 border border-line">{x}</span>)}</div>}</div></div></td>
                      {cols.map(c => <td key={c.k} className={`px-3 text-center tabular-nums ${sort === c.k ? 'font-bold text-white' : 'text-mist'} ${c.k === 'ga' ? 'text-violet-200 font-bold' : ''}`}>{r[c.k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
