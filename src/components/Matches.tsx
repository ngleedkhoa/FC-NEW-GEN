import { useState } from 'react';
import { Form } from './Form';
import { ChevronDown, CircleDot, Send, Target, Trash2, CalendarDays, Star, Undo2, UserRound } from 'lucide-react';
import { call, fmtDate, goalSide, inRange, score, shortName, sortMatches, type Data, type Goal, type Match, GUEST, GUEST_NAME } from '../lib';
import { Avatar, Crest, DateFilter, Empty, Seg, TypeTag } from './ui';
import { Hero } from './Hero';
import { mvpOf, playerMatch, shownScore } from '../rules';

type Props = { data: Data; reload: () => void; isAdmin: boolean };
type Filter = 'all' | 'keo' | 'noibo';

/** Bên nào dùng logo CLB: đội mình luôn là A; nội bộ thì cả hai */
export const isOwn = (m: Match, side: 'A' | 'B') => side === 'A' || m.type === 'noibo';

export function Matches({ data, reload, isAdmin }: Props) {
  const [type, setType] = useState<Filter>('all');
  const [view, setView] = useState<'matches' | 'form'>('matches');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = sortMatches(data.matches).filter(m => (type === 'all' || (type === 'keo' ? m.type !== 'noibo' : m.type === 'noibo')) && inRange(m, from, to));

  return (
    <section>
      <Hero data={data} last={sortMatches(data.matches)[0]} />
      <div className="mb-6"><Seg full value={view} onChange={setView} options={[{ id: 'matches', label: 'Các trận đấu' }, { id: 'form', label: 'Phong độ đội' }]} /></div>
      {view === 'form' ? <Form data={data} /> : <>
      <h2 className="h-section font-extrabold text-2xl mb-4">Các trận đấu</h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất cả' }, { id: 'keo', label: 'Kèo' }, { id: 'noibo', label: 'Nội bộ' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {list.length === 0 ? (
        <Empty>{data.matches.length ? 'Không có trận nào trong bộ lọc này.' : 'Chưa có trận đấu nào.'}</Empty>
      ) : (
        <div className="grid gap-4">{list.map((m, i) => <MatchCard key={m.id} i={i} m={m} data={data} reload={reload} isAdmin={isAdmin} />)}</div>
      )}
      </>}
    </section>
  );
}

function MatchCard({ m, i, data, reload, isAdmin }: { m: Match; i: number; data: Data; reload: () => void; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const s = score(m);
  const count = data.comments.filter(c => c.matchId === m.id).length;
  const res = m.type === 'noibo' ? null : s.a > s.b ? { t: 'Thắng', c: 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40', r: '#34d399' } : s.a < s.b ? { t: 'Thua', c: 'text-rose-300 bg-rose-500/15 border-rose-400/40', r: '#fb7185' } : { t: 'Hòa', c: 'text-slate-200 bg-slate-500/20 border-slate-400/40', r: '#94a3b8' };

  return (
    <article className="panel lift overflow-hidden" style={{ ['--i' as any]: Math.min(i, 8), borderColor: res ? `${res.r}55` : undefined }}>
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setSeen(true); }} className="block w-full text-left cursor-pointer">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-6 py-2.5 bg-black/25 border-b border-line text-xs">
          <div className="flex items-center gap-3 min-w-0">
            <TypeTag type={m.type} />
            <span className="flex items-center gap-1.5 text-mist"><CalendarDays size={13} aria-hidden />{fmtDate(m.date)}{m.size ? ` · Sân ${m.size}` : ''}</span>
          </div>
          {res && <span className={`tag ${res.c}`}><span>{res.t}</span></span>}
        </div>

        <div className="px-3 sm:px-6 pt-5 pb-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
            {(['A', 'B'] as const).map((side, k) => {
              const team = side === 'A' ? m.teamA : m.teamB;
              const badge = (
                <div key={side} className="flex flex-col items-center gap-2 text-center min-w-0">
                  <div className="w-12 h-12 sm:w-[72px] sm:h-[72px] [&>*]:w-full! [&>*]:h-full!"><Crest own={isOwn(m, side)} logoVer={data.logoVer} size={72} /></div>
                  <span className="font-bold text-sm sm:text-lg leading-snug break-words max-w-full">{team.name}</span>
                </div>
              );
              return k === 0 ? [badge,
                <div key="sc" className="flex flex-col items-center gap-1">
                  <div className="scoreboard flex items-center gap-2 sm:gap-5">
                    <span className="score text-4xl sm:text-6xl">{s.a}</span>
                    <span className="text-violet-300/60 font-bold">:</span>
                    <span className="score text-4xl sm:text-6xl">{s.b}</span>
                  </div>
                  <span className="text-[.68rem] font-bold text-mist/80 tracking-wide">KẾT THÚC</span>
                </div>] : badge;
            })}
          </div>
          <div className="mt-3 flex items-center justify-center gap-1.5 text-xs text-mist">
            {open ? 'Thu gọn' : 'Chạm để xem ghi bàn, kiến tạo'}{count > 0 && <span> · {count} bình luận</span>}
            <ChevronDown size={14} aria-hidden className={`transition-transform duration-300 ${open ? 'rotate-180' : ''}`} />
          </div>
        </div>
      </button>
      <div className={`reveal ${open ? 'open' : ''}`}><div>{seen && <Details m={m} data={data} reload={reload} isAdmin={isAdmin} />}</div></div>
    </article>
  );
}

function Details({ m, data, reload, isAdmin }: { m: Match; data: Data; reload: () => void; isAdmin: boolean }) {
  const [tab, setTab] = useState<'goals' | 'lineup' | 'comments'>('goals');
  const comments = data.comments.filter(c => c.matchId === m.id).sort((a, b) => a.at - b.at);
  return (
    <div className="border-t border-line bg-black/15 px-4 sm:px-6 py-5">
      <div className="mb-5"><Seg full value={tab} onChange={setTab} options={[{ id: 'goals', label: 'Ghi bàn' }, { id: 'lineup', label: 'Đội hình' }, { id: 'comments', label: `Bình luận (${comments.length})` }]} /></div>
      <div key={tab} className="page-in">
        {tab === 'goals' && <Goals m={m} data={data} />}
        {tab === 'lineup' && <Lineup m={m} data={data} />}
        {tab === 'comments' && <Comments m={m} data={data} comments={comments} reload={reload} isAdmin={isAdmin} />}
      </div>
    </div>
  );
}

/** Nội dung 1 bàn: Tên rút gọn / Tên (P) / Tên (OG) / Đối thủ / OG */
function GoalRow({ g, data, idx }: { g: Goal; data: Data; idx: number }) {
  const nm = (id: string | null) => { if (id === GUEST) return GUEST_NAME; const n = data.players.find(p => p.id === id)?.name; return n ? shortName(n) : null; };
  const who = nm(g.scorer);
  const kind = g.kind || 'normal';
  const Icon = kind === 'og' ? Undo2 : kind === 'pen' ? Target : CircleDot;
  const text = kind === 'og' ? (who ? `${who} (OG)` : 'OG') : kind === 'pen' ? `${who || 'Đối thủ'} (P)` : who || 'Đối thủ';
  return (
    <li className="flex gap-2.5 rise" style={{ ['--i' as any]: idx }}>
      <Icon size={17} aria-hidden className={`mt-0.5 shrink-0 ${kind === 'og' ? 'text-rose-300' : kind === 'pen' ? 'text-sky-300' : 'text-violet-300'}`} />
      <div className="min-w-0">
        <div className={`font-semibold break-words ${kind === 'og' ? 'text-rose-200' : ''}`}>{text}</div>
        {g.assist && <div className="text-xs text-mist mt-0.5 break-words">Kiến tạo: <span className="text-violet-200 font-semibold">{nm(g.assist)}</span></div>}
      </div>
    </li>
  );
}

function Goals({ m, data }: { m: Match; data: Data }) {
  const s = score(m);
  const hasSpecial = m.goals.some(g => g.kind === 'pen' || g.kind === 'og');
  return (
    <div>
      <div className="grid grid-cols-2 gap-3 sm:gap-6">
        {(['A', 'B'] as const).map(side => {
          const team = side === 'A' ? m.teamA : m.teamB;
          const goals = m.goals.filter(g => g.side === side);
          return (
            <div key={side} className="min-w-0">
              <div className="eyebrow mb-3 break-words text-[.82rem]">{team.name} · {side === 'A' ? s.a : s.b} bàn</div>
              {goals.length === 0 ? <p className="text-sm text-mist/70">Không có bàn thắng ghi tên</p> : (
                <ul className="space-y-3">{goals.map((g, k) => <GoalRow key={g.id} g={g} data={data} idx={k} />)}</ul>
              )}
            </div>
          );
        })}
      </div>
      {hasSpecial && <p className="mt-5 text-xs text-mist">(P) penalty · (OG) phản lưới, bàn này được tính cho đội còn lại.</p>}
    </div>
  );
}

/** Vòng tròn điểm: >=7 xanh lá, <7 cam, <6 đỏ, cao nhất trận xanh dương + sao */
function ScoreDot({ v, top }: { v: number; top: boolean }) {
  const c = top ? 'bg-sky-500 border-sky-300 text-white' : v >= 7 ? 'bg-emerald-500 border-emerald-300 text-white' : v >= 6 ? 'bg-orange-500 border-orange-300 text-white' : 'bg-rose-500 border-rose-300 text-white';
  return (
    <span className="relative inline-flex shrink-0">
      <span aria-label={`Điểm trận ${v.toFixed(1)}${top ? ', cao nhất trận' : ''}`} className={`grid place-items-center min-w-8 h-8 px-1 rounded-full border text-[.78rem] font-extrabold leading-none tabular-nums ${c}`}>{v >= 10 ? '10' : v.toFixed(1)}</span>
      {top && <Star size={13} aria-hidden className="absolute -top-1.5 -right-1.5 text-amber-300 fill-amber-300 drop-shadow" />}
    </span>
  );
}

function Lineup({ m, data }: { m: Match; data: Data }) {
  const pl = (id: string) => data.players.find(p => p.id === id);
  const sc = new Map<string, number>();
  for (const id of [...m.teamA.players, ...m.teamB.players]) {
    const p = pl(id); const r = p && playerMatch(p, m);
    if (r) sc.set(id, shownScore(r.total));
  }
  const mvp = mvpOf(m, data.players);
  const block = (title: string, ids: string[], emptyText: string, guest?: boolean) => (
    <div className="min-w-0">
      <div className="eyebrow mb-3 break-words">{title}</div>
      {ids.length === 0 && !guest ? <p className="text-sm text-mist/70">{emptyText}</p> : (
        <ul className="flex flex-wrap gap-2">
          {ids.map(id => { const v = sc.get(id); return (
            <li key={id} className="flex items-center gap-2 pl-1 pr-1.5 py-1 rounded-full bg-violet-500/10 border border-line text-sm">
              <Avatar p={pl(id)} size={26} /><span className="break-words">{shortName(pl(id)?.name || '')}</span>
              {v !== undefined && <ScoreDot v={v} top={id === mvp} />}
            </li>); })}
          {guest && <li className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-sky-400/10 border border-sky-300/30 text-sm"><span className="w-[26px] h-[26px] grid place-items-center rounded-full bg-sky-500/25 text-sky-200"><UserRound size={14} aria-hidden /></span>{GUEST_NAME}</li>}
        </ul>
      )}
    </div>
  );
  return (
    <div className="grid grid-cols-2 gap-3 sm:gap-6">
      {block(m.teamA.name, m.teamA.players, 'Chưa có đội hình', m.teamA.guest)}
      {m.type !== 'keo' && block(m.teamB.name, m.teamB.players, 'Không có cầu thủ của CLB', m.teamB.guest)}
    </div>
  );
}

function Comments({ m, data, comments, reload, isAdmin }: { m: Match; data: Data; comments: Data['comments']; reload: () => void; isAdmin: boolean }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const pl = (id: string) => data.players.find(p => p.id === id);
  const send = async () => {
    if (!text.trim()) return;
    try { await call('comments', 'POST', { matchId: m.id, text }); setText(''); setErr(''); reload(); } catch (e: any) { setErr(e.message); }
  };
  const del = async (id: string) => { try { await call(`comments/${id}`, 'DELETE'); reload(); } catch (e: any) { setErr(e.message); } };
  return (
    <div>
      <ul className="space-y-3">
        {comments.length === 0 && <li className="text-sm text-mist/70">Chưa có bình luận nào.</li>}
        {comments.map(c => {
          const p = pl(c.playerId);
          const canDel = data.me?.id === c.playerId;
          return (
            <li key={c.id} className="flex gap-3">
              <Avatar p={p} size={36} />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-violet-500/10 border border-line px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-violet-200 break-words">{p?.name || 'Cầu thủ'}</div>
                    <div className="text-xs text-mist/80">{new Date(c.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
                  </div>
                  {canDel && <button onClick={() => del(c.id)} aria-label="Xóa bình luận" className="shrink-0 w-11 h-11 -m-2 grid place-items-center text-mist hover:text-rose-300 cursor-pointer"><Trash2 size={15} /></button>}
                </div>
                <p className="mt-1 text-sm text-white/90 break-words whitespace-pre-wrap">{c.text}</p>
              </div>
            </li>
          );
        })}
      </ul>
      {data.me ? (
        <div className="mt-5">
          <div className="flex items-center gap-2 mb-2 text-xs text-mist"><Avatar p={data.me} size={22} />Bình luận với tên <b className="text-violet-200">{data.me.name}</b></div>
          <div className="flex gap-2">
            <input className="field" value={text} maxLength={500} aria-label="Nội dung bình luận" placeholder="Viết bình luận…" onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
            <button className="btn btn-primary shrink-0" onClick={send} aria-label="Gửi bình luận"><Send size={16} /></button>
          </div>
        </div>
      ) : (
        <p className="mt-5 text-sm text-mist">Đăng nhập ở mục <a href="#/profile" className="text-violet-300 font-semibold underline underline-offset-2">Cá Nhân</a> để bình luận.</p>
      )}
      {err && <p className="mt-2 text-sm text-rose-300">{err}</p>}
    </div>
  );
}
