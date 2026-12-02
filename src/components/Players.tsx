import { useMemo, useState } from 'react';
import { ArrowDown, Crown } from 'lucide-react';
import { inRange, playerRows, type Data, type Row } from '../lib';
import { Avatar, DateFilter, Empty, PageTitle, Seg } from './ui';

type Key = 'goals' | 'assists' | 'ga' | 'played' | 'wins';
const cols: { k: Key; l: string }[] = [
  { k: 'played', l: 'Trận' }, { k: 'goals', l: 'Bàn thắng' }, { k: 'assists', l: 'Kiến tạo' }, { k: 'ga', l: 'B+KT' }, { k: 'wins', l: 'Thắng' },
];

export function Players({ data }: { data: Data }) {
  const [type, setType] = useState<'all' | 'noibo' | 'keo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<Key>('ga');
  const rows = useMemo(() => {
    const ms = data.matches.filter(m => (type === 'all' || m.type === type) && inRange(m, from, to));
    return playerRows(data.players, ms).sort((a, b) => b[sort] - a[sort] || b.ga - a.ga || b.goals - a.goals || a.p.name.localeCompare(b.p.name));
  }, [data, type, from, to, sort]);
  const top = (k: 'goals' | 'assists' | 'ga') => [...rows].sort((a, b) => b[k] - a[k] || a.played - b.played)[0];
  const cards: { t: string; k: 'goals' | 'assists' | 'ga'; r?: Row }[] = [
    { t: 'Vua phá lưới', k: 'goals', r: top('goals') }, { t: 'Vua kiến tạo', k: 'assists', r: top('assists') }, { t: 'Bàn thắng + Kiến tạo', k: 'ga', r: top('ga') },
  ];

  return (
    <section>
      <PageTitle eyebrow="Thống kê cá nhân" title="Cầu Thủ" />
      <div data-enter="2" className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất Cả' }, { id: 'noibo', label: 'Nội Bộ' }, { id: 'keo', label: 'Kèo' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {data.players.length === 0 ? <Empty>Chưa có cầu thủ nào. Admin sẽ thêm cầu thủ sớm!</Empty> : (
        <>
          <div data-enter="3" className="grid sm:grid-cols-3 gap-3 mb-5">
            {cards.map(c => (
              <div key={c.t} className="panel lift p-4 flex items-center gap-3.5">
                <div className="relative">
                  <Avatar p={c.r?.p} size={52} />
                  {c.r && c.r[c.k] > 0 && <Crown size={15} className="absolute -top-2 -right-1 text-amber-300 fill-amber-300/30" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="eyebrow !text-[.65rem]">{c.t}</div>
                  <div className="font-bold truncate">{c.r && c.r[c.k] > 0 ? c.r.p.name : '—'}</div>
                </div>
                <div className="score text-5xl">{c.r?.[c.k] || 0}</div>
              </div>
            ))}
          </div>
          <div className="panel overflow-hidden">
            <div className="scroll-x">
              <table className="w-full text-sm min-w-[560px]">
                <thead>
                  <tr className="text-[11px] uppercase tracking-wider text-mist border-b border-line bg-black/20">
                    <th className="text-left px-4 py-3 w-10">#</th><th className="text-left py-3">Cầu thủ</th>
                    {cols.map(c => (
                      <th key={c.k} className="px-3 py-3 text-center">
                        <button onClick={() => setSort(c.k)} className={`inline-flex items-center gap-1 uppercase cursor-pointer hover:text-white ${sort === c.k ? 'text-violet-300' : ''}`}>
                          {c.l}{sort === c.k && <ArrowDown size={12} />}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={r.p.id} className="border-b border-line/60 last:border-0 hover:bg-violet-500/10 transition">
                      <td className="px-4 py-2.5 text-mist font-display text-lg">{i + 1}</td>
                      <td className="py-2.5"><div className="flex items-center gap-3"><Avatar p={r.p} size={34} /><span className="font-semibold">{r.p.name}</span></div></td>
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
