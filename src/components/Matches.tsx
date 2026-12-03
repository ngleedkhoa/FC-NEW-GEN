import { useState } from 'react';
import { ChevronDown, Check, Send, Trash2, CalendarDays } from 'lucide-react';
import { call, fmtDate, inRange, score, shortName, sortMatches, type Data, type Match } from '../lib';
import { Avatar, Crest, DateFilter, Empty, Seg } from './ui';
import { Hero } from './Hero';

type Props = { data: Data; reload: () => void; isAdmin: boolean };

export function Matches({ data, reload, isAdmin }: Props) {
  const [type, setType] = useState<'all' | 'noibo' | 'keo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = sortMatches(data.matches).filter(m => (type === 'all' || m.type === type) && inRange(m, from, to));

  return (
    <section>
      <Hero data={data} last={sortMatches(data.matches)[0]} />
      <h2 className="h-display text-2xl mb-4">Các trận đấu</h2>
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất cả' }, { id: 'noibo', label: 'Nội bộ' }, { id: 'keo', label: 'Kèo' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {list.length === 0 ? (
        <Empty>{data.matches.length ? 'Không có trận nào trong bộ lọc này.' : 'Chưa có trận đấu nào.'}</Empty>
      ) : (
        <div className="grid gap-4">{list.map(m => <MatchCard key={m.id} m={m} data={data} reload={reload} isAdmin={isAdmin} />)}</div>
      )}
    </section>
  );
}

function MatchCard({ m, data, reload, isAdmin }: { m: Match; data: Data; reload: () => void; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const [seen, setSeen] = useState(false);
  const s = score(m);
  const own = (side: 'A' | 'B') => side === 'A' || m.type === 'noibo';
  const count = data.comments.filter(c => c.matchId === m.id).length;
  const result = m.type === 'keo'
    ? (s.a > s.b ? ['Thắng', 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30'] : s.a < s.b ? ['Thua', 'text-rose-300 bg-rose-500/15 border-rose-400/30'] : ['Hòa', 'text-slate-200 bg-slate-500/20 border-slate-400/30'])
    : null;

  return (
    <article className="panel lift overflow-hidden">
      <button type="button" aria-expanded={open} onClick={() => { setOpen(!open); setSeen(true); }} className="block w-full text-left cursor-pointer">
        <div className="flex items-center justify-between gap-2 px-4 sm:px-5 py-2.5 bg-black/25 border-b border-line text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className={`shrink-0 px-2.5 py-0.5 rounded-full font-bold border ${m.type === 'keo' ? 'bg-blue-500/15 text-blue-300 border-blue-400/30' : 'bg-violet-500/20 text-violet-200 border-violet-400/40'}`}>{m.type === 'keo' ? 'Kèo' : 'Nội bộ'}</span>
            <span className="flex items-center gap-1.5 text-mist"><CalendarDays size={13} aria-hidden />{fmtDate(m.date)}</span>
          </div>
          {result && <span className={`shrink-0 px-2.5 py-0.5 rounded-full font-semibold border ${result[1]}`}>{result[0]}</span>}
        </div>

        <div className="px-3 sm:px-6 pt-5 pb-3">
          <div className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-2 sm:gap-6">
            {(['A', 'B'] as const).map((side, i) => {
              const team = side === 'A' ? m.teamA : m.teamB;
              const badge = (
                <div key={side} className="flex flex-col items-center gap-2 text-center min-w-0">
                  <div className="w-12 h-12 sm:w-[72px] sm:h-[72px] [&>*]:w-full! [&>*]:h-full!"><Crest own={own(side)} logoVer={data.logoVer} size={72} /></div>
                  <span className="font-bold text-sm sm:text-lg leading-snug break-words max-w-full">{team.name}</span>
                </div>
              );
              return i === 0 ? [badge,
                <div key="sc" className="scoreboard flex items-center gap-2 sm:gap-5">
                  <span className="score text-4xl sm:text-6xl">{s.a}</span>
                  <span className="text-violet-300/60 font-bold">:</span>
                  <span className="score text-4xl sm:text-6xl">{s.b}</span>
                </div>] : badge;
            })}
          </div>
          <div className="mt-4 flex items-center justify-center gap-1.5 text-xs text-mist">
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
  const tabs = [{ id: 'goals', label: 'Ghi bàn' }, { id: 'lineup', label: 'Đội hình' }, { id: 'comments', label: `Bình luận (${comments.length})` }] as const;
  return (
    <div className="border-t border-line bg-black/15 p-4 sm:p-5">
      <div role="tablist" className="grid grid-cols-3 gap-1 p-1 rounded-xl bg-black/40 border border-line mb-5">
        {tabs.map(t => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
            className={`min-h-11 px-1 rounded-lg text-xs sm:text-sm font-semibold transition-all duration-300 cursor-pointer ${tab === t.id ? 'bg-gradient-to-b from-violet-500 to-indigo-600 text-white shadow-[0_3px_0_#3b1a9a]' : 'text-mist hover:text-white'}`}>{t.label}</button>
        ))}
      </div>
      <div key={tab} className="page-in">
        {tab === 'goals' && <Goals m={m} data={data} />}
        {tab === 'lineup' && <Lineup m={m} data={data} />}
        {tab === 'comments' && <Comments m={m} data={data} comments={comments} reload={reload} isAdmin={isAdmin} />}
      </div>
    </div>
  );
}

function Goals({ m, data }: { m: Match; data: Data }) {
  const name = (id: string | null) => { const n = data.players.find(p => p.id === id)?.name; return n ? shortName(n) : undefined; };
  return (
    <div className="grid sm:grid-cols-2 gap-6">
      {(['A', 'B'] as const).map(side => {
        const team = side === 'A' ? m.teamA : m.teamB;
        const goals = m.goals.filter(g => g.side === side);
        return (
          <div key={side} className="min-w-0">
            <div className="eyebrow mb-3 break-words">{team.name} · {goals.length} bàn</div>
            {goals.length === 0 ? <p className="text-sm text-mist/70">Không có bàn thắng</p> : (
              <ul className="space-y-3">
                {goals.map(g => (
                  <li key={g.id} className="flex gap-2.5">
                    <span aria-hidden>⚽</span>
                    <div className="min-w-0">
                      <div className="font-semibold break-words">{g.scorer ? name(g.scorer) || 'Cầu thủ' : 'Bàn thắng'}</div>
                      {g.assist && <div className="text-xs text-mist mt-0.5 break-words">Kiến tạo: <span className="text-violet-300 font-semibold">{name(g.assist)}</span></div>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
}

function Lineup({ m, data }: { m: Match; data: Data }) {
  const pl = (id: string) => data.players.find(p => p.id === id);
  const block = (title: string, ids: string[]) => (
    <div className="min-w-0">
      <div className="eyebrow mb-3 break-words">{title}</div>
      <ul className="flex flex-wrap gap-2">
        {ids.map(id => <li key={id} className="flex items-center gap-2 pl-1 pr-3 py-1 rounded-full bg-violet-500/10 border border-line text-sm"><Avatar p={pl(id)} size={26} /><span className="break-words">{pl(id)?.name}</span></li>)}
      </ul>
    </div>
  );
  return (
    <div className="grid sm:grid-cols-2 gap-6">
      {block(m.teamA.name, m.teamA.players)}
      {m.type === 'noibo' && block(m.teamB.name, m.teamB.players)}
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
  const del = async (id: string) => { try { await call(`comments/${id}`, 'DELETE', undefined, isAdmin); reload(); } catch (e: any) { setErr(e.message); } };
  return (
    <div>
      <ul className="space-y-3">
        {comments.length === 0 && <li className="text-sm text-mist/70">Chưa có bình luận nào.</li>}
        {comments.map(c => {
          const p = pl(c.playerId);
          const canDel = isAdmin || data.me?.id === c.playerId;
          return (
            <li key={c.id} className="flex gap-3">
              <Avatar p={p} size={36} />
              <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-violet-500/10 border border-line px-3.5 py-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-sm font-bold text-violet-200 break-words">{p?.name || 'Cầu thủ'}</div>
                    <div className="text-[.7rem] text-mist/80">{new Date(c.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</div>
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
            <input className="field" value={text} maxLength={500} placeholder="Viết bình luận…" onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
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
