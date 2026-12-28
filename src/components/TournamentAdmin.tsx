import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { call, type Data, type Player } from '../lib';
import { FORMATS, GROUP_NAMES, fixtureHeading, pendingTies, refLabel, stageOrder, teamName, teamOf, type Fixture, type Format, type TEvent, type Tournament } from '../tournament';
import { Empty, ImagePicker, Seg } from './ui';
import { TeamLogo } from './Tournament';

type Run = (f: () => Promise<unknown>, ok: string) => Promise<void>;

/** Admin: tạo nhiều giải, mỗi giải có đội, logo, bảng, lịch và kết quả riêng */
export function TournamentAdmin({ data, reload }: { data: Data; reload: () => Promise<unknown> }) {
  const [sel, setSel] = useState('');
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [format, setFormat] = useState<Format>('league');
  const [groups, setGroups] = useState('2');
  const run: Run = async (f, ok) => {
    try { await f(); setNote(ok); await reload(); } catch (e: any) { setNote('Lỗi: ' + e.message); }
  };
  const t = data.tournaments.find(x => x.id === sel) ?? data.tournaments[0];

  const create = () => run(async () => {
    const r = await call<{ id: string }>('admin/tournament', 'POST', { name: name.trim(), format, groups: Number(groups) }, true);
    setSel(r.id);
    setName('');
  }, 'Đã tạo giải, hãy thêm đội bên dưới');

  return (
    <div className="space-y-5">
      {note && <p className="text-sm text-violet-200 break-words" role="status">{note}</p>}
      <div className="panel p-4 sm:p-5 space-y-4">
        <h2 className="font-extrabold text-lg">Tạo giải đấu mới</h2>
        <div>
          <label className="label" htmlFor="tn">Tên giải</label>
          <input id="tn" className="field" value={name} maxLength={60} placeholder="VD: Cúp Mùa Đông 2026" onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <span className="label">Thể thức</span>
          <Seg full value={format} onChange={setFormat} options={FORMATS.map(f => ({ id: f.id, label: f.label }))} />
          <p className="text-xs text-mist mt-2">{FORMATS.find(f => f.id === format)?.hint}</p>
        </div>
        {format === 'group_ko' && (
          <div>
            <span className="label">Số bảng</span>
            <Seg value={groups} onChange={setGroups} options={[{ id: '2', label: '2 bảng' }, { id: '4', label: '4 bảng' }, { id: '8', label: '8 bảng' }]} />
          </div>
        )}
        <button className="btn btn-primary" disabled={!name.trim()} onClick={create}>Tạo giải</button>
      </div>

      {!t ? <Empty>Chưa có giải đấu nào.</Empty> : (
        <>
          <div>
            <label className="label" htmlFor="sg">Giải đang quản lý ({data.tournaments.length})</label>
            <select id="sg" className="field" value={t.id} onChange={e => setSel(e.target.value)}>
              {data.tournaments.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </div>
          <Editor key={t.id} club={data.players} t={t} run={run} onDeleted={() => setSel('')} />
        </>
      )}
    </div>
  );
}

function Editor({ t, club, run, onDeleted }: { club: Player[]; t: Tournament; run: Run; onDeleted: () => void }) {
  const [name, setName] = useState(t.name);
  const [format, setFormat] = useState<Format>(t.format);
  const [groups, setGroups] = useState(String(t.groups || 2));
  const [newTeam, setNewTeam] = useState('');
  const hasSchedule = t.fixtures.length > 0;
  const grouped = t.format === 'group_ko';
  const groupNames = GROUP_NAMES.slice(0, t.groups);
  /** Thay đổi làm mất lịch đang có thì hỏi trước */
  const ok = (msg: string) => !hasSchedule || confirm(`${msg} Lịch và kết quả hiện có sẽ bị xóa.`);
  const put = (path: string, body: unknown) => call(path, 'PUT', body, true);
  const base = `admin/tournament/${t.id}`;

  const infoChanged = name.trim() !== t.name || format !== t.format || (format === 'group_ko' && Number(groups) !== t.groups);
  const saveInfo = () => {
    if (format !== t.format || (format === 'group_ko' && Number(groups) !== t.groups)) {
      if (!ok('Đổi thể thức hoặc số bảng sẽ xóa lịch.')) return;
    }
    run(() => put(base, { name: name.trim(), format, groups: format === 'group_ko' ? Number(groups) : 0 }), 'Đã lưu thông tin giải');
  };

  return (
    <div className="space-y-5">
      <section className="panel p-4 sm:p-5 space-y-4">
        <h2 className="font-extrabold text-lg">Thông tin giải</h2>
        <div>
          <label className="label" htmlFor="en">Tên giải</label>
          <input id="en" className="field" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
        </div>
        <div>
          <span className="label">Thể thức</span>
          <Seg full value={format} onChange={setFormat} options={FORMATS.map(f => ({ id: f.id, label: f.label }))} />
        </div>
        {format === 'group_ko' && (
          <div>
            <span className="label">Số bảng</span>
            <Seg value={groups} onChange={setGroups} options={[{ id: '2', label: '2 bảng' }, { id: '4', label: '4 bảng' }, { id: '8', label: '8 bảng' }]} />
          </div>
        )}
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-primary" disabled={!infoChanged || !name.trim()} onClick={saveInfo}>Lưu thông tin</button>
        </div>
      </section>

      <section className="panel p-4 sm:p-5 space-y-4">
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-extrabold text-lg">Đội ({t.teams.length})</h2>
          {grouped && <span className="text-xs text-mist">Chia vào bảng ở từng dòng</span>}
        </div>
        <form className="flex gap-2" onSubmit={e => {
          e.preventDefault();
          const n = newTeam.trim();
          if (!n || !ok('Thêm đội sẽ xóa lịch.')) return;
          run(async () => { await call(`${base}/team`, 'POST', { name: n }, true); setNewTeam(''); }, 'Đã thêm đội');
        }}>
          <label className="sr-only" htmlFor="nt">Tên đội mới</label>
          <input id="nt" className="field flex-1 min-w-0" value={newTeam} maxLength={40} placeholder="Tên đội" onChange={e => setNewTeam(e.target.value)} />
          <button className="btn btn-primary shrink-0" disabled={!newTeam.trim()} type="submit">Thêm</button>
        </form>
        {t.teams.length === 0 ? <Empty>Chưa có đội nào.</Empty> : (
          <ul className="divide-y divide-line/60">
            {t.teams.map(team => (
              <TeamRow key={`${team.id}:${team.name}`} club={club} t={t} teamId={team.id} groupNames={groupNames} grouped={grouped} run={run} ok={ok} base={base} />
            ))}
          </ul>
        )}
      </section>

      <section className="panel p-4 sm:p-5 space-y-3">
        <h2 className="font-extrabold text-lg">Lịch thi đấu</h2>
        <p className="text-xs text-mist leading-relaxed">
          {t.format === 'league' && 'Cần ít nhất 2 đội. Mỗi cặp đấu một trận.'}
          {t.format === 'knockout' && 'Cần ít nhất 2 đội. Số đội không phải lũy thừa của 2 thì các đội hạt giống cao được miễn đấu vòng đầu.'}
          {t.format === 'group_ko' && `Cần chia đủ đội vào ${t.groups} bảng, mỗi bảng ít nhất 2 đội. Vòng loại gồm nhất và nhì mỗi bảng.`}
        </p>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" onClick={() => ok('Tạo lại lịch sẽ xóa kết quả hiện có.') && run(() => call(`${base}/schedule`, 'POST', {}, true), 'Đã tạo lịch thi đấu')}>
            {hasSchedule ? 'Tạo lại lịch' : 'Tạo lịch thi đấu'}
          </button>
          <span className="text-xs text-mist">{hasSchedule ? `${t.fixtures.length} trận` : 'Chưa có lịch'}</span>
        </div>
      </section>

      {hasSchedule && (
        <section className="space-y-3">
          <h2 className="font-extrabold text-lg">Kết quả</h2>
          <p className="text-xs text-mist">Mở trận, thêm bàn thắng cho từng đội rồi bấm Lưu kết quả. Tỉ số tự tính.</p>
          {[...t.fixtures].sort((a, b) => stageOrder(a) - stageOrder(b) || (a.group ?? '').localeCompare(b.group ?? '') || a.round - b.round || a.index - b.index).map((f, i, all) => (
            <div key={f.id}>
              {(i === 0 || fixtureHeading(t, all[i - 1]) !== fixtureHeading(t, f)) && <h3 className="eyebrow pt-3">{fixtureHeading(t, f)}</h3>}
              <ResultRow key={`${f.id}:${f.hs}:${f.as}:${f.pen}:${JSON.stringify(f.events)}`} t={t} f={f} run={run} base={base} />
            </div>
          ))}
        </section>
      )}

      {hasSchedule && <TiesSection t={t} run={run} base={base} />}

      <section className="panel p-4 sm:p-5">
        <button className="btn btn-danger" onClick={() => confirm(`Xóa giải "${t.name}" cùng toàn bộ đội, logo, lịch và kết quả?`) && run(async () => { await call(base, 'DELETE', undefined, true); onDeleted(); }, 'Đã xóa giải')}>
          <Trash2 size={15} />Xóa giải này
        </button>
      </section>
    </div>
  );
}

function TeamRow({ t, club, teamId, groupNames, grouped, run, ok, base }: { club: Player[]; t: Tournament; teamId: string; groupNames: string[]; grouped: boolean; run: Run; ok: (m: string) => boolean; base: string }) {
  const team = t.teams.find(x => x.id === teamId)!;
  const [v, setV] = useState(team.name);
  const save = () => {
    const n = v.trim();
    if (!n || n === team.name) { setV(team.name); return; }
    run(() => call(`${base}/team/${team.id}`, 'PUT', { name: n }, true), 'Đã đổi tên đội');
  };
  const upload = (dataUrl: string) => run(() => call(`${base}/team/${team.id}/logo`, 'POST', { dataUrl }, true), 'Đã cập nhật logo');
  return (
    <li className="py-3 flex flex-wrap items-center gap-3">
      <TeamLogo t={t} id={team.id} size={40} />
      <div className="flex-1 min-w-[10rem] space-y-2">
        <label className="sr-only" htmlFor={`tn-${team.id}`}>Tên đội</label>
        <input id={`tn-${team.id}`} className="field" value={v} maxLength={40} onChange={e => setV(e.target.value)} onBlur={save} onKeyDown={e => e.key === 'Enter' && (e.target as HTMLInputElement).blur()} />
        <div className="flex flex-wrap items-center gap-2">
          <ImagePicker label={team.logo ? 'Đổi logo' : 'Tải logo'} mode="contain" size={256} onPick={upload} />
          {grouped && (
            <>
              <label className="sr-only" htmlFor={`bg-${team.id}`}>Bảng của {team.name}</label>
              <select id={`bg-${team.id}`} className="field !w-auto !py-1.5 text-sm" value={team.group ?? ''}
                onChange={e => { const g = e.target.value || null; if (g !== team.group && ok('Đổi bảng sẽ xóa lịch.')) run(() => call(`${base}/team/${team.id}`, 'PUT', { group: g }, true), 'Đã đổi bảng'); }}>
                <option value="">Chưa vào bảng</option>
                {groupNames.map(g => <option key={g} value={g}>Bảng {g}</option>)}
              </select>
              {!team.group && <span className="text-xs text-amber-200">Chưa vào bảng</span>}
            </>
          )}
        </div>
        <Squad t={t} teamId={team.id} club={club} run={run} base={base} />
      </div>
      <button className="btn btn-danger !px-3 shrink-0" aria-label={`Xóa đội ${team.name}`} onClick={() => ok(`Xóa đội ${team.name}.`) && confirm(`Xóa đội "${team.name}"?`) && run(() => call(`${base}/team/${team.id}`, 'DELETE', undefined, true), 'Đã xóa đội')}><Trash2 size={15} /></button>
    </li>
  );
}

const KINDS = [['goal', 'Bàn thắng'], ['pen', 'Penalty (P)'], ['og', 'Phản lưới (OG)'], ['yellow', 'Thẻ vàng'], ['red', 'Thẻ đỏ']] as const;
const isGoal = (e: TEvent) => e.type === 'goal' || e.type === 'pen' || e.type === 'og';
const SIDES = ['home', 'away'] as const;

/** Nhập kết quả giống trận nội bộ: thêm bàn theo từng đội, tỉ số tự tính; thành viên lấy theo đội */
function ResultRow({ t, f, run, base }: { t: Tournament; f: Fixture; run: Run; base: string }) {
  const ids = { home: teamOf(t, f.home), away: teamOf(t, f.away) };
  const [events, setEvents] = useState<TEvent[]>(() => {
    // tỉ số đã nhập trước đây mà thiếu người ghi bàn thì giữ bằng các bàn "Không rõ"
    const list = [...(f.events ?? [])];
    for (const side of SIDES) {
      const saved = (side === 'home' ? f.hs : f.as) ?? 0;
      for (let n = list.filter(e => e.side === side && isGoal(e)).length; n < saved; n++) list.push({ side, type: 'goal', player: null, assist: null });
    }
    return list;
  });
  const [pen, setPen] = useState<'home' | 'away' | ''>(f.pen ?? '');
  if (f.home === null || f.away === null) return <div className="panel px-4 py-3 text-sm text-mist">{teamName(t, teamOf(t, f.home ?? f.away))} được miễn đấu vòng này</div>;
  if (!ids.home || !ids.away) return <div className="panel px-4 py-3 text-sm text-mist">{refLabel(t, f.home)} – {refLabel(t, f.away)}: chờ xác định đội</div>;
  const goals = (side: 'home' | 'away') => events.filter(e => e.side === side && isGoal(e)).length;
  const needPen = f.stage === 'ko' && goals('home') === goals('away');
  const played = f.hs !== null && f.as !== null;
  const squad = (id: string | null) => t.teams.find(x => x.id === id)?.players ?? [];
  const set = (i: number, patch: Partial<TEvent>) => setEvents(events.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const put = (body: unknown, msg: string) => run(() => call(`${base}/fixture/${f.id}`, 'PUT', body, true), msg);
  return (
    <details className="panel px-3 py-3 sm:px-4">
      <summary className="cursor-pointer text-sm font-semibold">{teamName(t, ids.home)} {played ? `${f.hs} : ${f.as}` : 'vs'} {teamName(t, ids.away)}</summary>
      <div className="pt-3 space-y-4">
        <div className="score text-3xl text-center">{goals('home')} : {goals('away')}</div>
        <div className="grid gap-4 sm:grid-cols-2">
          {SIDES.map(side => (
            <div key={side} className="space-y-2 min-w-0">
              <div className="eyebrow">{teamName(t, ids[side])}</div>
              {events.map((e, i) => {
                if (e.side !== side) return null;
                const from = squad(ids[e.type === 'og' ? (side === 'home' ? 'away' : 'home') : side]);
                return (
                  <div key={i} className="flex gap-2 rounded-xl border border-line p-2">
                    <div className="flex-1 min-w-0 grid gap-2">
                      <select className="field" aria-label="Loại" value={e.type} onChange={v => set(i, { type: v.target.value as TEvent['type'], player: null, assist: null })}>
                        {KINDS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
                      </select>
                      <select className="field" aria-label="Cầu thủ" value={e.player ?? ''} onChange={v => set(i, { player: v.target.value || null })}>
                        <option value="">{isGoal(e) ? 'Không rõ' : 'Chọn cầu thủ'}</option>
                        {from.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                      </select>
                      {e.type === 'goal' && (
                        <select className="field" aria-label="Kiến tạo" value={e.assist ?? ''} onChange={v => set(i, { assist: v.target.value || null })}>
                          <option value="">Không kiến tạo</option>
                          {from.filter(p => p.id !== e.player).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                      )}
                    </div>
                    <button className="btn btn-danger !px-3" aria-label="Xóa" onClick={() => setEvents(events.filter((_, j) => j !== i))}><Trash2 size={14} /></button>
                  </div>
                );
              })}
              <div className="flex gap-2">
                <button className="btn btn-ghost text-sm" onClick={() => setEvents([...events, { side, type: 'goal', player: null, assist: null }])}>Thêm bàn</button>
                <button className="btn btn-ghost text-sm" onClick={() => setEvents([...events, { side, type: 'yellow', player: null, assist: null }])}>Thêm thẻ</button>
              </div>
            </div>
          ))}
        </div>
        {needPen && (
          <label className="block text-xs text-mist">Hòa: đội thắng luân lưu
            <select className="field mt-1" value={pen} onChange={e => setPen(e.target.value as 'home' | 'away' | '')}>
              <option value="">Chọn</option>
              {SIDES.map(side => <option key={side} value={side}>{teamName(t, ids[side])}</option>)}
            </select>
          </label>
        )}
        <div className="flex justify-end gap-2">
          {played && <button className="btn btn-ghost" onClick={() => confirm('Xóa kết quả trận này?') && put({ hs: null, as: null, events: [] }, 'Đã xóa kết quả')}>Xóa kết quả</button>}
          <button className="btn btn-primary" onClick={() => put({ hs: goals('home'), as: goals('away'), pen: needPen && pen ? pen : null, events }, 'Đã lưu kết quả')}>Lưu kết quả</button>
        </div>
      </div>
    </details>
  );
}

function TiesSection({ t, run, base }: { t: Tournament; run: Run; base: string }) {
  const ties = pendingTies(t);
  return (
    <section className="panel p-4 sm:p-5 space-y-4">
      <h2 className="font-extrabold text-lg">Phân hạng khi hòa hoàn toàn</h2>
      {ties.length === 0 ? <p className="text-sm text-mist">Không có nhóm hòa nào cần đá luân lưu.</p> : (
        <>
          <p className="text-xs text-mist">Các đội này bằng điểm, hiệu số, bàn thắng và đối đầu. Bấm lần lượt các đội theo thứ hạng từ cao xuống thấp (kết quả đá luân lưu).</p>
          {ties.map(tie => <TieBox key={tie.key} t={t} members={tie.members} label={tie.group ? `Bảng ${tie.group}` : 'Bảng xếp hạng'} run={run} base={base} />)}
        </>
      )}
    </section>
  );
}

function TieBox({ t, members, label, run, base }: { t: Tournament; members: string[]; label: string; run: Run; base: string }) {
  const [order, setOrder] = useState<string[]>([]);
  const left = members.filter(m => !order.includes(m));
  return (
    <div className="rounded-xl border border-amber-300/40 bg-amber-400/5 p-3 space-y-3">
      <div className="text-xs font-bold text-amber-200">{label}</div>
      <div className="flex flex-wrap gap-2">
        {left.map(m => (
          <button key={m} className="btn btn-ghost !py-1.5 text-sm" onClick={() => setOrder([...order, m])}>{teamName(t, m)}</button>
        ))}
        {order.map((m, i) => <span key={m} className="tag !text-xs bg-amber-400/20 text-amber-100 border-amber-300/50"><span>{i + 1}. {teamName(t, m)}</span></span>)}
      </div>
      <div className="flex flex-wrap gap-2">
        {order.length > 0 && <button className="btn btn-ghost !py-1.5 text-sm" onClick={() => setOrder([])}>Làm lại</button>}
        <button className="btn btn-primary !py-1.5 text-sm" disabled={order.length !== members.length}
          onClick={() => run(() => call(`${base}/ties`, 'PUT', { key: members.slice().sort().join(','), order }, true), 'Đã lưu thứ tự đá luân lưu')}>
          Lưu thứ tự
        </button>
      </div>
    </div>
  );
}

/** Danh sách cầu thủ của một đội trong giải */
function Squad({ t, teamId, club, run, base }: { t: Tournament; teamId: string; club: Player[]; run: Run; base: string }) {
  const [name, setName] = useState('');
  const squad = t.teams.find(x => x.id === teamId)?.players ?? [];
  const taken = new Set(t.teams.flatMap(x => (x.players ?? []).map(p => p.playerId)));
  const add = (body: unknown) => run(async () => { await call(`${base}/team/${teamId}/player`, 'POST', body, true); setName(''); }, 'Đã thêm cầu thủ');
  return (
    <details>
      <summary className="cursor-pointer text-sm font-semibold py-1">Cầu thủ ({squad.length})</summary>
      <div className="space-y-2 pt-2">
        <div className="flex flex-wrap gap-2">
          {squad.map(p => (
            <button key={p.id} className="btn btn-ghost !py-1 text-xs" aria-label={`Xóa ${p.name}`}
              onClick={() => confirm(`Xóa ${p.name} khỏi đội?`) && run(() => call(`${base}/team/${teamId}/player/${p.id}`, 'DELETE', undefined, true), 'Đã xóa cầu thủ')}>{p.name} ×</button>
          ))}
        </div>
        <select className="field !py-1.5 text-sm" aria-label="Thêm cầu thủ CLB" value="" onChange={e => e.target.value && add({ playerId: e.target.value })}>
          <option value="">Thêm cầu thủ CLB…</option>
          {club.filter(p => !taken.has(p.id)).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
        </select>
        <form className="flex gap-2" onSubmit={e => { e.preventDefault(); if (name.trim()) add({ name: name.trim() }); }}>
          <input className="field flex-1 min-w-0 !py-1.5 text-sm" aria-label="Tên cầu thủ ngoài CLB" placeholder="Hoặc nhập tên" value={name} maxLength={60} onChange={e => setName(e.target.value)} />
          <button className="btn btn-ghost !py-1.5" type="submit">Thêm</button>
        </form>
      </div>
    </details>
  );
}

