import { useState } from 'react';
import { ChevronDown, Send, Trash2, CalendarDays } from 'lucide-react';
import { call, fmtDate, inRange, score, sortMatches, type Data, type Match, type Goal } from '../lib';
import { Avatar, Crest, DateFilter, Empty, PageTitle, Seg } from './ui';

type Props = { data: Data; reload: () => void; isAdmin: boolean };

export function Matches({ data, reload, isAdmin }: Props) {
  const [type, setType] = useState<'all' | 'noibo' | 'keo'>('all');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const list = sortMatches(data.matches).filter(m => (type === 'all' || m.type === type) && inRange(m, from, to));
  const totalGoals = list.reduce((n, m) => n + m.goals.length, 0);

  return (
    <section>
      <PageTitle eyebrow="Kết quả & bàn thắng" title="Trận Đấu"
        right={
          <div data-enter="2" className="flex gap-6 text-right">
            {[['Trận', list.length], ['Bàn thắng', totalGoals]].map(([l, v]) => (
              <div key={l as string}><div className="score text-4xl">{v}</div><div className="eyebrow !text-mist">{l}</div></div>
            ))}
          </div>
        } />
      <div data-enter="2" className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <Seg value={type} onChange={setType} options={[{ id: 'all', label: 'Tất Cả' }, { id: 'noibo', label: 'Nội Bộ' }, { id: 'keo', label: 'Kèo' }]} />
        <DateFilter from={from} to={to} onChange={(f, t) => { setFrom(f); setTo(t); }} />
      </div>
      {list.length === 0 ? (
        <Empty>{data.matches.length ? 'Không có trận nào trong bộ lọc này.' : 'Chưa có trận đấu nào. Admin sẽ cập nhật sớm!'}</Empty>
      ) : (
        <div className="grid gap-4">{list.map(m => <MatchCard key={m.id} m={m} data={data} reload={reload} isAdmin={isAdmin} />)}</div>
      )}
    </section>
  );
}

function GoalList({ goals, data, align }: { goals: Goal[]; data: Data; align: 'left' | 'right' }) {
  const name = (id: string | null) => data.players.find(p => p.id === id)?.name;
  const right = align === 'right';
  if (!goals.length) return <div className={`text-xs italic text-mist/60 ${right ? 'text-right' : ''}`}>Không có bàn thắng</div>;
  return (
    <div className={`space-y-1.5 ${right ? 'text-right' : ''}`}>
      {goals.map(g => (
        <div key={g.id}>
          <div className={`flex items-center gap-1.5 text-sm font-semibold text-white ${right ? 'justify-end flex-row-reverse' : ''}`}>
            <span>⚽</span><span>{g.scorer ? name(g.scorer) || 'Cầu thủ' : 'Bàn thắng'}</span>
          </div>
          {g.assist && <div className={`text-[11px] text-mist ${right ? 'mr-6' : 'ml-6'}`}>Kiến tạo: <span className="text-violet-300 font-semibold">{name(g.assist)}</span></div>}
        </div>
      ))}
    </div>
  );
}

function MatchCard({ m, data, reload, isAdmin }: { m: Match; data: Data; reload: () => void; isAdmin: boolean }) {
  const [open, setOpen] = useState(false);
  const s = score(m);
  const own = (side: 'A' | 'B') => side === 'A' || m.type === 'noibo';
  const comments = data.comments.filter(c => c.matchId === m.id).sort((a, b) => a.at - b.at);
  const result = m.type === 'keo' ? (s.a > s.b ? ['Thắng', 'text-emerald-300 bg-emerald-500/15 border-emerald-400/30'] : s.a < s.b ? ['Thua', 'text-rose-300 bg-rose-500/15 border-rose-400/30'] : ['Hòa', 'text-slate-200 bg-slate-500/20 border-slate-400/30']) : null;

  return (
    <article className="panel lift overflow-hidden">
      <div className="flex items-center justify-between px-5 py-2.5 bg-black/25 border-b border-line text-xs">
        <div className="flex items-center gap-2.5">
          <span className={`px-2.5 py-0.5 rounded-full font-bold tracking-wide border ${m.type === 'keo' ? 'bg-blue-500/15 text-blue-300 border-blue-400/30' : 'bg-violet-500/20 text-violet-200 border-violet-400/40'}`}>{m.type === 'keo' ? 'KÈO' : 'NỘI BỘ'}</span>
          <span className="flex items-center gap-1.5 text-mist"><CalendarDays size={13} />{fmtDate(m.date)}</span>
        </div>
        {result && <span className={`px-2.5 py-0.5 rounded-full font-semibold border ${result[1]}`}>{result[0]}</span>}
      </div>

      <div className="p-5 sm:p-7">
        <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-3 sm:gap-6">
          {(['A', 'B'] as const).map((side, i) => {
            const team = side === 'A' ? m.teamA : m.teamB;
            const badge = (
              <div key={side} className="flex flex-col items-center gap-2.5 text-center min-w-0">
                <Crest own={own(side)} logoVer={data.logoVer} size={72} />
                <span className="h-display text-xl sm:text-2xl text-white break-words">{team.name}</span>
              </div>
            );
            if (i === 0) return [badge,
              <div key="sc" className="flex items-center gap-3 sm:gap-5">
                <span className="score text-5xl sm:text-7xl">{s.a}</span>
                <span className="text-mist/60 font-bold">–</span>
                <span className="score text-5xl sm:text-7xl">{s.b}</span>
              </div>];
            return badge;
          })}
        </div>

        <div className="mt-6 pt-5 border-t border-line grid grid-cols-2 gap-6">
          <GoalList goals={m.goals.filter(g => g.side === 'A')} data={data} align="left" />
          <GoalList goals={m.goals.filter(g => g.side === 'B')} data={data} align="right" />
        </div>
      </div>

      <button onClick={() => setOpen(!open)} className="w-full flex items-center justify-center gap-2 py-2.5 text-xs font-semibold text-mist hover:text-white bg-black/20 border-t border-line cursor-pointer transition">
        Đội hình & bình luận ({comments.length})
        <ChevronDown size={15} className={`transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && <Details m={m} data={data} comments={comments} reload={reload} isAdmin={isAdmin} />}
    </article>
  );
}

function Details({ m, data, comments, reload, isAdmin }: { m: Match; data: Data; comments: Data['comments']; reload: () => void; isAdmin: boolean }) {
  const [text, setText] = useState('');
  const [err, setErr] = useState('');
  const pl = (id: string) => data.players.find(p => p.id === id);
  const send = async () => {
    if (!text.trim()) return;
    try { await call('comments', 'POST', { matchId: m.id, text }); setText(''); setErr(''); reload(); } catch (e: any) { setErr(e.message); }
  };
  const del = async (id: string) => { try { await call(`comments/${id}`, 'DELETE', undefined, isAdmin); reload(); } catch (e: any) { setErr(e.message); } };
  const roster = (title: string, ids: string[]) => (
    <div>
      <div className="eyebrow mb-2">{title}</div>
      <div className="flex flex-wrap gap-1.5">
        {ids.length ? ids.map(id => <span key={id} className="flex items-center gap-1.5 pl-1 pr-2.5 py-1 rounded-full bg-violet-500/10 border border-line text-xs"><Avatar p={pl(id)} size={20} />{pl(id)?.name}</span>) : <span className="text-xs text-mist/60">Không ghi nhận danh sách</span>}
      </div>
    </div>
  );
  return (
    <div className="px-5 py-5 space-y-6 border-t border-line bg-black/10">
      <div className="grid sm:grid-cols-2 gap-5">
        {roster(`Đội hình ${m.teamA.name}`, m.teamA.players)}
        {m.type === 'noibo' && roster(`Đội hình ${m.teamB.name}`, m.teamB.players)}
      </div>
      <div>
        <div className="eyebrow mb-3">Bình luận</div>
        <div className="space-y-3">
          {comments.length === 0 && <p className="text-xs text-mist/60">Chưa có bình luận nào.</p>}
          {comments.map(c => {
            const p = pl(c.playerId);
            const canDel = isAdmin || data.me?.id === c.playerId;
            return (
              <div key={c.id} className="flex gap-3">
                <Avatar p={p} size={34} />
                <div className="flex-1 min-w-0 rounded-2xl rounded-tl-sm bg-violet-500/10 border border-line px-3.5 py-2">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-violet-200">{p?.name || 'Cầu thủ'}</span>
                    <span className="flex items-center gap-2 text-[10px] text-mist/70">{new Date(c.at).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}
                      {canDel && <button onClick={() => del(c.id)} aria-label="Xóa bình luận" className="hover:text-rose-300 cursor-pointer"><Trash2 size={12} /></button>}</span>
                  </div>
                  <p className="text-sm text-white/90 break-words whitespace-pre-wrap">{c.text}</p>
                </div>
              </div>
            );
          })}
        </div>
        {data.me ? (
          <div className="flex gap-2.5 mt-4">
            <Avatar p={data.me} size={34} />
            <input className="field" value={text} maxLength={500} placeholder="Viết bình luận…" onChange={e => setText(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
            <button className="btn btn-primary !px-3.5" onClick={send} aria-label="Gửi"><Send size={16} /></button>
          </div>
        ) : (
          <p className="mt-4 text-xs text-mist">Đăng nhập ở mục <a href="#/profile" className="text-violet-300 font-semibold underline underline-offset-2">Cá Nhân</a> để bình luận.</p>
        )}
        {err && <p className="mt-2 text-xs text-rose-300">{err}</p>}
      </div>
    </div>
  );
}
