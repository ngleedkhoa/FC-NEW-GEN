import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Crown } from 'lucide-react';
import { inRange, playerRows, today, type Data, type Row } from '../lib';
import { formFor } from '../form';
import { collect } from '../lineup';
import { Avatar, DateFilter, Empty, FormBadge, PageTitle, Seg } from './ui';
import { PlayerCard } from './PlayerCard';

type Key = 'goals' | 'assists' | 'ga' | 'played' | 'wins';
const cols: { k: Key; l: string }[] = [
  { k: 'played', l: 'Trận' }, { k: 'goals', l: 'Bàn thắng' }, { k: 'assists', l: 'Kiến tạo' }, { k: 'ga', l: 'B+KT' }, { k: 'wins', l: 'Thắng' },
];
type GKey = 'cs' | 'ga' | 'rate';
const gkCols: { k: GKey; l: string; dir: 'desc' | 'asc' }[] = [
  { k: 'cs', l: 'Sạch lưới', dir: 'desc' }, { k: 'ga', l: 'Bàn thua', dir: 'asc' }, { k: 'rate', l: 'Tỉ lệ thắng', dir: 'desc' },
];

export function Players({ data }: { data: Data }) {
  const [part, setPart] = useState<'players' | 'gk'>('players');
  const [type, setType] = useState<'all' | 'keo' | 'noibo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [sort, setSort] = useState<Key>('ga');
  const [gSort, setGSort] = useState<GKey>('cs');
  const [open, setOpen] = useState<string | null>(null);

  const ms = useMemo(() => data.matches.filter(m => (type === 'all' || (type === 'keo' ? m.type !== 'noibo' : m.type === 'noibo')) && inRange(m, from, to)), [data.matches, type, from, to]);
  const rows = useMemo(
    () => playerRows(data.players, ms).sort((a, b) => b[sort] - a[sort] || b.ga - a.ga || b.goals - a.goals || a.p.name.localeCompare(b.p.name, 'vi')),
    [data.players, ms, sort],
  );
  // phong độ luôn tính theo toàn bộ các trận gần đây, không phụ thuộc bộ lọc
  const forms = useMemo(() => new Map(data.players.map(p => [p.id, formFor(p.id, data.matches, p.formAdj || 0, today())])), [data.players, data.matches]);

  const gkRows = useMemo(() => {
    const st = collect(data.players, ms);
    const val = (id: string, k: GKey) => { const s = st.get(id)!; return k === 'cs' ? s.cs : k === 'ga' ? s.ga : s.p ? s.w / s.p : 0; };
    const dir = gkCols.find(c => c.k === gSort)!.dir;
    return data.players.filter(p => p.positions?.includes('GK')).map(p => ({ p, s: st.get(p.id)! })).sort((a, b) => {
      const d = dir === 'desc' ? val(b.p.id, gSort) - val(a.p.id, gSort) : val(a.p.id, gSort) - val(b.p.id, gSort);
      return d || val(b.p.id, 'cs') - val(a.p.id, 'cs') || b.s.p - a.s.p || a.p.name.localeCompare(b.p.name, 'vi');
    });
  }, [data.players, ms, gSort]);

  const top = (k: 'goals' | 'assists' | 'ga') => [...rows].sort((a, b) => b[k] - a[k] || a.played - b.played)[0];
  const cards: { t: string; k: 'goals' | 'assists' | 'ga'; r?: Row }[] = [
    { t: 'Vua phá lưới', k: 'goals', r: top('goals') }, { t: 'Vua kiến tạo', k: 'assists', r: top('assists') }, { t: 'Bàn thắng + kiến tạo', k: 'ga', r: top('ga') },
  ];

  const nameCell = (p: Row['p']) => (
    <button type="button" onClick={e => { e.stopPropagation(); setOpen(p.id); }} aria-label={`Xem hồ sơ ${p.name}`} className="flex items-center gap-3 min-w-0 min-h-11 text-left cursor-pointer w-full">
      <Avatar p={p} size={36} />
      <span className="min-w-0">
        <span className="block font-semibold break-words">{p.name}</span>
        {(p.number != null || !!p.positions?.length) && (
          <span className="flex flex-wrap items-center gap-1 mt-1">
            {p.number != null && <span className="tag bg-blue-500/20 text-blue-100 border-blue-400/40 !text-[.68rem]"><span>Số {p.number}</span></span>}
            {(p.positions || []).map(x => <span key={x} className="tag bg-violet-500/20 text-violet-100 border-violet-400/45 !text-[.68rem]"><span>{x}</span></span>)}
          </span>
        )}
      </span>
    </button>
  );
  const formCell = (id: string) => { const f = forms.get(id)!; return <FormBadge grade={f.grade} title={`${f.score} điểm`} />; };

  return (
    <section>
      <PageTitle title="Cầu thủ" />
      <div className="mb-4"><Seg full value={part} onChange={setPart} options={[{ id: 'players', label: 'Cầu thủ' }, { id: 'gk', label: 'Thủ môn' }]} /></div>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất cả' }, { id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội bộ' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>

      {part === 'players' && (data.players.length === 0 ? <Empty>Chưa có cầu thủ nào.</Empty> : (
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
              <table className="w-full text-sm min-w-[680px]">
                <caption className="sr-only">Bảng thống kê cầu thủ. Bấm vào một cầu thủ để xem hồ sơ.</caption>
                <thead>
                  <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20">
                    <th scope="col" className="text-left pl-4 pr-2 py-3 w-14">Hạng</th>
                    <th scope="col" className="text-left py-3 sticky-col">Cầu thủ</th>
                    <th scope="col" className="px-3 py-3 text-center">Phong độ</th>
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
                      <td className="py-2.5 sticky-col pr-3">{nameCell(r.p)}</td>
                      <td className="px-3 text-center">{formCell(r.p.id)}</td>
                      {cols.map(c => <td key={c.k} className={`px-3 text-center tabular-nums ${sort === c.k ? 'font-bold text-white' : 'text-mist'} ${c.k === 'ga' ? 'text-violet-200 font-bold' : ''}`}>{r[c.k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
          <p className="mt-3 text-xs text-mist">Phong độ S A B C D tính từ các trận trong 8 tuần gần nhất. Ít ra sân thì thấp hơn, mỗi tuần không ra sân bị trừ điểm, ra sân lại là hết bị trừ.</p>
        </>
      ))}

      {part === 'gk' && (gkRows.length === 0 ? <Empty>Chưa có thủ môn nào. Cầu thủ chọn vị trí GK ở mục Cá Nhân để hiện tại đây.</Empty> : (
        <div className="panel overflow-hidden">
          <div className="scroll-x">
            <table className="w-full text-sm min-w-[560px]">
              <caption className="sr-only">Bảng thống kê thủ môn. Bấm vào tiêu đề cột để sắp xếp.</caption>
              <thead>
                <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20">
                  <th scope="col" className="text-left pl-4 pr-2 py-3 w-14">Hạng</th>
                  <th scope="col" className="text-left py-3 sticky-col">Thủ môn</th>
                  <th scope="col" className="px-3 py-3 text-center">Phong độ</th>
                  <th scope="col" className="px-3 py-3 text-center">Trận</th>
                  {gkCols.map(c => (
                    <th key={c.k} scope="col" className="px-3 py-1 text-center">
                      <button onClick={() => setGSort(c.k)} aria-label={`Sắp xếp theo ${c.l}`} className={`inline-flex items-center gap-1 min-h-11 px-1 cursor-pointer hover:text-white transition-colors ${gSort === c.k ? 'text-violet-300' : ''}`}>
                        {c.l}{gSort === c.k && (c.dir === 'desc' ? <ArrowDown size={12} aria-hidden /> : <ArrowUp size={12} aria-hidden />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {gkRows.map(({ p, s }, i) => (
                  <tr key={p.id} onClick={() => setOpen(p.id)} className="border-b border-line/60 last:border-0 hover:bg-violet-500/10 transition-colors cursor-pointer">
                    <td className="pl-4 pr-2 py-2.5 text-mist font-semibold tabular-nums">{i + 1}</td>
                    <td className="py-2.5 sticky-col pr-3">{nameCell(p)}</td>
                    <td className="px-3 text-center">{formCell(p.id)}</td>
                    <td className="px-3 text-center tabular-nums text-mist">{s.p}</td>
                    <td className={`px-3 text-center tabular-nums ${gSort === 'cs' ? 'font-bold text-white' : 'text-mist'}`}>{s.cs}</td>
                    <td className={`px-3 text-center tabular-nums ${gSort === 'ga' ? 'font-bold text-white' : 'text-mist'}`}>{s.ga}</td>
                    <td className={`px-3 text-center tabular-nums ${gSort === 'rate' ? 'font-bold text-white' : 'text-mist'}`}>{s.p ? Math.round((s.w / s.p) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ))}
      {part === 'gk' && gkRows.length > 0 && <p className="mt-3 text-xs text-mist">Sạch lưới: số trận không thủng lưới. Bàn thua: số bàn đội thủng lưới khi thủ môn ra sân (ít nhất xếp trên).</p>}

      {(() => {
        const r = open ? (rows.find(x => x.p.id === open)) : undefined;
        return r ? <PlayerCard key={r.p.id} row={r} form={forms.get(r.p.id)!} matches={ms} players={data.players} onClose={() => setOpen(null)} /> : null;
      })()}
    </section>
  );
}
