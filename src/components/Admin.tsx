import { useState } from 'react';
import { KeyRound, Pencil, Plus, Trash2, X, LogOut } from 'lucide-react';
import { call, fmtDate, score, setAdminToken, sortMatches, today, type Data, type Goal, type Match } from '../lib';
import { Avatar, Crest, Empty, ImagePicker, Modal, PageTitle, Seg } from './ui';

export function Admin({ data, reload }: { data: Data; reload: () => Promise<Data | null> }) {
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [tab, setTab] = useState<'matches' | 'players' | 'logo'>('matches');

  const go = async () => {
    setBusy(true); setErr('');
    try {
      const r = await call<{ token: string }>('admin/login', 'POST', { password: pw });
      setAdminToken(r.token);
      const d = await reload();
      if (!d?.isAdmin) { setAdminToken(null); setErr('Mật khẩu đúng nhưng máy chủ chưa xác nhận phiên. Kiểm tra biến SESSION_SECRET / ADMIN_PASSWORD rồi Redeploy.'); }
      setPw('');
    } catch (e: any) { setErr(e.message); }
    setBusy(false);
  };

  if (!data.isAdmin) {
    return (
      <section className="max-w-md mx-auto">
        <PageTitle eyebrow="Khu vực quản trị" title="Admin" />
        <div className="panel p-6 space-y-4">
          <div><label className="label">Mật khẩu admin</label><input className="field" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && go()} /></div>
          {err && <p className="text-sm text-rose-300">{err}</p>}
          <button className="btn btn-primary w-full" disabled={busy} onClick={go}>{busy ? 'Đang kiểm tra…' : 'Vào trang quản trị'}</button>
        </div>
      </section>
    );
  }

  return (
    <section>
      <PageTitle eyebrow="Khu vực quản trị" title="Admin" right={
        <div className="flex flex-wrap items-center gap-3">
          <Seg value={tab} onChange={setTab} options={[{ id: 'matches', label: 'Trận đấu' }, { id: 'players', label: 'Cầu thủ' }, { id: 'logo', label: 'Logo CLB' }]} />
          <button className="btn btn-ghost" onClick={async () => { setAdminToken(null); await reload(); location.hash = '#/matches'; }}><LogOut size={15} />Thoát</button>
        </div>} />
      {tab === 'matches' && <MatchesAdmin data={data} reload={reload} />}
      {tab === 'players' && <PlayersAdmin data={data} reload={reload} />}
      {tab === 'logo' && (
        <div className="panel p-6 flex flex-wrap items-center gap-6">
          <Crest own logoVer={data.logoVer} size={110} />
          <div className="space-y-2"><p className="text-sm text-mist">Logo này hiển thị cho đội nhà ở mọi trận. Nên dùng ảnh vuông, nền trong suốt.</p>
            <ImagePicker label="Chọn logo mới" mode="contain" onPick={async d => { await call('admin/logo', 'POST', { dataUrl: d }, true); reload(); }} /></div>
        </div>
      )}
    </section>
  );
}

function PlayersAdmin({ data, reload }: { data: Data; reload: () => void }) {
  const [name, setName] = useState('');
  const [note, setNote] = useState('');
  const run = async (f: () => Promise<any>, ok?: string) => { try { await f(); setNote(ok || ''); reload(); } catch (e: any) { setNote('⚠ ' + e.message); } };
  const add = async () => {
    try { const r = await call('admin/players', 'POST', { name }, true); setName(''); setNote(`Đã thêm. Username: ${r.username} · Mật khẩu: ${r.password}`); reload(); }
    catch (e: any) { setNote('⚠ ' + e.message); }
  };
  return (
    <div className="space-y-4">
      <div className="panel p-5">
        <label className="label">Thêm cầu thủ (họ tên có dấu)</label>
        <div className="flex gap-2"><input className="field" value={name} placeholder="vd: Phan Thiên Ân" onChange={e => setName(e.target.value)} onKeyDown={e => e.key === 'Enter' && add()} />
          <button className="btn btn-primary shrink-0" onClick={add}><Plus size={16} />Thêm</button></div>
        <p className="text-xs text-mist mt-2">Username tự tạo = họ tên viết liền không dấu (Phan Thiên Ân → phanthienan). Mật khẩu mặc định: fcnewgen123.</p>
        {note && <p className="text-sm text-violet-200 mt-2">{note}</p>}
      </div>
      {data.players.length === 0 ? <Empty>Chưa có cầu thủ nào.</Empty> : (
        <div className="panel divide-y divide-line/60">
          {data.players.map(p => (
            <div key={p.id} className="flex items-center gap-3 px-4 py-3">
              <Avatar p={p} size={38} />
              <div className="flex-1 min-w-0"><div className="font-semibold truncate">{p.name}</div><div className="text-xs text-mist">@{p.username}</div></div>
              <button className="btn btn-ghost !px-3" title="Đổi tên" onClick={() => { const n = prompt('Tên mới', p.name); if (n) run(() => call(`admin/players/${p.id}`, 'PUT', { name: n }, true)); }}><Pencil size={15} /></button>
              <button className="btn btn-ghost !px-3" title="Đặt lại mật khẩu về mặc định" onClick={() => confirm(`Đặt lại mật khẩu của ${p.name} về fcnewgen123?`) && run(() => call(`admin/players/${p.id}/reset`, 'POST', {}, true), 'Đã đặt lại mật khẩu')}><KeyRound size={15} /></button>
              <button className="btn btn-danger !px-3" title="Xóa" onClick={() => confirm(`Xóa cầu thủ ${p.name}?`) && run(() => call(`admin/players/${p.id}`, 'DELETE', undefined, true))}><Trash2 size={15} /></button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MatchesAdmin({ data, reload }: { data: Data; reload: () => void }) {
  const [edit, setEdit] = useState<Match | 'new' | null>(null);
  return (
    <div className="space-y-4">
      <button className="btn btn-primary" onClick={() => setEdit('new')}><Plus size={16} />Thêm trận mới</button>
      {data.matches.length === 0 ? <Empty>Chưa có trận nào. Bấm “Thêm trận mới”.</Empty> : (
        <div className="panel divide-y divide-line/60">
          {sortMatches(data.matches).map(m => { const s = score(m); return (
            <div key={m.id} className="flex items-center gap-3 px-4 py-3 text-sm">
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${m.type === 'keo' ? 'text-blue-300 border-blue-400/30 bg-blue-500/10' : 'text-violet-200 border-violet-400/40 bg-violet-500/15'}`}>{m.type === 'keo' ? 'KÈO' : 'NỘI BỘ'}</span>
              <span className="text-mist text-xs w-20">{fmtDate(m.date)}</span>
              <span className="flex-1 truncate font-semibold">{m.teamA.name} <span className="score text-xl mx-1">{s.a}–{s.b}</span> {m.teamB.name}</span>
              <button className="btn btn-ghost !px-2.5" onClick={() => setEdit(m)}><Pencil size={15} /></button>
              <button className="btn btn-danger !px-2.5" onClick={async () => { if (confirm('Xóa trận này?')) { await call(`admin/matches/${m.id}`, 'DELETE', undefined, true); reload(); } }}><Trash2 size={15} /></button>
            </div>); })}
        </div>
      )}
      {edit && <MatchEditor data={data} match={edit === 'new' ? null : edit} onClose={() => setEdit(null)} onSaved={() => { setEdit(null); reload(); }} />}
    </div>
  );
}

const uid = () => Math.random().toString(36).slice(2, 10);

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

  const switchType = (t: Match['type']) => {
    setType(t);
    if (t === 'keo') { setB([]); setGoals(g => g.map(x => x.side === 'B' ? { ...x, scorer: null, assist: null } : x)); if (nameA === 'Đội A') setNameA('FC NEW GEN'); }
    else { if (nameA === 'FC NEW GEN') setNameA('Đội A'); if (!nameB || nameB === 'Đội khách') setNameB('Đội B'); }
  };
  const toggle = (side: 'A' | 'B', id: string) => {
    const inThis = (side === 'A' ? A : B).includes(id);
    const drop = (arr: string[]) => arr.filter(x => x !== id);
    if (inThis) { side === 'A' ? setA(drop) : setB(drop); setGoals(g => g.filter(x => x.scorer !== id).map(x => x.assist === id ? { ...x, assist: null } : x)); return; }
    if (side === 'A') { setA([...A, id]); if (B.includes(id)) { setB(drop(B)); setGoals(g => g.filter(x => x.scorer !== id).map(x => x.assist === id ? { ...x, assist: null } : x)); } }
    else { setB([...B, id]); if (A.includes(id)) { setA(drop(A)); setGoals(g => g.filter(x => x.scorer !== id).map(x => x.assist === id ? { ...x, assist: null } : x)); } }
  };
  const setGoal = (id: string, patch: Partial<Goal>) => setGoals(g => g.map(x => x.id === id ? { ...x, ...patch } : x));
  const sA = goals.filter(g => g.side === 'A').length, sB = goals.filter(g => g.side === 'B').length;

  const save = async () => {
    setBusy(true);
    try {
      const valid = goals.filter(g => keo && g.side === 'B' ? true : !!g.scorer);
      const body = { type, date, teamA: { name: nameA, players: A }, teamB: { name: nameB, players: B }, goals: valid };
      await (match ? call(`admin/matches/${match.id}`, 'PUT', body, true) : call('admin/matches', 'POST', body, true));
      onSaved();
    } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  const chips = (side: 'A' | 'B', ids: string[]) => (
    <div className="flex flex-wrap gap-1.5">
      {data.players.length === 0 && <span className="text-xs text-mist">Hãy thêm cầu thủ ở tab “Cầu thủ” trước.</span>}
      {data.players.map(p => {
        const on = ids.includes(p.id), other = (side === 'A' ? B : A).includes(p.id);
        return (
          <button key={p.id} type="button" onClick={() => toggle(side, p.id)}
            className={`flex items-center gap-1.5 min-h-11 pl-2 pr-3 rounded-full border text-xs cursor-pointer transition ${on ? 'bg-violet-600/50 border-violet-300/70 text-white' : other ? 'opacity-40 border-line' : 'border-line text-mist hover:text-white hover:border-violet-400/50'}`}>
            <Avatar p={p} size={20} />{p.name}
          </button>
        );
      })}
    </div>
  );

  const goalBlock = (side: 'A' | 'B') => {
    const roster = side === 'A' ? A : B;
    const tracked = side === 'A' || !keo;
    const list = goals.filter(g => g.side === side);
    return (
      <div className="space-y-2">
        {list.map((g, i) => (
          <div key={g.id} className="flex flex-wrap items-center gap-2">
            {tracked ? (<>
              <select className="field !w-auto flex-1 min-w-[8rem]" value={g.scorer || ''} onChange={e => setGoal(g.id, { scorer: e.target.value || null, assist: g.assist === e.target.value ? null : g.assist })}>
                <option value="">Ghi bàn…</option>{roster.map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}
              </select>
              <select className="field !w-auto flex-1 min-w-[8rem]" value={g.assist || ''} onChange={e => setGoal(g.id, { assist: e.target.value || null })}>
                <option value="">Kiến tạo: không</option>{roster.filter(id => id !== g.scorer).map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}
              </select>
            </>) : <div className="field !py-1.5 text-mist">Bàn thắng #{i + 1} của {nameB || 'đối thủ'}</div>}
            <button type="button" className="w-11 h-11 grid place-items-center text-rose-300 hover:bg-rose-500/15 rounded-lg cursor-pointer" aria-label="Xóa bàn" onClick={() => setGoals(gs => gs.filter(x => x.id !== g.id))}><X size={16} /></button>
          </div>
        ))}
        <button type="button" className="btn btn-ghost !text-xs" onClick={() => setGoals(gs => [...gs, { id: uid(), side, scorer: null, assist: null }])}><Plus size={14} />{tracked ? 'Thêm bàn thắng' : 'Thêm bàn của đối thủ'}</button>
      </div>
    );
  };

  return (
    <Modal wide title={match ? 'Sửa trận đấu' : 'Thêm trận mới'} onClose={onClose}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-end gap-4">
          <div><label className="label">Loại trận</label><Seg value={type} onChange={switchType} options={[{ id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội Bộ' }]} /></div>
          <div><label className="label">Ngày</label><input type="date" className="field" value={date} onChange={e => setDate(e.target.value)} /></div>
          <div className="ml-auto score text-5xl">{sA} – {sB}</div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div className="space-y-3">
            <div><label className="label">{keo ? 'Đội mình' : 'Tên Đội A'}</label><input className="field" value={nameA} onChange={e => setNameA(e.target.value)} /></div>
            <div><label className="label">Đội hình {keo ? 'ra sân' : 'Đội A'} ({A.length})</label>{chips('A', A)}</div>
          </div>
          <div className="space-y-3">
            <div><label className="label">{keo ? 'Tên đội đối thủ' : 'Tên Đội B'}</label><input className="field" value={nameB} placeholder={keo ? 'vd: FC Hải Châu' : 'Đội B'} onChange={e => setNameB(e.target.value)} /></div>
            {!keo && <div><label className="label">Đội hình Đội B ({B.length})</label>{chips('B', B)}</div>}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-5">
          <div><div className="eyebrow mb-2">Bàn thắng · {nameA || 'Đội A'}</div>{goalBlock('A')}</div>
          <div><div className="eyebrow mb-2">Bàn thắng · {nameB || 'Đội B'}</div>{goalBlock('B')}</div>
        </div>

        {err && <p className="text-sm text-rose-300">{err}</p>}
        <div className="flex justify-end gap-2">
          <button className="btn btn-ghost" onClick={onClose}>Hủy</button>
          <button className="btn btn-primary" disabled={busy} onClick={save}>{busy ? 'Đang lưu…' : 'Lưu trận đấu'}</button>
        </div>
      </div>
    </Modal>
  );
}
