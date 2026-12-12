import { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Clock, Lock } from 'lucide-react';
import { call, fmtMonth, playerRows, type BallotView, type Data } from '../lib';
import { infoMap } from '../rules';
import { Avatar, Empty, Seg, GoldenBall } from './ui';
import { PlayerCard } from './PlayerCard';

/** Điểm theo thứ hạng trong mỗi phiếu: hạng 1 đến hạng 7 */
export const BALLOT_POINTS = [15, 12, 10, 8, 6, 4, 2];

const fmtTime = (ms: number) => new Date(ms).toLocaleString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
export const windowText = (b: Pick<BallotView, 'startAt' | 'endAt'>) =>
  b.startAt || b.endAt ? `${b.startAt ? 'Từ ' + fmtTime(b.startAt) : 'Mở ngay'}${b.endAt ? ' đến ' + fmtTime(b.endAt) : ', không giới hạn giờ'}` : 'Không giới hạn thời gian, admin sẽ khóa bình chọn';
export const STATUS: Record<BallotView['status'], [string, string]> = {
  open: ['Đang mở', 'text-emerald-300 bg-emerald-500/15 border-emerald-400/40'],
  upcoming: ['Sắp mở', 'text-sky-200 bg-sky-400/15 border-sky-300/40'],
  closed: ['Đã công bố', 'text-amber-200 bg-amber-400/15 border-amber-300/50'],
};

/** Quả Bóng Vàng: bình chọn kín cầu thủ hay nhất tháng; kết quả chỉ hiện sau khi mọi người bình chọn xong, hết giờ hoặc admin khóa */
export function Ballon({ data, reload }: { data: Data; reload: () => void }) {
  const list = data.ballots;
  const [tab, setTab] = useState<'vote' | 'rules'>('vote');
  const [month, setMonth] = useState(() => (list.find(b => b.status === 'open') || list[0])?.month || '');
  const b = list.find(x => x.month === month) || list[0];
  const infos = useMemo(() => infoMap(data.players, data.matches), [data.players, data.matches]);

  return (
    <section>
      <div className="bb-hero mb-5">
        <div className="relative flex items-center gap-4">
          <span className="w-14 h-14 shrink-0 grid place-items-center rounded-full bg-gradient-to-b from-[#ffe58a] to-[#c98a07] text-[#2a1b00] shadow-[0_10px_20px_-8px_rgba(244,184,31,.7)]"><GoldenBall size={28} aria-hidden /></span>
          <div className="min-w-0">
            <h1 className="font-extrabold text-3xl sm:text-4xl leading-tight bb-gold">Quả Bóng Vàng</h1>
            <p className="text-sm text-mist mt-1">Bình chọn kín cầu thủ hay nhất tháng của FC New Gen.</p>
          </div>
        </div>
      </div>

      <div className="mb-5"><Seg full value={tab} onChange={setTab} options={[{ id: 'vote', label: 'Bầu chọn' }, { id: 'rules', label: 'Luật bầu chọn' }]} /></div>

      {tab === 'rules' ? <Rules /> : !b ? <Empty>Chưa có đợt bình chọn nào. Admin sẽ mở bình chọn vào cuối tháng.</Empty> : (
        <div className="space-y-5">
          {list.length > 1 && (
            <div className="scroll-x snap-x -mx-1 px-1 pb-1" role="tablist" aria-label="Chọn tháng">
              <div className="flex gap-2 w-max">
                {list.map(x => (
                  <button key={x.month} role="tab" aria-selected={x.month === b.month} onClick={() => setMonth(x.month)}
                    className={`min-h-11 px-4 rounded-xl border text-sm font-semibold cursor-pointer transition ${x.month === b.month ? 'bg-gradient-to-b from-[#ffe58a] to-[#e5a516] text-[#2a1b00] border-[#fff3b0]' : 'border-line text-mist hover:text-white'}`}>Tháng {fmtMonth(x.month)}</button>
                ))}
              </div>
            </div>
          )}
          <Status b={b} />
          {b.status === 'closed' ? <Results b={b} data={data} infos={infos} /> : <Hidden b={b} />}
          {b.status === 'open' && <Vote key={b.month} b={b} data={data} infos={infos} reload={reload} onRules={() => setTab('rules')} />}
        </div>
      )}
    </section>
  );
}

function Status({ b }: { b: BallotView }) {
  const [label, tone] = STATUS[b.status];
  const pct = b.total ? Math.round((b.voted / b.total) * 100) : 0;
  return (
    <div className="panel p-4 sm:p-5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-extrabold text-xl">Tháng {fmtMonth(b.month)}</h2>
        <span className={`tag ${tone}`}><span>{label}</span></span>
      </div>
      <p className="flex items-start gap-2 text-sm text-mist"><Clock size={15} className="mt-0.5 shrink-0" aria-hidden />{windowText(b)}</p>
      <div>
        <div className="flex justify-between text-xs text-mist mb-1.5"><span>Đã bình chọn</span><span className="tabular-nums">{b.voted}/{b.total} người</span></div>
        <div className="bb-bar" role="progressbar" aria-valuemin={0} aria-valuemax={b.total} aria-valuenow={b.voted} aria-label="Tiến độ bình chọn"><span style={{ width: `${pct}%` }} /></div>
      </div>
    </div>
  );
}

function Hidden({ b }: { b: BallotView }) {
  return (
    <div className="panel p-5 flex items-start gap-3">
      <Lock size={20} className="mt-0.5 shrink-0 text-amber-200" aria-hidden />
      <p className="text-sm text-mist">{b.status === 'upcoming' ? 'Đợt bình chọn chưa mở.' : 'Phiếu bầu được giữ kín.'} Bảng xếp hạng chỉ hiện khi mọi người đã bình chọn xong, hết giờ bình chọn hoặc admin khóa bình chọn.</p>
    </div>
  );
}

function Vote({ b, data, infos, reload, onRules }: { b: BallotView; data: Data; infos: ReturnType<typeof infoMap>; reload: () => void; onRules: () => void }) {
  const me = data.me;
  const [picks, setPicks] = useState<string[]>(b.myVote || []);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [view, setView] = useState<string | null>(null);
  // số liệu trên thẻ chỉ tính các trận trong tháng đang bầu
  const inMonth = useMemo(() => data.matches.filter(m => m.date.startsWith(b.month)), [data.matches, b.month]);
  const rows = useMemo(() => playerRows(data.players, inMonth), [data.players, inMonth]);
  const monthInfos = useMemo(() => infoMap(data.players, inMonth), [data.players, inMonth]);
  if (!me) return <div className="panel p-5 text-sm text-mist">Đăng nhập ở mục <a href="#/profile" className="text-violet-300 font-semibold underline underline-offset-2">Cá Nhân</a> để bình chọn.</div>;
  if (!b.canVote) return <div className="panel p-5 text-sm text-mist">Tháng này chưa có ứng viên nào để bạn bình chọn.</div>;
  const options = b.candidates.filter(id => id !== me.id);
  const need = Math.min(BALLOT_POINTS.length, options.length);
  const toggle = (id: string) => { setMsg(null); setPicks(p => (p.includes(id) ? p.filter(x => x !== id) : p.length < need ? [...p, id] : p)); };
  const send = async () => {
    setBusy(true); setMsg(null);
    try { await call('ballot/vote', 'POST', { month: b.month, picks }); setMsg({ ok: true, t: 'Đã gửi bình chọn kín. Bạn có thể đổi lại cho tới khi đợt bình chọn đóng.' }); reload(); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
    setBusy(false);
  };
  return (
    <div className="panel p-4 sm:p-5 space-y-4">
      <div>
        <h2 className="font-extrabold text-xl">{b.myVote ? 'Bình chọn của bạn' : 'Bình chọn cầu thủ hay nhất'}</h2>
        <p className="text-sm text-mist mt-1">Bấm ô tròn để chọn lần lượt {need} người từ hạng 1 trở xuống ({picks.length}/{need} đã chọn), bấm lại để bỏ chọn. Chạm vào tên để xem thẻ cầu thủ. Phiếu bầu được giữ kín. <button type="button" onClick={onRules} className="text-violet-300 font-semibold underline underline-offset-2 cursor-pointer">Xem luật bầu chọn</button></p>
      </div>
      <ul className="grid sm:grid-cols-2 gap-2">
        {options.map(id => {
          const p = data.players.find(x => x.id === id); if (!p) return null;
          const rank = picks.indexOf(id) + 1;
          return (
            <li key={id} className={`flex items-center rounded-xl border transition-colors ${rank ? 'border-amber-300/70 bg-amber-400/15' : 'border-line'}`}>
              <button type="button" aria-haspopup="dialog" aria-label={`Xem thẻ ${p.name}`} onClick={() => setView(id)} className="flex-1 min-w-0 min-h-14 flex items-center gap-3 pl-3 py-2 rounded-l-xl text-left cursor-pointer hover:bg-white/5">
                <Avatar p={p} size={38} tier={infos.get(id)?.tier} />
                <span className="flex-1 min-w-0"><span className="block font-semibold break-words">{p.name}</span>{!!p.positions?.length && <span className="block text-xs text-mist">{p.positions.slice(0, 3).join(' · ')}</span>}</span>
              </button>
              <button type="button" aria-pressed={rank > 0} aria-label={rank ? `Bỏ chọn ${p.name} (hạng ${rank})` : `Chọn ${p.name}`} disabled={!rank && picks.length >= need} onClick={() => toggle(id)} className="shrink-0 self-stretch w-14 grid place-items-center rounded-r-xl cursor-pointer disabled:cursor-default disabled:opacity-40 active:scale-90 transition">
                <span className={`bb-rank ${rank ? `r${rank}` : ''}`}>{rank || ''}</span>
              </button>
            </li>
          );
        })}
      </ul>
      {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">{msg.t}</p>}
      <button className="btn btn-primary w-full sm:w-auto" disabled={busy || picks.length !== need} onClick={send}><Check size={16} />{b.myVote ? 'Cập nhật bình chọn' : 'Gửi bình chọn'}</button>
      {(() => {
        const r = view ? rows.find(x => x.p.id === view) : undefined;
        if (!r) return null;
        const rank = picks.indexOf(r.p.id) + 1, full = !rank && picks.length >= need;
        // Overall giữ theo toàn bộ các trận, phong độ theo tháng đang bầu
        const info = { ...monthInfos.get(r.p.id)!, tier: infos.get(r.p.id)!.tier };
        return createPortal(
          <PlayerCard key={r.p.id} row={r} info={info} infos={infos} matches={inMonth} players={data.players} period={`tháng ${fmtMonth(b.month)}`} onClose={() => setView(null)}
            action={<button type="button" className={`btn w-full ${rank ? '' : 'btn-primary'}`} disabled={full} onClick={() => { toggle(r.p.id); setView(null); }}>
              {rank ? `Bỏ chọn (đang ở hạng ${rank})` : full ? `Đã chọn đủ ${need} người` : `Chọn vào hạng ${picks.length + 1}`}
            </button>} />,
          document.body,
        );
      })()}
    </div>
  );
}

function Results({ b, data, infos }: { b: BallotView; data: Data; infos: ReturnType<typeof infoMap> }) {
  const res = b.results || [];
  const top = res[0];
  const winner = top && top.points > 0 ? data.players.find(p => p.id === top.id) : undefined;
  const max = Math.max(1, ...res.map(r => r.points));
  return (
    <div className="space-y-5">
      <div className="bb-hero text-center">
        <div className="relative flex flex-col items-center gap-3">
          <GoldenBall size={26} className="text-amber-200" aria-hidden />
          <div className="text-sm font-semibold text-amber-100">Quả Bóng Vàng tháng {fmtMonth(b.month)}</div>
          {winner ? (<>
            <Avatar p={winner} size={96} tier={infos.get(winner.id)?.tier} animate />
            <div className="font-extrabold text-3xl sm:text-4xl leading-tight bb-gold break-words max-w-full">{winner.name}</div>
            <div className="text-sm text-mist">{top!.points} điểm · {top!.firsts} lượt xếp hạng nhất</div>
          </>) : <p className="text-sm text-mist py-4">Chưa có phiếu bầu nào trong đợt này.</p>}
        </div>
      </div>
      <div className="panel p-4 sm:p-5">
        <h2 className="font-extrabold text-xl mb-3">Bảng xếp hạng tháng {fmtMonth(b.month)}</h2>
        <ol className="divide-y divide-line/50">
          {res.map((r, i) => {
            const p = data.players.find(x => x.id === r.id); if (!p) return null;
            return (
              <li key={r.id} className="flex items-center gap-3 py-2.5">
                <span className={`bb-rank ${i < 3 && r.points > 0 ? `r${i + 1}` : ''}`}>{i + 1}</span>
                <Avatar p={p} size={38} tier={infos.get(r.id)?.tier} />
                <div className="flex-1 min-w-0">
                  <div className="font-semibold break-words">{p.name}</div>
                  <div className="text-xs text-mist">{r.firsts} lượt hạng nhất · {r.votes} lượt được chọn</div>
                  <div className="bb-bar mt-1.5"><span style={{ width: `${(r.points / max) * 100}%` }} /></div>
                </div>
                <div className="text-right shrink-0"><div className="score text-3xl">{r.points}</div><div className="text-[.68rem] text-mist">điểm</div></div>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

function Rules() {
  const rows = [
    ['Đợt bình chọn', 'Mỗi tháng admin mở một đợt bình chọn Quả Bóng Vàng. Ứng viên là các cầu thủ đã ra sân ít nhất một trận trong tháng đó.'],
    ['Ai được bầu', 'Mọi cầu thủ có tài khoản đều được bình chọn. Bạn không thể bầu cho chính mình.'],
    ['Cách bầu', 'Mỗi người chọn 7 cầu thủ theo thứ tự từ hạng 1 đến hạng 7 (nếu tháng đó có ít hơn 7 ứng viên khác thì chọn tất cả họ). Có thể đổi phiếu cho tới khi đợt bình chọn đóng.'],
    ['Bầu kín', 'Không ai xem được bạn đã chọn ai, kể cả admin. Chỉ thấy số người đã bình chọn.'],
    ['Công bố kết quả', 'Kết quả và bảng xếp hạng đầy đủ chỉ hiện khi mọi người đã bình chọn xong, hết giờ bình chọn hoặc admin khóa bình chọn, tùy điều kiện nào đến trước.'],
    ['Đồng điểm', 'Ai có nhiều lượt xếp hạng nhất hơn đứng trên; nếu vẫn bằng thì xét số lượt được chọn, cuối cùng theo tên.'],
  ];
  return (
    <div className="space-y-5">
      <div className="panel p-4 sm:p-5">
        <h2 className="font-extrabold text-xl mb-3">Điểm theo thứ hạng trong phiếu</h2>
        <ol className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {BALLOT_POINTS.map((pt, i) => (
            <li key={i} className="flex flex-col items-center gap-1.5 rounded-xl border border-line bg-black/20 py-2.5">
              <span className={`bb-rank ${i < 3 ? `r${i + 1}` : ''}`}>{i + 1}</span>
              <span className="score text-2xl">{pt}</span><span className="text-[.65rem] text-mist -mt-1">điểm</span>
            </li>
          ))}
        </ol>
      </div>
      <div className="panel p-4 sm:p-5">
        <h2 className="font-extrabold text-xl mb-3">Luật bầu chọn</h2>
        <dl className="divide-y divide-line/50">
          {rows.map(([t, d]) => (
            <div key={t} className="py-3 grid sm:grid-cols-[10rem_1fr] gap-1 sm:gap-4"><dt className="font-bold text-amber-100">{t}</dt><dd className="text-sm text-mist">{d}</dd></div>
          ))}
        </dl>
      </div>
    </div>
  );
}
