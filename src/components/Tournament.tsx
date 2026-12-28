import { Fragment, useState, type ReactNode } from 'react';
import { fixtureHeading, FORMATS, playerStats, teamStats, GROUP_NAMES, koName, refLabel, standingsOf, stageOrder, teamName, teamOf, winnerOf, type Fixture, type Tournament } from '../tournament';
import { type Data } from '../lib';
import { Empty, PageTitle, Seg } from './ui';

/** Logo của đội (nếu chưa có thì hiện chữ viết tắt) */
export function TeamLogo({ t, id, size = 28 }: { t: Tournament; id: string | null; size?: number }) {
  const team = t.teams.find(x => x.id === id);
  const box = { width: size, height: size };
  if (team?.logo) return <img src={`/api/img/tt/${team.id}?v=${team.logo}`} alt="" style={box} className="shrink-0 object-contain" loading="lazy" />;
  const ini = (team?.name || '?').split(/\s+/).slice(-2).map(w => w[0]).join('').toUpperCase().slice(0, 2);
  return <span style={{ ...box, fontSize: Math.max(9, size * 0.36) }} className="shrink-0 rounded-full bg-violet-500/20 border border-line grid place-items-center font-extrabold text-violet-200" aria-hidden>{ini}</span>;
}

type View = 'results' | 'teams' | 'table' | 'bracket' | 'fixtures' | 'stats';
const VIEW_LABEL: Record<View, string> = { table: 'Bảng xếp hạng', bracket: 'Sơ đồ', fixtures: 'Lịch thi đấu', stats: 'Thống kê', results: 'Kết quả', teams: 'Đội bóng' };

export function Tournaments({ data }: { data: Data }) {
  const list = data.tournaments;
  const [sel, setSel] = useState('');
  const [view, setView] = useState<View>('results');
  const t = list.find(x => x.id === sel) ?? list[0];
  if (!t) return <section><PageTitle title="Giải đấu" /><Empty>Chưa có giải đấu nào.</Empty></section>;
  const views: View[] = t.format === 'league' ? ['table', 'fixtures'] : t.format === 'knockout' ? ['bracket', 'fixtures'] : ['table', 'bracket', 'fixtures'];
  views.unshift('results');
  views.push('teams', 'stats');
  const v = views.includes(view) ? view : views[0];
  const fmt = FORMATS.find(x => x.id === t.format);

  return (
    <section>
      <PageTitle title="Giải đấu" />
      <div className="space-y-5">
        {list.length > 1 && (
          <label className="block">
            <span className="sr-only">Chọn giải đấu</span>
            <select className="field" value={t.id} onChange={e => setSel(e.target.value)}>
              {list.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
        )}
        <div className="panel p-5 sm:p-6">
          <h2 className="font-extrabold text-2xl text-white break-words">{t.name}</h2>
          <p className="text-sm text-mist mt-1">{fmt?.label} · {t.teams.length} đội{t.format === 'group_ko' ? ` · ${t.groups} bảng` : ''}</p>
          <p className="text-xs text-mist mt-3 leading-relaxed">{fmt?.hint}</p>
          <p className="text-xs text-mist mt-2 leading-relaxed">Xếp hạng khi bằng điểm: hiệu số bàn thắng – bàn thua, tổng bàn thắng ghi được, kết quả đối đầu trực tiếp, cuối cùng là đá luân lưu.</p>
        </div>
        {t.fixtures.length === 0 ? <><Empty>Giải chưa có lịch thi đấu.</Empty><TeamCards t={t} /></> : (
          <>
            <Seg value={v} onChange={setView} options={views.map(id => ({ id, label: VIEW_LABEL[id] }))} />
            {v === 'table' && <Tables t={t} />}
            {v === 'bracket' && <Bracket t={t} />}
            {v === 'fixtures' && <Fixtures t={t} />}
            {v === 'results' && <Fixtures t={t} playedOnly />}
            {v === 'teams' && <TeamCards t={t} />}
            {v === 'stats' && <div className="space-y-4"><PlayerStats t={t} /><TeamStats t={t} /></div>}
          </>
        )}
      </div>
    </section>
  );
}

function StatTable({ title, head, rows, empty }: { title: string; head: string[]; rows: { key: string; name: ReactNode; values: (string | number)[] }[]; empty: string }) {
  return (
    <div className="panel overflow-hidden">
      <div className="px-4 py-3 border-b border-line font-extrabold">{title}</div>
      {rows.length === 0 ? <p className="px-4 py-6 text-sm text-mist text-center">{empty}</p> : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-xs text-mist bg-black/20 whitespace-nowrap">
                <th scope="col" className="py-2 pl-3 text-left">{head[0]}</th>
                {head.slice(1).map(h => <th key={h} scope="col" className="py-2 px-2 text-center">{h}</th>)}
              </tr>
            </thead>
            <tbody>
              {rows.map(r => (
                <tr key={r.key} className="border-t border-line/60">
                  <td className="py-2.5 pl-3 pr-2 whitespace-nowrap">{r.name}</td>
                  {r.values.map((v, i) => <td key={i} className="px-2 text-center tabular-nums whitespace-nowrap">{v}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

/** Vua phá lưới, vua kiến tạo và bảng số liệu cầu thủ. clubOnly: chỉ cầu thủ của CLB (dùng ở tab Cầu thủ) */
export function PlayerStats({ t, clubOnly }: { t: Tournament; clubOnly?: boolean }) {
  const all = playerStats(t).filter(p => !clubOnly || p.playerId);
  const leader = (label: string, key: 'goals' | 'assists') => {
    const max = Math.max(0, ...all.map(p => p[key]));
    const top = max ? all.filter(p => p[key] === max) : [];
    return (
      <div className="panel p-4">
        <div className="text-xs text-mist">{label}</div>
        <div className="flex items-end justify-between gap-2 mt-1">
          <div className="font-extrabold min-w-0 break-words">{top.map(p => p.name).join(', ') || '—'}</div>
          <div className="text-3xl font-extrabold tabular-nums text-violet-200">{max}</div>
        </div>
      </div>
    );
  };
  const rows = [...all].sort((a, b) => b.goals - a.goals || b.assists - a.assists || a.name.localeCompare(b.name, 'vi')).map(p => ({
    key: p.id,
    name: <div className="flex items-center gap-2 min-w-0"><TeamLogo t={t} id={p.teamId} size={20} /><span className="font-semibold">{p.name}</span></div>,
    values: [p.goals, p.assists, p.goals + p.assists, p.yellow, p.red],
  }));
  return (
    <>
      <div className="grid gap-3 sm:grid-cols-2">{leader('Vua phá lưới', 'goals')}{leader('Vua kiến tạo', 'assists')}</div>
      <StatTable title="Cầu thủ" head={['Tên', 'Bàn', 'KT', 'B+KT', 'Vàng', 'Đỏ']} rows={rows} empty="Chưa có cầu thủ nào trong giải." />
    </>
  );
}

function TeamStats({ t }: { t: Tournament }) {
  const rows = teamStats(t).map(s => ({
    key: s.id,
    name: <div className="flex items-center gap-2 min-w-0"><TeamLogo t={t} id={s.id} size={20} /><span className="font-semibold">{teamName(t, s.id)}</span></div>,
    values: [s.pl, `${s.w}-${s.d}-${s.l}`, s.gf, s.ga, s.gf > s.ga ? `+${s.gf - s.ga}` : s.gf - s.ga, s.yellow, s.red],
  }));
  return <StatTable title="Cả đội" head={['Đội', 'Trận', 'T-H-B', 'Ghi', 'Thủng', 'HS', 'Vàng', 'Đỏ']} rows={rows} empty="Chưa có đội." />;
}

function Tables({ t }: { t: Tournament }) {
  const groups: (string | null)[] = t.format === 'group_ko' ? GROUP_NAMES.slice(0, t.groups) : [null];
  const qualify = t.format === 'group_ko' ? 2 : 1;
  return (
    <div className="mx-auto w-full max-w-5xl space-y-5">
      {groups.map(g => {
        const rows = standingsOf(t, g);
        return (
          <div key={g ?? 'all'} className="panel overflow-hidden">
            <div className="px-4 py-3 lg:py-4 border-b border-line font-extrabold text-center lg:text-xl">{g ? `Bảng ${g}` : 'Bảng xếp hạng'}</div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm lg:text-lg min-w-[400px] lg:[&_td]:py-4 lg:[&_th]:py-3 lg:[&_th]:text-sm lg:[&_th:nth-child(n+3)]:w-20">
                <thead>
                  <tr className="text-xs text-mist bg-black/20 whitespace-nowrap">
                    <th scope="col" className="py-2 pl-3 text-left w-9">#</th>
                    <th scope="col" className="py-2 text-left">Đội</th>
                    <th scope="col" className="py-2 text-center" title="Số trận">Tr</th>
                    <th scope="col" className="py-2 text-center" title="Thắng">T</th>
                    <th scope="col" className="py-2 text-center" title="Hòa">H</th>
                    <th scope="col" className="py-2 text-center" title="Thua">B</th>
                    <th scope="col" className="py-2 text-center" title="Hiệu số">HS</th>
                    <th scope="col" className="py-2 pr-3 text-center" title="Điểm">Đ</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 && <tr><td colSpan={8} className="py-6 text-center text-mist">Chưa có đội</td></tr>}
                  {rows.map(r => (
                    <tr key={r.id} className="border-t border-line/60">
                      <td className={`pl-3 py-2.5 font-bold tabular-nums ${r.pos <= qualify ? 'text-emerald-300' : 'text-mist'}`}>{r.pos}</td>
                      <td className="py-2.5 pr-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="contents lg:hidden"><TeamLogo t={t} id={r.id} size={24} /></span>
                          <span className="hidden lg:contents"><TeamLogo t={t} id={r.id} size={40} /></span>
                          <span className="font-semibold truncate">{teamName(t, r.id)}</span>
                          {r.tieKey && <span className="shrink-0 text-[.62rem] px-1.5 py-0.5 rounded bg-amber-400/15 text-amber-200 border border-amber-300/40 whitespace-nowrap">Chờ đá pen</span>}
                        </div>
                      </td>
                      <td className="text-center tabular-nums">{r.pl}</td>
                      <td className="text-center tabular-nums">{r.w}</td>
                      <td className="text-center tabular-nums">{r.d}</td>
                      <td className="text-center tabular-nums">{r.l}</td>
                      <td className="text-center tabular-nums">{r.gd > 0 ? `+${r.gd}` : r.gd}</td>
                      <td className="pr-3 text-center font-extrabold tabular-nums text-violet-200">{r.pts}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {t.format === 'group_ko' && <p className="px-4 py-2 text-[.7rem] text-mist border-t border-line/60">Số màu xanh lá là 2 đội đi tiếp vào vòng loại trực tiếp.</p>}
          </div>
        );
      })}
    </div>
  );
}

function TeamSide({ t, slot, name, align }: { t: Tournament; slot: string | null; name: string | null; align: 'left' | 'right' }) {
  const isTeam = name !== null;
  return (
    <div className={`flex items-center gap-2 min-w-0 flex-1 ${align === 'right' ? 'flex-row-reverse text-right' : ''}`}>
      {isTeam ? <TeamLogo t={t} id={name} size={26} /> : <span className="w-[26px] h-[26px] shrink-0 rounded-full border border-dashed border-line" aria-hidden />}
      <span className={`text-sm font-semibold truncate ${isTeam ? '' : 'text-mist italic'}`}>{isTeam ? teamName(t, name) : refLabel(t, slot)}</span>
    </div>
  );
}

export function FixtureCard({ t, f, compact }: { t: Tournament; f: Fixture; compact?: boolean }) {
  const h = teamOf(t, f.home), a = teamOf(t, f.away);
  const played = f.hs !== null && f.as !== null;
  const bye = f.home === null || f.away === null;
  const w = f.stage === 'ko' && played ? winnerOf(t, f.id) : null;
  if (compact) {
    // sơ đồ: mỗi đội một dòng, tỉ số bên phải, tên dài vẫn đủ chỗ
    const line = (id: string | null, slot: string | null, sc: number | null) => (
      <div className="flex items-center gap-2 min-w-0">
        {id ? <TeamLogo t={t} id={id} size={22} /> : <span className="w-[22px] h-[22px] shrink-0 rounded-full border border-dashed border-line" aria-hidden />}
        <span className={`flex-1 min-w-0 truncate text-sm font-semibold ${id ? '' : 'italic text-mist'}`}>{id ? teamName(t, id) : refLabel(t, slot)}</span>
        {played && <span className={`tabular-nums font-extrabold ${w === id ? 'text-emerald-300' : ''}`}>{sc}</span>}
      </div>
    );
    return (
      <div className="panel px-3 py-2.5 space-y-2">
        {line(h, f.home, f.hs)}
        {line(a, f.away, f.as)}
        {f.stage === 'ko' && f.pen && played && <p className="text-[.7rem] text-amber-200">Thắng luân lưu: {teamName(t, w)}</p>}
        {bye && !played && <p className="text-[.7rem] text-mist">Miễn đấu vòng này</p>}
      </div>
    );
  }
  return (
    <div className={`panel px-3 py-3 ${compact ? '' : 'sm:px-4'}`}>
      <div className="flex items-center gap-2">
        <TeamSide t={t} slot={f.home} name={h} align="right" />
        <div className="shrink-0 min-w-[3.25rem] text-center font-extrabold tabular-nums text-lg">
          {played ? <>{f.hs}<span className="text-mist mx-1">–</span>{f.as}</> : <span className="text-mist text-sm font-semibold">{bye ? 'Miễn' : 'vs'}</span>}
        </div>
        <TeamSide t={t} slot={f.away} name={a} align="left" />
      </div>
      {f.stage === 'ko' && f.pen && played && <p className="text-center text-[.7rem] text-amber-200 mt-1.5">Thắng luân lưu: {teamName(t, w)}</p>}
    </div>
  );
}

function Fixtures({ t, playedOnly }: { t: Tournament; playedOnly?: boolean }) {
  const fs = t.fixtures.filter(f => !playedOnly || (f.hs !== null && f.as !== null)).sort((a, b) => stageOrder(a) - stageOrder(b) || (a.group ?? '').localeCompare(b.group ?? '') || a.round - b.round || a.index - b.index);
  if (!fs.length) return <Empty>Chưa có trận nào có kết quả.</Empty>;
  let last = '';
  return (
    <div className="space-y-3">
      {fs.map(f => {
        const hd = fixtureHeading(t, f);
        const head = hd !== last;
        last = hd;
        return (
          <Fragment key={f.id}>
            {head && <h3 className="eyebrow pt-3 first:pt-0">{hd}</h3>}
            {f.hs !== null && f.as !== null ? <ResultCard t={t} f={f} /> : <FixtureCard t={t} f={f} />}
          </Fragment>
        );
      })}
    </div>
  );
}

function Bracket({ t }: { t: Tournament }) {
  const ko = t.fixtures.filter(f => f.stage === 'ko');
  if (!ko.length) return <Empty>Chưa có sơ đồ loại trực tiếp.</Empty>;
  const rounds = [...new Set(ko.map(f => f.round))].sort((a, b) => a - b);
  return (
    <div className="overflow-x-auto pb-3 -mx-1 px-1">
      <div className="flex gap-4 min-w-max items-stretch">
        {rounds.map(r => (
          <div key={r} className="flex flex-col gap-3 w-64">
            <h3 className="eyebrow text-center">{koName(t, r)}</h3>
            <div className="flex flex-col justify-around flex-1 gap-3">
              {ko.filter(f => f.round === r).sort((a, b) => a.index - b.index).map(f => <FixtureCard key={f.id} t={t} f={f} compact />)}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}


/** Kết quả trận: cùng kiểu với thẻ trận ở tab Trận Đấu, chạm để xem ghi bàn */
function ResultCard({ t, f }: { t: Tournament; f: Fixture }) {
  const [open, setOpen] = useState(false);
  const ids = [teamOf(t, f.home), teamOf(t, f.away)];
  const who = (id: string | null) => t.teams.flatMap(x => x.players ?? []).find(p => p.id === id)?.name;
  const team = (id: string | null) => (
    <span className="flex flex-col items-center gap-2 text-center min-w-0">
      <TeamLogo t={t} id={id} size={48} />
      <span className="font-bold text-sm break-words max-w-full">{teamName(t, id)}</span>
    </span>
  );
  return (
    <article className="panel overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="block w-full px-3 sm:px-6 py-4 cursor-pointer">
        <span className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-3">
          {team(ids[0])}
          <span className="score text-4xl whitespace-nowrap">{f.hs} : {f.as}</span>
          {team(ids[1])}
        </span>
        <span className="block mt-3 text-xs text-mist">{f.pen ? `${teamName(t, winnerOf(t, f.id))} thắng luân lưu · ` : ''}{open ? 'Thu gọn' : 'Xem ghi bàn'}</span>
      </button>
      {open && (
        <div className="grid grid-cols-2 gap-3 border-t border-line px-4 py-4 text-sm">
          {(['home', 'away'] as const).map(side => {
            const list = (f.events ?? []).filter(e => e.side === side);
            return (
              <ul key={side} className="space-y-2 min-w-0">
                {list.length === 0 && <li className="text-mist">Không có ghi chú</li>}
                {list.map((e, i) => (
                  <li key={i} className="break-words">
                    <span className="font-semibold">{who(e.player) ?? 'Không rõ'}</span>
                    {e.type === 'pen' ? ' (P)' : e.type === 'og' ? ' (OG)' : e.type === 'yellow' ? ' · thẻ vàng' : e.type === 'red' ? ' · thẻ đỏ' : ''}
                    {e.assist && <span className="block text-xs text-mist">Kiến tạo: {who(e.assist)}</span>}
                  </li>
                ))}
              </ul>
            );
          })}
        </div>
      )}
    </article>
  );
}

/** Mỗi đội một ô: tuyển thủ kèm bàn thắng, kiến tạo, thẻ; bên dưới là số liệu đội */
function TeamCards({ t }: { t: Tournament }) {
  const [open, setOpen] = useState('');
  const players = playerStats(t), stats = teamStats(t);
  const teams = [...t.teams].sort((a, b) => (a.group ?? '').localeCompare(b.group ?? ''));
  if (!teams.length) return <Empty>Chưa có đội nào.</Empty>;
  const badge = (n: number, label: string, cls: string, mark: ReactNode) => n > 0 && (
    <span className={`inline-flex items-center gap-1 font-bold ${cls}`} title={label}>{mark}<span className="sr-only">{label}: </span>{n}</span>
  );
  const box = (cls: string, text = '') => <span aria-hidden className={`grid place-items-center w-3.5 h-4 rounded-sm text-[.6rem] text-white ${cls}`}>{text}</span>;
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 items-start">
      {teams.map(team => {
        const s = stats.find(x => x.id === team.id)!;
        const pts = standingsOf(t, t.format === 'group_ko' ? team.group : null).find(r => r.id === team.id)?.pts ?? 0;
        const squad = players.filter(p => p.teamId === team.id);
        const games = t.fixtures.filter(f => f.hs !== null && f.as !== null && [teamOf(t, f.home), teamOf(t, f.away)].includes(team.id));
        const cells: [string, string | number, string][] = [
          ['Tổng trận', s.pl, ''], ['Bàn thắng', s.gf, 'text-emerald-300'], ['TB bàn/trận', (s.pl ? s.gf / s.pl : 0).toFixed(2), 'text-sky-300'],
          t.format === 'knockout' ? ['Trận thắng', s.w, 'text-emerald-300'] : ['Điểm bảng', `${pts}đ`, 'text-emerald-300'],
        ];
        return (
          <article key={team.id} className="panel p-4 space-y-3 min-w-0">
            <div className="flex items-center gap-3">
              <TeamLogo t={t} id={team.id} size={40} />
              <div className="flex-1 min-w-0">
                <h3 className="font-extrabold uppercase break-words">{team.name}</h3>
                {team.group && <p className="text-xs text-mist">Bảng {team.group}</p>}
              </div>
              <button type="button" className="btn btn-ghost !px-3" aria-expanded={open === team.id} aria-label={`Các trận của ${team.name}`} onClick={() => setOpen(open === team.id ? '' : team.id)}>{open === team.id ? '⌄' : '›'}</button>
            </div>
            <div className="rounded-xl border border-line bg-black/20 p-3">
              <p className="text-[.68rem] font-bold uppercase text-mist mb-1">Tuyển thủ thi đấu</p>
              {squad.length === 0 && <p className="text-sm text-mist">Chưa có cầu thủ</p>}
              <ul>
                {squad.map(p => (
                  <li key={p.id} className="flex items-center gap-2 py-1 text-sm">
                    <span className="flex-1 min-w-0 truncate font-semibold">{p.name}</span>
                    {badge(p.goals, 'Bàn thắng', 'text-emerald-300', <span aria-hidden>⚽</span>)}
                    {badge(p.assists, 'Kiến tạo', 'text-emerald-300', box('bg-pink-500', 'A'))}
                    {badge(p.yellow, 'Thẻ vàng', 'text-amber-300', box('bg-amber-400'))}
                    {badge(p.red, 'Thẻ đỏ', 'text-rose-300', box('bg-rose-500'))}
                  </li>
                ))}
              </ul>
            </div>
            <dl className="grid grid-cols-4 gap-2 border-t border-line pt-3 text-center">
              {cells.map(([label, value, color]) => (
                <div key={label} className="rounded-lg bg-black/20 py-2">
                  <dt className="text-[.65rem] text-mist">{label}</dt>
                  <dd className={`font-extrabold ${color}`}>{value}</dd>
                </div>
              ))}
            </dl>
            {open === team.id && (games.length ? <div className="space-y-2">{games.map(f => <FixtureCard key={f.id} t={t} f={f} compact />)}</div> : <p className="text-sm text-mist text-center">Chưa đá trận nào.</p>)}
          </article>
        );
      })}
    </div>
  );
}
