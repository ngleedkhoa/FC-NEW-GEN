import { useRef, useState } from 'react';
import { Check, KeyRound, LogOut, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { call, fmtDate, norm, score, setAdminToken, sortMatches, today, useSwipe, type Data, type Goal, type Match, type Player } from '../lib';
import { Avatar, Crest, Empty, LogoPicker, Modal, PageTitle, Seg } from './ui';

const TABS = [{ id: 'matches', label: 'Trận đấu' }, { id: 'players', label: 'Cầu thủ' }, { id: 'logo', label: 'Logo CLB' }] as const;
type Tab = (typeof TABS)[number]['id'];
type Reload = () => Promise<Data | null>;

export function Admin({ data, reload }: { data: Data; reload: Reload }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<Tab>('matches');
  const [anim, setAnim] = useState('page-in');
  const body = useRef<HTMLDivElement>(null);

  const go = (next: Tab) => {
    if (next === tab) return;
    setAnim(TABS.findIndex(t => t.id === next) > TABS.findIndex(t => t.id === tab) ? 'page-r' : 'page-l');
    setTab(next);
  };
  useSwipe(body, dir => { const i = TABS.findIndex(t => t.id === tab) + dir; if (TABS[i]) go(TABS[i].id); }, data.isAdmin);

  const login = async () => {
    setBusy(true); setErr('');
    try {
      const r = await call<{ token: string }>('admin/login', 'POST', { password: pw });
      setAdminToken(r.token);
      const d = await reload();
      if (!d?.isAdmin) { setAdminToken(null); setErr('Mật khẩu đúng nhưng máy chủ chưa xác nhận phiên. Kiểm tra biến SESSION_SECRET và ADMIN_PASSWORD rồi Redeploy.'); }
      setPw('');
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  if (!data.isAdmin) {
    return (
      <section className="max-w-md mx-auto">
        <PageTitle eyebrow="Khu vực quản trị" title="Admin" />
        <div className="panel p-5 sm:p-6 space-y-4">
          <div><label className="label" htmlFor="ap">Mật khẩu admin</label><input id="ap" className="field" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} /></div>
          {err && <p className="text-sm text-rose-300">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy} onClick={login}>{busy ? 'Đang kiểm tra…' : 'Vào trang quản trị'}</button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <PageTitle eyebrow="Khu vực quản trị" title="Admin" right={
        <button className="btn btn-ghost" onClick={async () => { setAdminToken(null); await reload(); location.hash = '#/matches'; }}><LogOut size={15} />Thoát</button>} />
      <div role="tablist" aria-label="Mục quản trị" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/50 border border-line mb-5">
        {TABS.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => go(t.id)}
            className={`min-h-11 px-1 rounded-lg text-sm font-semibold transition-all duration-300 cursor-pointer ${tab === t.id ? 'bg-gradient-to-b from-violet-500 to-indigo-600 text-white shadow-[0_3px_0_#3b1a9a]' : 'text-mist hover:text-white'}`}>
            {t.label}{t.id === 'players' ? ` (${data.players.length})` : t.id === 'matches' ? ` (${data.matches.length})` : ''}
          </button>
        ))}
      </div>
      <p className="text-xs text-mist mb-4 sm:hidden">Vuốt trái hoặc phải để đổi mục.</p>
      <div ref={body} className="swipe-area min-h-[50dvh]">
        <div key={tab} className={anim}>
          {tab === 'matches' && <MatchesAdmin data={data} reload={reload} />}
          {tab === 'players' && <PlayersAdmin data={data} reload={reload} />}
          {tab === 'logo' && (
            <div className="panel p-5 sm:p-6 flex flex-wrap items-center gap-6">
              <div className="w-28 h-28 [&>*]:w-full! [&>*]:h-full!"><Crest own logoVer={data.logoVer} size={112} /></div>
              <img src={`/api/icon?v=${data.logoVer}`} alt="Icon ứng dụng" className="w-20 h-20 rounded-2xl border border-line" />
              <div className="space-y-3 min-w-0 flex-1 basis-60">
                <p className="text-sm text-mist">Logo này hiện cho đội nhà ở mọi trận, đồng thời là icon trên tab trình duyệt và icon khi thêm vào màn hình chính (ảnh vuông, nền trong suốt là đẹp nhất).</p>
                <p className="text-xs text-mist">Máy đã thêm vào màn hình chính từ trước cần xóa và thêm lại để đổi icon.</p>
                <LogoPicker label="Chọn logo mới" onPick={async (logo, icon) => { try { await call('admin/logo', 'POST', { dataUrl: logo, iconUrl: icon }, true); reload(); } catch (e: any) { alert(e.message); } }} /></div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

function PlayersAdmin({ data, reload }: { data: Data; reload: Reload }) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const run = async (f: () => Promise<any>, ok = '') => { try { await f(); setNote(ok); reload(); } catch (e: any) { setNote('Lỗi: ' + e.message); } };
  const add = async () => {
    try { const r = await call('admin/players', 'POST', { name }, true); setName(''); setNote(`Đã thêm. Tên đăng nhập: ${r.username} · Mật khẩu: ${r.password}`); reload(); }
    catch (e: any) { setNote('Lỗi: ' + e.message); }
  };
  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <label className="label" htmlFor="pn">Thêm cầu thủ (họ tên có dấu)</label>
        <div className="flex gap-2"><input id="pn" className="field" value={name} placeholder="Phan Thiên Ân" onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
          <button className="btn btn-primary shrink-0" onClick={add}><Plus size={16} />Thêm</button></div>
        <p className="text-xs text-mist mt-2">Tên đăng nhập tự tạo từ họ tên viết liền không dấu. Mật khẩu mặc định: fcnewgen123.</p>
        {note && <p className="text-sm text-violet-200 mt-2 break-words" role="status">{note}</p>}
      </div>
      {data.players.length === 0 ? <Empty>Chưa có cầu thủ nào.</Empty> : (
        <ul className="panel divide-y divide-line/60">
          {data.players.map(p => (
            <li key={p.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
              <Avatar p={p} size={40} />
              <div className="flex-1 min-w-[8rem]"><div className="font-semibold break-words">{p.name}</div><div className="text-xs text-mist break-all">@{p.username}{p.positions?.length ? ` · ${p.positions.join(' ')}` : ''}</div></div>
              <div className="flex gap-2 ml-auto">
                <button className="btn btn-ghost !px-3" aria-label={`Đổi tên ${p.name}`} onClick={() => { const n = prompt('Tên mới', p.name); if (n) run(() => call(`admin/players/${p.id}`, 'PUT', { name: n }, true)); }}><Pencil size={15} /></button>
                <button className="btn btn-ghost !px-3" aria-label={`Đặt lại mật khẩu ${p.name}`} onClick={() => confirm(`Đặt lại mật khẩu của ${p.name} về fcnewgen123?`) && run(() => call(`admin/players/${p.id}/reset`, 'POST', {}, true), 'Đã đặt lại mật khẩu')}><KeyRound size={15} /></button>
                <button className="btn btn-danger !px-3" aria-label={`Xóa ${p.name}`} onClick={() => confirm(`Xóa cầu thủ ${p.name}?`) && run(() => call(`admin/players/${p.id}`, 'DELETE', undefined, true))}><Trash2 size={15} /></button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function MatchesAdmin({ data, reload }: { data: Data; reload: Reload }) {
  const [edit, setEdit] = useState<Match | 'new' | null>(null);
  return (
    <div className="space-y-4">
      <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} />Thêm trận mới</button>
      {data.matches.length === 0 ? <Empty>Chưa có trận nào. Bấm “Thêm trận mới”.</Empty> : (
        <ul className="panel divide-y divide-line/60">
          {sortMatches(data.matches).map(m => { const s = score(m); return (
            <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 text-sm">
              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <span className={`text-xs font-bold px-2 py-0.5 rounded-full border ${m.type === 'keo' ? 'text-blue-300 border-blue-400/30 bg-blue-500/10' : 'text-violet-200 border-violet-400/40 bg-violet-500/15'}`}>{m.type === 'keo' ? 'Kèo' : 'Nội bộ'}</span>
                <span className="text-mist text-xs">{fmtDate(m.date)}</span>
              </div>
              <div className="flex-1 min-w-[10rem] font-semibold break-words">{m.teamA.name} <span className="score text-xl mx-1">{s.a} – {s.b}</span> {m.teamB.name}</div>
              <div className="flex gap-2 ml-auto">
                <button className="btn btn-ghost !px-3" aria-label="Sửa trận" onClick={() => setEdit(m)}><Pencil size={15} /></button>
                <button className="btn btn-danger !px-3" aria-label="Xóa trận" onClick={async () => { if (confirm('Xóa trận này?')) { await call(`admin/matches/${m.id}`, 'DELETE', undefined, true); reload(); } }}><Trash2 size={15} /></button>
              </div>
            </li>); })}
        </ul>
      )}
      {edit && <MatchEditor data={data} match={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

/** Chọn đội hình: tìm tên, chạm cả dòng để chọn. Nội bộ: mỗi người có nút A / B. */
function LineupPicker({ players, keo, A, B, onToggle, onAll, onClear }: {
  players: Player[]; keo: boolean; A: string[]; B: string[];
  onToggle: (side: 'A' | 'B', id: string) => void; onAll: () => void; onClear: () => void;
}) {
  const [q, setQ] = useState('');
  const list = players.filter(p => norm(p.name).includes(norm(q)));
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative flex-1 min-w-[10rem]">
          <Search size={15} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-mist" />
          <input className="field !pl-9" value={q} placeholder="Tìm cầu thủ" aria-label="Tìm cầu thủ" onChange={e => setQ(e.target.value)} />
        </div>
        {keo && <button type="button" className="btn btn-ghost" onClick={onAll}>Chọn tất cả</button>}
        <button type="button" className="btn btn-ghost" onClick={onClear}>Bỏ chọn</button>
      </div>
      <p className="text-sm text-violet-200" role="status">{keo ? `Đã chọn ${A.length} cầu thủ` : `Đội A: ${A.length} · Đội B: ${B.length}`}</p>
      {players.length === 0 && <p className="text-sm text-mist">Hãy thêm cầu thủ ở mục Cầu thủ trước.</p>}
      <ul className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-line divide-y divide-line/50 bg-black/20">
        {list.length === 0 && players.length > 0 && <li className="p-4 text-sm text-mist">Không tìm thấy.</li>}
        {list.map(p => {
          const inA = A.includes(p.id), inB = B.includes(p.id);
          if (keo) return (
            <li key={p.id}>
              <button type="button" aria-pressed={inA} onClick={() => onToggle('A', p.id)} className={`w-full min-h-12 flex items-center gap-3 px-3 text-left cursor-pointer transition-colors ${inA ? 'bg-violet-600/25' : 'hover:bg-white/5'}`}>
                <Avatar p={p} size={32} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
                <span className={`w-6 h-6 rounded-md border grid place-items-center ${inA ? 'bg-violet-500 border-violet-300' : 'border-line'}`}>{inA && <Check size={14} />}</span>
              </button>
            </li>
          );
          return (
            <li key={p.id} className={`flex items-center gap-3 px-3 min-h-12 ${inA ? 'bg-violet-600/20' : inB ? 'bg-blue-600/20' : ''}`}>
              <Avatar p={p} size={32} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
              {(['A', 'B'] as const).map(side => {
                const on = side === 'A' ? inA : inB;
                return <button key={side} type="button" aria-pressed={on} aria-label={`${p.name} vào Đội ${side}`} onClick={() => onToggle(side, p.id)}
                  className={`w-11 h-11 rounded-lg border font-bold cursor-pointer transition-colors ${on ? (side === 'A' ? 'bg-violet-500 border-violet-300 text-white' : 'bg-blue-500 border-blue-300 text-white') : 'border-line text-mist hover:text-white'}`}>{side}</button>;
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function MatchEditor({ data, match, onClose, onSaved }: { data: Data; match: Match | null; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<Match['type']>(match?.type || 'keo');
  const [date, setDate] = useState(match?.date || today());
  const [nameA, setNameA] = useState(match?.teamA.name || 'FC NEW GEN');
  const [nameB, setNameB] = useState(match?.teamB.name || '');
  const [A, setA] = useState<string[]>(match?.teamA.players || []);
  const [B, setB] = useState<string[]>(match?.teamB.players || []);
  const [goals, setGoals] = useState<Goal[]>(match?.goals || []);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const keo = type === 'keo';
  const pl = (id: string) => data.players.find(p => p.id === id);

  const dropFrom = (ids: string[]) => setGoals(g => g.filter(x => !(x.scorer && ids.includes(x.scorer))).map(x => x.assist && ids.includes(x.assist) ? { ...x, assist: null } : x));
  const switchType = (t: Match['type']) => {
    setType(t);
    if (t === 'keo') { setB([]); setGoals(g => g.map(x => x.side === 'B' ? { ...x, scorer: null, assist: null } : x)); if (nameA === 'Đội A') setNameA('FC NEW GEN'); }
    else { if (nameA === 'FC NEW GEN') setNameA('Đội A'); if (!nameB || nameB === 'Đội khách') setNameB('Đội B'); }
  };
  const toggle = (side: 'A' | 'B', id: string) => {
    const mine = side === 'A' ? A : B;
    if (mine.includes(id)) { side === 'A' ? setA(A.filter(x => x !== id)) : setB(B.filter(x => x !== id)); dropFrom([id]); return; }
    if (side === 'A') { setA([...A, id]); if (B.includes(id)) { setB(B.filter(x => x !== id)); dropFrom([id]); } }
    else { setB([...B, id]); if (A.includes(id)) { setA(A.filter(x => x !== id)); dropFrom([id]); } }
  };
  const setGoal = (id: string, patch: Partial<Goal>) => setGoals(g => g.map(x => x.id === id ? { ...x, ...patch } : x));
  const sA = goals.filter(g => g.side === 'A').length, sB = goals.filter(g => g.side === 'B').length;

  const save = async () => {
    setBusy(true);
    try {
      const valid = goals.filter(g => (keo && g.side === 'B') ? true : !!g.scorer);
      const b = { type, date, teamA: { name: nameA, players: A }, teamB: { name: nameB, players: B }, goals: valid };
      await (match ? call(`admin/matches/${match.id}`, 'PUT', b, true) : call('admin/matches', 'POST', b, true));
      onSaved();
    } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  const goalBlock = (side: 'A' | 'B') => {
    const roster = side === 'A' ? A : B;
    const tracked = side === 'A' || !keo;
    const list = goals.filter(g => g.side === side);
    return (
      <div className="space-y-3 min-w-0">
        <div className="eyebrow break-words">Bàn thắng · {(side === 'A' ? nameA : nameB) || (side === 'A' ? 'Đội A' : 'Đội B')} ({list.length})</div>
        {list.map((g, i) => (
          <div key={g.id} className="rounded-xl border border-line bg-black/20 p-3 flex gap-2 items-start">
            <div className="flex-1 min-w-0 grid gap-2">
              {tracked ? (<>
                <select className="field" aria-label="Người ghi bàn" value={g.scorer || ''} onChange={e => setGoal(g.id, { scorer: e.target.value || null, assist: g.assist === e.target.value ? null : g.assist })}>
                  <option value="">Chọn người ghi bàn</option>{roster.map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}
                </select>
                <select className="field" aria-label="Người kiến tạo" value={g.assist || ''} onChange={e => setGoal(g.id, { assist: e.target.value || null })}>
                  <option value="">Không có kiến tạo</option>{roster.filter(id => id !== g.scorer).map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}
                </select>
              </>) : <p className="min-h-11 flex items-center text-sm text-mist break-words">Bàn thắng #{i + 1} của {nameB || 'đối thủ'}</p>}
            </div>
            <button type="button" className="shrink-0 w-11 h-11 grid place-items-center text-rose-300 hover:bg-rose-500/15 rounded-lg cursor-pointer" aria-label="Xóa bàn thắng" onClick={() => setGoals(gs => gs.filter(x => x.id !== g.id))}><X size={16} /></button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost" onClick={() => setGoals(gs => [...gs, { id: uid(), side, scorer: null, assist: null }])}><Plus size={14} />{tracked ? 'Thêm bàn thắng' : 'Thêm bàn của đối thủ'}</button>
      </div>
    );
  };

  return (
    <Modal wide title={match ? 'Sửa trận đấu' : 'Thêm trận mới'} onClose={onClose}>
      <div className="space-y-7">
        <section className="space-y-4">
          <h3 className="eyebrow">1. Loại trận và ngày</h3>
          <div className="flex flex-wrap items-end gap-4">
            <div><span className="label">Loại trận</span><Seg value={type} onChange={switchType} options={[{ id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội bộ' }]} /></div>
            <div className="min-w-[10rem]"><label className="label" htmlFor="md">Ngày</label><input id="md" type="date" className="field" value={date} onChange={e => setDate(e.target.value)} /></div>
            <div className="ml-auto text-right"><div className="score text-5xl" aria-label={`Tỉ số ${sA} ${sB}`}>{sA} – {sB}</div></div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="eyebrow">2. Tên đội</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="na">{keo ? 'Đội mình' : 'Tên Đội A'}</label><input id="na" className="field" value={nameA} onChange={e => setNameA(e.target.value)} /></div>
            <div><label className="label" htmlFor="nb">{keo ? 'Đội đối thủ' : 'Tên Đội B'}</label><input id="nb" className="field" value={nameB} placeholder={keo ? 'Tên đội khách' : 'Đội B'} onChange={e => setNameB(e.target.value)} /></div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="eyebrow">3. Đội hình {keo ? 'đội mình' : 'hai đội'}</h3>
          <LineupPicker players={data.players} keo={keo} A={A} B={B} onToggle={toggle}
            onAll={() => setA(data.players.map(p => p.id))}
            onClear={() => { setA([]); setB([]); setGoals(g => g.filter(x => keo && x.side === 'B').map(x => ({ ...x, scorer: null, assist: null }))); }} />
        </section>

        <section className="space-y-4">
          <h3 className="eyebrow">4. Bàn thắng và kiến tạo</h3>
          <div className="grid md:grid-cols-2 gap-6">{goalBlock('A')}{goalBlock('B')}</div>
        </section>

        {err && <p className="text-sm text-rose-300" role="alert">{err}</p>}
        <div className="flex justify-end gap-2 sticky bottom-0 -mx-5 px-5 py-3 bg-[#0d0a2e] border-t border-line">
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu trận đấu'}</button>
        </div>
      </div>
    </Modal>
  );
}
