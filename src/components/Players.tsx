import { PlayerStats } from './Tournament';
import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Crown } from 'lucide-react';
import { givenName, inRange, playerRows, type Data, type Row } from '../lib';
import { infoMap, GRADE_RANK } from '../rules';
import { collect } from '../lineup';
import { Avatar, DateFilter, Empty, FormBadge, Ovr, PageTitle, Seg } from './ui';
import { PlayerCard } from './PlayerCard';
import { FutCard } from './FutCard';

type Key = 'goals' | 'assists' | 'ga' | 'played' | 'wins';
const cols: { k: Key; l: string }[] = [
  { k: 'played', l: 'PL' }, { k: 'goals', l: 'G' }, { k: 'assists', l: 'A' }, { k: 'ga', l: 'G+A' }, { k: 'wins', l: 'Thắng' },
];
type GKey = 'cs' | 'ga' | 'rate';
const gkCols: { k: GKey; l: string; dir: 'desc' | 'asc' }[] = [
  { k: 'cs', l: 'Sạch lưới', dir: 'desc' }, { k: 'ga', l: 'Bàn thua', dir: 'asc' }, { k: 'rate', l: 'Tỉ lệ thắng', dir: 'desc' },
];

function ClubPlayers({ data }: { data: Data }) {
  const [part, setPart] = useState<'players' | 'gk'>('players');
  const [view, setView] = useState<'cards' | 'table'>('cards');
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
  // Overall và phong độ luôn tính theo toàn bộ các trận, không phụ thuộc bộ lọc
  const infos = useMemo(() => infoMap(data.players, data.matches), [data.players, data.matches]);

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
      <Avatar p={p} size={36} tier={infos.get(p.id)?.tier} />
      <span className="font-semibold whitespace-nowrap">{givenName(p.name)}</span>
    </button>
  );
  const formCell = (id: string) => <FormBadge grade={infos.get(id)!.form} />;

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

          <div className="mb-4"><Seg value={view} onChange={setView} options={[{ id: 'cards', label: 'Thẻ cầu thủ' }, { id: 'table', label: 'Bảng thống kê' }]} /></div>
          {view === 'cards' && (
            <ul className="grid grid-cols-2 lg:grid-cols-3 gap-3">
              {[...rows].sort((a, b) => infos.get(b.p.id)!.tier - infos.get(a.p.id)!.tier || GRADE_RANK[infos.get(b.p.id)!.form || 'D'] - GRADE_RANK[infos.get(a.p.id)!.form || 'D'] || b.ga - a.ga).map(r => (
                <li key={r.p.id} className="flex"><FutCard row={r} info={infos.get(r.p.id)!} onOpen={() => setOpen(r.p.id)} /></li>
              ))}
            </ul>
          )}
          {view === 'table' && <div className="panel overflow-hidden">
            <div className="scroll-x">
              <table className="w-full text-sm min-w-[600px]">
                <caption className="sr-only">Bảng thống kê cầu thủ. Bấm vào một cầu thủ để xem hồ sơ.</caption>
                <thead>
                  <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20 whitespace-nowrap">
                    <th scope="col" className="text-left pl-4 pr-2 py-3 w-14">Hạng</th>
                    <th scope="col" className="text-left pl-3 pr-3 py-3 sticky-col">Cầu thủ</th>
                    <th scope="col" className="px-3 py-3 text-center">Overall</th>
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
                      <td className="py-2.5 pl-3 pr-3 sticky-col">{nameCell(r.p)}</td>
                      <td className="px-3 text-center"><Ovr tier={infos.get(r.p.id)!.tier} className="text-2xl" /></td>
                      <td className="px-3 text-center">{formCell(r.p.id)}</td>
                      {cols.map(c => <td key={c.k} className={`px-3 text-center tabular-nums ${sort === c.k ? 'font-bold text-white' : 'text-mist'} ${c.k === 'ga' ? 'text-violet-200 font-bold' : ''}`}>{r[c.k]}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>}
        </>
      ))}

      {part === 'gk' && (gkRows.length === 0 ? <Empty>Chưa có thủ môn nào. Cầu thủ chọn vị trí GK ở mục Cá Nhân để hiện tại đây.</Empty> : (
        <div className="panel overflow-hidden">
          <div className="scroll-x">
            <table className="w-full text-sm min-w-[560px]">
              <caption className="sr-only">Bảng thống kê thủ môn. Bấm vào tiêu đề cột để sắp xếp.</caption>
              <thead>
                <tr className="text-xs text-mist font-semibold border-b border-line bg-black/20 whitespace-nowrap">
                  <th scope="col" className="text-left pl-4 pr-2 py-3 w-14">Hạng</th>
                  <th scope="col" className="text-left pl-3 pr-3 py-3 sticky-col">Thủ môn</th>
                  <th scope="col" className="px-3 py-3 text-center">Phong độ</th>
                  <th scope="col" className="px-3 py-3 text-center">PL</th>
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
                    <td className="py-2.5 pl-3 pr-3 sticky-col">{nameCell(p)}</td>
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
        return r ? <PlayerCard key={r.p.id} row={r} info={infos.get(r.p.id)!} infos={infos} matches={ms} players={data.players} onClose={() => setOpen(null)} /> : null;
      })()}
    </section>
  );
}

/** Bộ lọc Giải Đấu: "Tất cả trận CLB" hoặc số liệu cầu thủ CLB trong một giải */
export function Players({ data }: { data: Data }) {
  const [sel, setSel] = useState('');
  const t = data.tournaments.find(x => x.id === sel);
  const filter = data.tournaments.length > 0 && (
    <label className="block mb-4">
      <span className="label">Giải đấu</span>
      <select className="field" value={t ? sel : ''} onChange={e => setSel(e.target.value)}>
        <option value="">Tất cả trận của CLB</option>
        {data.tournaments.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
      </select>
    </label>
  );
  if (!t) return <>{filter}<ClubPlayers data={data} /></>;
  return (
    <section>
      <PageTitle title="Cầu thủ" />
      {filter}
      <div className="space-y-4"><PlayerStats t={t} clubOnly /></div>
    </section>
  );
}
