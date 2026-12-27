import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { call, type Data } from '../lib';
import { FORMATS, GROUP_NAMES, fixtureHeading, pendingTies, refLabel, stageOrder, teamName, teamOf, type Fixture, type Format, type Tournament } from '../tournament';
import { Empty, ImagePicker, Seg } from './ui';
import { FixtureCard, TeamLogo } from './Tournament';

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
          <Editor key={t.id} t={t} run={run} onDeleted={() => setSel('')} />
        </>
      )}
    </div>
  );
}

function Editor({ t, run, onDeleted }: { t: Tournament; run: Run; onDeleted: () => void }) {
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
              <TeamRow key={`${team.id}:${team.name}`} t={t} teamId={team.id} groupNames={groupNames} grouped={grouped} run={run} ok={ok} base={base} />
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
          <p className="text-xs text-mist">Nhập tỉ số rồi bấm Lưu. Trận loại trực tiếp hòa thì chọn đội thắng luân lưu.</p>
          {[...t.fixtures].sort((a, b) => stageOrder(a) - stageOrder(b) || (a.group ?? '').localeCompare(b.group ?? '') || a.round - b.round || a.index - b.index).map((f, i, all) => (
            <div key={f.id}>
              {(i === 0 || fixtureHeading(t, all[i - 1]) !== fixtureHeading(t, f)) && <h3 className="eyebrow pt-3">{fixtureHeading(t, f)}</h3>}
              <ResultRow key={`${f.id}:${f.hs}:${f.as}:${f.pen}`} t={t} f={f} run={run} base={base} />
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

function TeamRow({ t, teamId, groupNames, grouped, run, ok, base }: { t: Tournament; teamId: string; groupNames: string[]; grouped: boolean; run: Run; ok: (m: string) => boolean; base: string }) {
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
      </div>
      <button className="btn btn-danger !px-3 shrink-0" aria-label={`Xóa đội ${team.name}`} onClick={() => ok(`Xóa đội ${team.name}.`) && confirm(`Xóa đội "${team.name}"?`) && run(() => call(`${base}/team/${team.id}`, 'DELETE', undefined, true), 'Đã xóa đội')}><Trash2 size={15} /></button>
    </li>
  );
}

function ResultRow({ t, f, run, base }: { t: Tournament; f: Fixture; run: Run; base: string }) {
  const h = teamOf(t, f.home), a = teamOf(t, f.away);
  const [hs, setHs] = useState(f.hs === null ? '' : String(f.hs));
  const [as, setAs] = useState(f.as === null ? '' : String(f.as));
  const [pen, setPen] = useState<'home' | 'away' | ''>(f.pen ?? '');
  const bye = f.home === null || f.away === null;
  if (bye) return <div className="panel px-4 py-3 text-sm text-mist">{teamName(t, teamOf(t, f.home ?? f.away))} được miễn đấu vòng này</div>;
  const same = hs !== '' && as !== '' && hs === as;
  const needPen = f.stage === 'ko' && same && h && a;
  const save = () => run(() => call(`${base}/fixture/${f.id}`, 'PUT', {
    hs: hs === '' ? null : Number(hs), as: as === '' ? null : Number(as), pen: needPen && pen ? pen : null,
  }, true), 'Đã lưu kết quả');
  const label = (id: string | null, slot: string | null) => (id ? teamName(t, id) : refLabel(t, slot));
  return (
    <div className="panel px-3 py-3 sm:px-4 space-y-2">
      <div className="flex items-center gap-2">
        <span className={`flex-1 min-w-0 text-right truncate text-sm font-semibold ${h ? '' : 'italic text-mist'}`}>{label(h, f.home)}</span>
        <label className="sr-only" htmlFor={`h-${f.id}`}>Bàn thắng bên trái</label>
        <input id={`h-${f.id}`} className="field !w-14 !px-1 text-center tabular-nums" inputMode="numeric" value={hs} onChange={e => setHs(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        <span className="text-mist">–</span>
        <label className="sr-only" htmlFor={`a-${f.id}`}>Bàn thắng bên phải</label>
        <input id={`a-${f.id}`} className="field !w-14 !px-1 text-center tabular-nums" inputMode="numeric" value={as} onChange={e => setAs(e.target.value.replace(/\D/g, '').slice(0, 2))} />
        <span className={`flex-1 min-w-0 truncate text-sm font-semibold ${a ? '' : 'italic text-mist'}`}>{label(a, f.away)}</span>
      </div>
      {needPen && (
        <div className="flex flex-wrap items-center gap-2">
          <label className="text-xs text-amber-200" htmlFor={`p-${f.id}`}>Hòa, chọn đội thắng luân lưu:</label>
          <select id={`p-${f.id}`} className="field !w-auto !py-1.5 text-sm" value={pen} onChange={e => setPen(e.target.value as 'home' | 'away' | '')}>
            <option value="">Chọn</option>
            <option value="home">{teamName(t, h)}</option>
            <option value="away">{teamName(t, a)}</option>
          </select>
        </div>
      )}
      <div className="flex justify-end">
        <button className="btn btn-ghost !py-1.5" onClick={save}>Lưu</button>
      </div>
    </div>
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
