import { useRef, useState } from 'react';
import { BallotAdmin } from './BallotAdmin';
import { TournamentAdmin } from './TournamentAdmin';
import { Check, ChevronDown, KeyRound, LogOut, Pencil, Plus, Search, Trash2, X, UserRound } from 'lucide-react';
import { call, fmtDate, norm, POSITIONS, score, setAdminToken, sortMatches, today, useSwipe, type Data, type Goal, type Match, type Player, GUEST, GUEST_NAME } from '../lib';
import { infoMap, playerMatch, shownScore } from '../rules';
import { Avatar, Crest, Empty, LogoPicker, Modal, Ovr, PageTitle, Seg, TypeTag } from './ui';

const TABS = [{ id: 'matches', label: 'Trận đấu' }, { id: 'players', label: 'Cầu thủ' }, { id: 'ballon', label: 'Bóng vàng' }, { id: 'logo', label: 'Logo CLB' }, { id: 'giai', label: 'Giải đấu' }] as const;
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
        <PageTitle title="Admin" />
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
      <PageTitle title="Admin" right={
        <button className="btn btn-ghost" onClick={async () => { setAdminToken(null); await reload(); location.hash = '#/matches'; }}><LogOut size={15} />Thoát</button>} />
      <div className="mb-5"><Seg full value={tab} onChange={go} options={TABS.map(t => ({ id: t.id, label: t.label + (t.id === 'players' ? ` (${data.players.length})` : t.id === 'matches' ? ` (${data.matches.length})` : '') }))} /></div>
      <p className="text-xs text-mist mb-4 sm:hidden">Vuốt trái hoặc phải để đổi mục.</p>
      <div ref={body} className="swipe-area min-h-[50dvh]">
        <div key={tab} className={anim}>
          {tab === 'matches' && <MatchesAdmin data={data} reload={reload} />}
          {tab === 'players' && <PlayersAdmin data={data} reload={reload} />}
          {tab === 'ballon' && <BallotAdmin data={data} reload={reload} />}
          {tab === 'giai' && <TournamentAdmin data={data} reload={reload} />}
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
              <TierControl p={p} data={data} onSet={t => run(() => call(`admin/players/${p.id}`, 'PUT', { startTier: t }, true), `Đã đặt Overall khởi điểm của ${p.name} là ${t}X`)}
                onManual={t => run(() => call(`admin/players/${p.id}`, 'PUT', { manualTier: t }, true), t ? `Đã đặt mốc Overall của ${p.name} là ${t}X, các trận sau vẫn tự thăng giáng` : `Đã bỏ mốc Overall của ${p.name}`)} />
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

/** Admin đặt Overall khởi điểm (tự thăng/giáng theo trận) hoặc chỉnh Overall thủ công (cố định, bỏ qua thăng/giáng) */
function TierControl({ p, data, onSet, onManual }: { p: Player; data: Data; onSet: (t: number) => void; onManual: (t: number | null) => void }) {
  const cur = infoMap([p], data.matches).get(p.id)!.tier;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Ovr tier={cur} className="text-2xl" />
      <select className="field !w-auto !py-1" aria-label={`Overall khởi điểm của ${p.name}`} value={p.startTier ?? 7} onChange={e => onSet(Number(e.target.value))}>
        {[6, 7, 8, 9].map(t => <option key={t} value={t}>Khởi điểm {t}X</option>)}
      </select>
      <select className="field !w-auto !py-1" aria-label={`Overall thủ công của ${p.name}`} value={p.manualTier ?? ''} onChange={e => onManual(e.target.value ? Number(e.target.value) : null)}>
        <option value="">Không đặt mốc (tự động)</option>
        {[6, 7, 8, 9].map(t => <option key={t} value={t}>Đặt mốc {t}X</option>)}
      </select>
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
                <TypeTag type={m.type} />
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

/** Chọn đội hình: tìm tên, chạm cả dòng để chọn. Nội bộ / Derby: mỗi người có nút A / B. */
function LineupPicker({ players, dual, labelA, labelB, A, B, guestA, guestB, onToggle, onGuest, onAll, onClear }: {
  players: Player[]; dual: boolean; labelA: string; labelB: string; A: string[]; B: string[]; guestA: boolean; guestB: boolean;
  onToggle: (side: 'A' | 'B', id: string) => void; onGuest: (side: 'A' | 'B') => void; onAll: () => void; onClear: () => void;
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
        {!dual && <button type="button" className="btn btn-ghost" onClick={onAll}>Chọn tất cả</button>}
        <button type="button" className="btn btn-ghost" onClick={onClear}>Bỏ chọn</button>
      </div>
      <p className="text-sm text-violet-200" role="status">{dual ? `A (${labelA}): ${A.length}${guestA ? ' + ' + GUEST_NAME : ''} · B (${labelB}): ${B.length}${guestB ? ' + ' + GUEST_NAME : ''}` : `Đã chọn ${A.length} cầu thủ`}</p>
      {players.length === 0 && <p className="text-sm text-mist">Hãy thêm cầu thủ ở mục Cầu thủ trước.</p>}
      <ul className="max-h-72 overflow-y-auto overscroll-contain rounded-xl border border-line divide-y divide-line/50 bg-black/20">
        {dual && (
          <li className={`flex items-center gap-3 px-3 min-h-12 transition-colors ${guestA ? 'bg-violet-600/20' : guestB ? 'bg-blue-600/20' : 'bg-sky-400/5'}`}>
            <span className="w-8 h-8 shrink-0 grid place-items-center rounded-full bg-sky-500/20 border border-sky-300/40 text-sky-200"><UserRound size={16} aria-hidden /></span>
            <span className="flex-1 min-w-0"><span className="block font-medium break-words">{GUEST_NAME}</span><span className="block text-xs text-mist">Không có tài khoản, không chấm điểm. Chọn được cho cả hai đội.</span></span>
            {(['A', 'B'] as const).map(side => {
              const on = side === 'A' ? guestA : guestB;
              return <button key={side} type="button" aria-pressed={on} aria-label={`${GUEST_NAME} vào ${side === 'A' ? labelA : labelB}`} onClick={() => onGuest(side)}
                className={`w-11 h-11 shrink-0 rounded-lg border font-bold cursor-pointer transition-colors ${on ? (side === 'A' ? 'bg-violet-500 border-violet-300 text-white' : 'bg-blue-500 border-blue-300 text-white') : 'border-line text-mist hover:text-white'}`}>{side}</button>;
            })}
          </li>
        )}
        {list.length === 0 && players.length > 0 && <li className="p-4 text-sm text-mist">Không tìm thấy.</li>}
        {list.map(p => {
          const inA = A.includes(p.id), inB = B.includes(p.id);
          if (!dual) return (
            <li key={p.id}>
              <button type="button" aria-pressed={inA} onClick={() => onToggle('A', p.id)} className={`w-full min-h-12 flex items-center gap-3 px-3 text-left cursor-pointer transition-colors ${inA ? 'bg-violet-600/25' : 'hover:bg-white/5'}`}>
                <Avatar p={p} size={32} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
                <span className={`w-6 h-6 rounded-md border grid place-items-center transition-colors ${inA ? 'bg-violet-500 border-violet-300' : 'border-line'}`}>{inA && <Check size={14} />}</span>
              </button>
            </li>
          );
          return (
            <li key={p.id} className={`flex items-center gap-3 px-3 min-h-12 transition-colors ${inA ? 'bg-violet-600/20' : inB ? 'bg-blue-600/20' : ''}`}>
              <Avatar p={p} size={32} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
              {(['A', 'B'] as const).map(side => {
                const on = side === 'A' ? inA : inB;
                return <button key={side} type="button" aria-pressed={on} aria-label={`${p.name} vào ${side === 'A' ? labelA : labelB}`} onClick={() => onToggle(side, p.id)}
                  className={`w-11 h-11 rounded-lg border font-bold cursor-pointer transition-colors ${on ? (side === 'A' ? 'bg-violet-500 border-violet-300 text-white' : 'bg-blue-500 border-blue-300 text-white') : 'border-line text-mist hover:text-white'}`}>{side}</button>;
              })}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

const KINDS = [{ id: 'normal', label: 'Bàn thắng' }, { id: 'pen', label: 'Penalty (P)' }, { id: 'og', label: 'Phản lưới (OG)' }] as const;

function MatchEditor({ data, match, onClose, onSaved }: { data: Data; match: Match | null; onClose: () => void; onSaved: () => void }) {
  const [type, setType] = useState<Match['type']>(match?.type || 'keo');
  const [date, setDate] = useState(match?.date || today());
  const [size, setSize] = useState<5 | 7>(match?.size || 7);
  const [nameA, setNameA] = useState(match?.teamA.name || 'FC NEW GEN');
  const [nameB, setNameB] = useState(match?.teamB.name || '');
  const [A, setA] = useState<string[]>(match?.teamA.players || []);
  const [B, setB] = useState<string[]>(match?.teamB.players || []);
  const [guestA, setGuestA] = useState(!!match?.teamA.guest);
  const [guestB, setGuestB] = useState(!!match?.teamB.guest);
  const [goals, setGoals] = useState<Goal[]>((match?.goals || []).map(g => ({ ...g, kind: g.kind || 'normal' })));
  const [scores, setScores] = useState<Record<string, string>>(Object.fromEntries(Object.entries(match?.scores || {}).map(([k, v]) => [k, String(v)])));
  const [posOv, setPosOv] = useState<Record<string, string[]>>(match?.positions || {});
  const [openPos, setOpenPos] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const dual = type !== 'keo';            // đội B có cầu thủ của mình (nội bộ, derby)
  const pl = (id: string) => data.players.find(p => p.id === id);
  const labelA = type === 'noibo' ? nameA || 'Đội A' : 'Đội mình';
  const labelB = type === 'noibo' ? nameB || 'Đội B' : 'Đối thủ';

  const dropFrom = (ids: string[]) => setGoals(g => g.filter(x => !(x.scorer && ids.includes(x.scorer))).map(x => x.assist && ids.includes(x.assist) ? { ...x, assist: null } : x));
  // bỏ Cầu Ngoài của một đội: xóa các bàn do Cầu Ngoài ghi và kiến tạo của họ ở đội đó
  const dropGuest = (side: 'A' | 'B') => setGoals(g => g.filter(x => !(x.side === side && x.scorer === GUEST)).map(x => x.side === side && x.assist === GUEST ? { ...x, assist: null } : x));
  const toggleGuest = (side: 'A' | 'B') => { const on = side === 'A' ? guestA : guestB; (side === 'A' ? setGuestA : setGuestB)(!on); if (on) dropGuest(side); };
  const switchType = (t: Match['type']) => {
    setType(t);
    if (t === 'keo') { setB([]); setGuestA(false); setGuestB(false); setGoals(g => g.filter(x => x.scorer !== GUEST).map(x => ({ ...x, assist: x.assist === GUEST ? null : x.assist, ...(x.side === 'B' ? { scorer: null, assist: null } : {}) }))); }
    if (t === 'noibo') setGoals(g => g.filter(x => !(x.side === 'B' && !x.scorer)));
    setNameA(n => t === 'noibo' ? (n === 'FC NEW GEN' ? 'Đội A' : n) : (n === 'Đội A' ? 'FC NEW GEN' : n));
    setNameB(n => t === 'noibo' ? (['', 'Đội khách', 'Đối thủ'].includes(n) ? 'Đội B' : n) : t === 'derby' ? (['', 'Đội B', 'Đội khách'].includes(n) ? 'Đối thủ' : n) : (['Đội B', 'Đối thủ'].includes(n) ? '' : n));
  };
  const toggle = (side: 'A' | 'B', id: string) => {
    const mine = side === 'A' ? A : B;
    if (mine.includes(id)) { side === 'A' ? setA(A.filter(x => x !== id)) : setB(B.filter(x => x !== id)); dropFrom([id]); return; }
    if (side === 'A') { setA([...A, id]); if (B.includes(id)) { setB(B.filter(x => x !== id)); dropFrom([id]); } }
    else { setB([...B, id]); if (A.includes(id)) { setA(A.filter(x => x !== id)); dropFrom([id]); } }
  };
  const setGoal = (id: string, patch: Partial<Goal>) => setGoals(g => g.map(x => x.id === id ? { ...x, ...patch } : x));
  const sA = goals.filter(g => (g.kind === 'og' ? g.side === 'B' : g.side === 'A')).length;
  const sB = goals.length - sA;

  const save = async () => {
    const generic = (g: Goal) => g.side === 'B' && type !== 'noibo';
    if (goals.some(g => !g.scorer && !generic(g))) { setErr('Có bàn thắng chưa chọn cầu thủ. Hãy chọn người ghi bàn hoặc xóa bàn đó.'); return; }
    setBusy(true);
    try {
      const b = { type, date, size, teamA: { name: nameA, players: A, guest: dual && guestA }, teamB: { name: nameB, players: B, guest: dual && guestB }, goals, positions: Object.fromEntries(Object.entries(posOv).filter(([k, v]) => v.length && (A.includes(k) || B.includes(k)))), scores: Object.fromEntries(Object.entries(scores).filter(([k, v]) => v.trim() !== '' && (A.includes(k) || B.includes(k))).map(([k, v]) => [k, Number(v.replace(',', '.'))])) };
      await (match ? call(`admin/matches/${match.id}`, 'PUT', b, true) : call('admin/matches', 'POST', b, true));
      onSaved();
    } catch (e: any) { setErr(e.message); setBusy(false); }
  };

  const goalBlock = (side: 'A' | 'B') => {
    const roster = side === 'A' ? A : B;
    const guestOn = dual && (side === 'A' ? guestA : guestB);
    const generic = side === 'B' && type !== 'noibo';   // có thể là người của đội đối thủ
    const list = goals.filter(g => g.side === side);
    const title = side === 'A' ? nameA || 'Đội A' : nameB || 'Đội B';
    return (
      <div className="space-y-3 min-w-0">
        <div className="eyebrow break-words">{title} · {list.length} mục</div>
        {list.map(g => {
          const kind = g.kind || 'normal';
          return (
            <div key={g.id} className="rounded-xl border border-line bg-black/20 p-3 flex gap-2 items-start">
              <div className="flex-1 min-w-0 grid gap-2">
                <select className="field" aria-label="Loại bàn" value={kind} onChange={e => setGoal(g.id, { kind: e.target.value as Goal['kind'], assist: e.target.value === 'normal' ? g.assist : null })}>
                  {KINDS.map(k => <option key={k.id} value={k.id}>{k.label}</option>)}
                </select>
                {(roster.length > 0 || guestOn || !generic) ? (
                  <select className="field" aria-label={kind === 'og' ? 'Cầu thủ phản lưới' : 'Người ghi bàn'} value={g.scorer || ''} onChange={e => setGoal(g.id, { scorer: e.target.value || null, assist: g.assist === e.target.value ? null : g.assist })}>
                    <option value="">{generic ? (kind === 'og' ? 'OG (cầu thủ đối thủ)' : 'Đối thủ') : (kind === 'og' ? 'Chọn cầu thủ phản lưới' : 'Chọn người ghi bàn')}</option>
                    {roster.map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}
                    {guestOn && <option value={GUEST}>{GUEST_NAME}</option>}
                  </select>
                ) : <p className="min-h-11 flex items-center text-sm text-mist">{kind === 'og' ? 'OG (cầu thủ đối thủ)' : 'Đối thủ'}</p>}
                {kind === 'normal' && (roster.length > 0 || guestOn) && (
                  <select className="field" aria-label="Người kiến tạo" value={g.assist || ''} onChange={e => setGoal(g.id, { assist: e.target.value || null })}>
                    <option value="">Không có kiến tạo</option>{roster.filter(id => id !== g.scorer).map(id => <option key={id} value={id}>{pl(id)?.name}</option>)}{guestOn && g.scorer !== GUEST && <option value={GUEST}>{GUEST_NAME}</option>}
                  </select>
                )}
                {kind === 'og' && <p className="text-xs text-mist">Phản lưới: bàn được tính cho đội còn lại, không tính bàn hay kiến tạo cho ai.</p>}
              </div>
              <button type="button" className="shrink-0 w-11 h-11 grid place-items-center text-rose-300 hover:bg-rose-500/15 rounded-lg cursor-pointer" aria-label="Xóa bàn thắng" onClick={() => setGoals(gs => gs.filter(x => x.id !== g.id))}><X size={16} /></button>
            </div>
          );
        })}
        <button type="button" className="btn btn-ghost" onClick={() => setGoals(gs => [...gs, { id: uid(), side, kind: 'normal', scorer: null, assist: null }])}><Plus size={14} />Thêm bàn thắng</button>
      </div>
    );
  };

  return (
    <Modal wide title={match ? 'Sửa trận đấu' : 'Thêm trận mới'} onClose={onClose}>
      <div className="space-y-7">
        <section className="space-y-4">
          <h3 className="eyebrow">1. Loại trận và ngày</h3>
          <div><span className="label">Loại trận</span><Seg full value={type} onChange={switchType} options={[{ id: 'keo', label: 'Kèo' }, { id: 'derby', label: 'Derby' }, { id: 'noibo', label: 'Nội bộ' }]} /></div>
          <p className="text-xs text-mist">{type === 'keo' ? 'Đối thủ là đội ngoài, chỉ ghi tên đội.' : type === 'derby' ? 'Đối thủ là đội ngoài nhưng có cầu thủ của CLB. Bàn của người ngoài ghi chung là “Đối thủ”.' : 'Hai đội đều là cầu thủ của CLB.'}</p>
          <div className="flex flex-wrap items-end gap-4">
            <div className="min-w-[10rem]"><label className="label" htmlFor="md">Ngày</label><input id="md" type="date" className="field" value={date} onChange={e => setDate(e.target.value)} /></div>
            <div><span className="label">Sân</span><Seg value={String(size)} onChange={v => setSize(Number(v) as 5 | 7)} options={[{ id: '5', label: 'Sân 5' }, { id: '7', label: 'Sân 7' }]} /></div>
            <div className="ml-auto text-right"><div className="score text-5xl" aria-label={`Tỉ số ${sA} ${sB}`}>{sA} – {sB}</div></div>
          </div>
        </section>

        <section className="space-y-4">
          <h3 className="eyebrow">2. Tên đội</h3>
          <div className="grid sm:grid-cols-2 gap-4">
            <div><label className="label" htmlFor="na">{type === 'noibo' ? 'Tên Đội A' : 'Đội mình'}</label><input id="na" className="field" value={nameA} onChange={e => setNameA(e.target.value)} /></div>
            <div><label className="label" htmlFor="nb">{type === 'noibo' ? 'Tên Đội B' : 'Đội đối thủ'}</label><input id="nb" className="field" value={nameB} placeholder={type === 'keo' ? 'Tên đội khách' : type === 'derby' ? 'Đối thủ' : 'Đội B'} onChange={e => setNameB(e.target.value)} /></div>
          </div>
        </section>

        <section className="space-y-3">
          <h3 className="eyebrow">3. Đội hình {dual ? '(A và B)' : 'đội mình'}</h3>
          <LineupPicker players={data.players} dual={dual} labelA={labelA} labelB={labelB} A={A} B={B} guestA={guestA} guestB={guestB} onToggle={toggle} onGuest={toggleGuest}
            onAll={() => setA(data.players.map(p => p.id))}
            onClear={() => { setA([]); setB([]); setGuestA(false); setGuestB(false); setGoals(g => g.filter(x => x.side === 'B' && type !== 'noibo').map(x => ({ ...x, scorer: null, assist: null }))); }} />
        </section>

        <section className="space-y-4">
          <h3 className="eyebrow">4. Bàn thắng, penalty, phản lưới</h3>
          <div className="grid md:grid-cols-2 gap-6">{goalBlock('A')}{goalBlock('B')}</div>
        </section>

        <section className="space-y-3">
          <h3 className="eyebrow">5. Vị trí và điểm từng cầu thủ (tuỳ chọn)</h3>
          <p className="text-xs text-mist">Bấm vào vị trí để đổi vị trí thi đấu trận này (tối đa 3, dùng khi cầu thủ đá trái sở trường). Điểm tự tính theo vị trí mới. Ô điểm trống = tự tính, nhập 0–10 để ghi đè.</p>
          <ul className="rounded-xl border border-line divide-y divide-line/50 bg-black/20">
            {[...A, ...B].map(id => {
              const p = pl(id); if (!p) return null;
              const draft: Match = { id: 'draft', type, date, createdAt: 0, size, teamA: { name: nameA, players: A }, teamB: { name: nameB, players: B }, goals, positions: posOv };
              const auto = playerMatch(p, draft);
              const ov = posOv[id];
              const eff = ov?.length ? ov : (p.positions || []);
              const open = openPos === id;
              const toggle = (pos: string) => {
                const next = eff.includes(pos) ? eff.filter(x => x !== pos) : [...eff, pos];
                if (next.length > 3) { setErr('Tối đa 3 vị trí cho một trận, hãy bỏ một vị trí trước.'); return; }
                setErr('');
                setPosOv(o => { const n = { ...o }; if (next.length) n[id] = next; else delete n[id]; return n; });
              };
              return (
                <li key={id} className="px-3 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <Avatar p={p} size={30} />
                    <div className="flex-1 min-w-0">
                      <div className="font-medium leading-tight break-words">{p.name}</div>
                      <button type="button" aria-expanded={open} aria-label={`Chỉnh vị trí của ${p.name}`} onClick={() => setOpenPos(open ? null : id)} className="mt-1 min-h-8 flex flex-wrap items-center gap-1 cursor-pointer touch-manipulation">
                        {eff.length ? eff.map(x => <span key={x} className={`tag !text-[.68rem] ${ov?.length ? 'bg-amber-500/20 text-amber-100 border-amber-400/50' : 'bg-violet-500/20 text-violet-100 border-violet-400/45'}`}><span>{x}</span></span>) : <span className="text-xs text-mist">Chưa có vị trí</span>}
                        <ChevronDown size={14} className={`text-mist transition-transform ${open ? 'rotate-180' : ''}`} />
                      </button>
                    </div>
                    <div className="shrink-0 w-[4.5rem] text-center">
                      <input className="field !w-full !px-1 !py-1 text-center" inputMode="decimal" aria-label={`Điểm thủ công của ${p.name}`} placeholder="Auto" value={scores[id] ?? ''} onChange={e => setScores(sc => ({ ...sc, [id]: e.target.value }))} />
                      <div className="mt-0.5 text-[.68rem] text-mist">Tự tính {auto ? shownScore(auto.total).toFixed(1) : '–'}</div>
                    </div>
                  </div>
                  {open && (
                    <div className="mt-2 pt-2 border-t border-line/50">
                      <div className="flex items-center justify-between gap-2 mb-2 text-xs text-mist">
                        <span>Vị trí trận này ({eff.length}/3)</span>
                        {ov?.length ? <button type="button" className="font-semibold text-violet-200 cursor-pointer min-h-8" onClick={() => setPosOv(o => { const n = { ...o }; delete n[id]; return n; })}>Dùng vị trí yêu thích</button> : null}
                      </div>
                      <div className="grid grid-cols-5 sm:grid-cols-7 gap-1.5">
                        {POSITIONS.map(pos => { const on = eff.includes(pos); return (
                          <button key={pos} type="button" aria-pressed={on} onClick={() => toggle(pos)} className={`relative min-h-10 rounded-lg border text-xs font-bold cursor-pointer touch-manipulation transition-colors ${on ? 'bg-violet-500 border-violet-300 text-white' : 'border-line text-mist hover:text-white'}`}>
                            {pos}{on && <span className="absolute -top-1 -right-1 w-4 h-4 grid place-items-center rounded-full bg-white text-[#2a1a85] text-[.6rem] font-extrabold">{eff.indexOf(pos) + 1}</span>}
                          </button>); })}
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
            {A.length + B.length === 0 && <li className="p-4 text-sm text-mist">Hãy chọn đội hình trước.</li>}
          </ul>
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
