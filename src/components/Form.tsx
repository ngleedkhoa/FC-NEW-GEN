import { useMemo, useState } from 'react';
import { Flame, Shield, Swords, Target } from 'lucide-react';
import { clubForm, fmtDate, inRange, playerRows, type Data } from '../lib';
import { Avatar, Count, DateFilter, Empty, PageTitle } from './ui';

const C = { W: ['T', 'bg-emerald-500/20 text-emerald-300 border-emerald-400/40', '#8b5cf6'], D: ['H', 'bg-slate-500/20 text-slate-200 border-slate-400/40', '#64748b'], L: ['B', 'bg-rose-500/20 text-rose-300 border-rose-400/40', '#f43f5e'] } as const;

export function Form({ data }: { data: Data }) {
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const ms = useMemo(() => data.matches.filter(m => inRange(m, from, to)), [data, from, to]);
  const f = clubForm(ms);
  const internal = ms.filter(m => m.type === 'noibo');
  const rows = playerRows(data.players, ms.filter(m => m.type !== 'noibo'));
  const best = (k: 'goals' | 'assists') => [...rows].sort((a, b) => b[k] - a[k])[0];
  const last5 = f.res.slice(-5);
  const pts = last5.reduce((n, x) => n + (x.r === 'W' ? 3 : x.r === 'D' ? 1 : 0), 0);

  const gd = f.gf - f.ga;
  const stats: { l: string; to: number; signed?: boolean; suffix?: string }[] = [
    { l: 'Số trận', to: f.p }, { l: 'Số trận thắng', to: f.w }, { l: 'Số bàn ghi được', to: f.gf },
    { l: 'Số bàn thua', to: f.ga }, { l: 'Hiệu số', to: gd, signed: true }, { l: 'Tỉ lệ thắng', to: f.rate, suffix: '%' },
  ];
  const maxGd = Math.max(1, ...f.res.map(x => Math.abs(x.gf - x.ga)));

  return (
    <section>
      <PageTitle title="Phong độ đội" />
      <div className="mb-5"><DateFilter from={from} to={to} onChange={(a, b) => { setFrom(a); setTo(b); }} /></div>
      {f.p === 0 ? <Empty>Chưa có trận kèo hoặc derby nào trong khoảng thời gian này.</Empty> : (
        <div className="space-y-4">
          <div className="panel p-5 sm:p-7 relative overflow-hidden">
            <div className="absolute -right-16 -top-16 w-64 h-64 rounded-full bg-violet-600/25 blur-3xl" />
            <div className="relative flex flex-wrap items-center justify-between gap-5">
              <div>
                <div className="eyebrow mb-3">5 trận gần nhất</div>
                <div className="flex gap-2">
                  {last5.map(x => (
                    <span key={x.m.id} title={`${x.m.teamB.name} ${x.gf}-${x.ga} · ${fmtDate(x.m.date)}`}
                      className={`w-11 h-11 grid place-items-center rounded-xl border text-xl font-extrabold shadow-[0_6px_12px_-4px_rgba(0,0,0,.6)] transition hover:-translate-y-0.5 ${C[x.r][1]}`}>{C[x.r][0]}</span>
                  ))}
                </div>
              </div>
              <div className="flex gap-7">
                <div><div className="score text-6xl">{pts}<span className="text-2xl text-mist">/{last5.length * 3}</span></div><div className="eyebrow !text-mist">Điểm phong độ</div></div>
                <div><div className="score text-6xl">{f.unbeaten}</div><div className="eyebrow !text-mist">Trận bất bại</div></div>
              </div>
            </div>
          </div>

          <div><div className="grid grid-cols-2 sm:grid-cols-3 gap-4 pb-2">
            {stats.map(s => <div key={s.l} className="block3d px-4 py-4"><div className="score text-5xl"><Count to={s.to} signed={s.signed} suffix={s.suffix} /></div><div className="text-sm font-semibold text-violet-100/90 mt-2">{s.l}</div></div>)}
          </div><p className="text-xs text-mist mt-2">Trong đó hòa {f.d} trận, thua {f.l} trận.</p></div>

          <div className="grid lg:grid-cols-5 gap-4">
            <div className="panel p-5 lg:col-span-3">
              <div className="eyebrow mb-4">Hiệu số từng trận (cũ → mới)</div>
              <div className="scroll-x pb-1" role="img" aria-label="Biểu đồ hiệu số các trận kèo">
                <div className="gd-chart">
                  {f.res.map(x => {
                    const d = x.gf - x.ga, h = Math.max(d === 0 ? 3 : 8, (Math.abs(d) / maxGd) * 36); // % chiều cao biểu đồ, chừa chỗ cho số hiệu số
                    return (
                      <div key={x.m.id} className="gd-col" title={`${x.m.teamB.name} ${x.gf}-${x.ga} · ${fmtDate(x.m.date)}`}>
                        <div className="gd-plot">
                          <span className={`gd-bar ${d >= 0 ? 'up' : 'down'}`} style={{ height: `${h}%`, background: C[x.r][2] }} />
                          <span className="gd-val" style={d >= 0 ? { bottom: `calc(50% + ${h}% + 4px)` } : { top: `calc(50% + ${h}% + 4px)` }}>{d > 0 ? `+${d}` : d}</span>
                        </div>
                        <div className="gd-meta"><div className="text-sm font-bold">{x.gf}-{x.ga}</div><div className="text-[.7rem] text-mist">{fmtDate(x.m.date).slice(0, 5)}</div></div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
            <div className="panel p-5 lg:col-span-2 space-y-4">
              <div className="eyebrow">Điểm nhấn</div>
              {[
                { i: Flame, l: 'Chuỗi hiện tại', v: f.streak.r ? `${f.streak.n} trận ${f.streak.r === 'W' ? 'thắng' : f.streak.r === 'D' ? 'hòa' : 'thua'} liên tiếp` : '—' },
                { i: Target, l: 'Ghi bàn nhiều nhất', v: best('goals')?.goals ? `${best('goals').p.name} (${best('goals').goals})` : '—', p: best('goals')?.goals ? best('goals').p : null },
                { i: Swords, l: 'Kiến tạo nhiều nhất', v: best('assists')?.assists ? `${best('assists').p.name} (${best('assists').assists})` : '—', p: best('assists')?.assists ? best('assists').p : null },
                { i: Shield, l: 'Trung bình mỗi trận', v: `${(f.gf / f.p).toFixed(1)} ghi · ${(f.ga / f.p).toFixed(1)} thủng lưới` },
              ].map(x => (
                <div key={x.l} className="flex items-center gap-3">
                  {x.p ? <Avatar p={x.p} size={38} /> : <span className="w-[38px] h-[38px] rounded-xl grid place-items-center bg-violet-500/15 text-violet-300"><x.i size={18} /></span>}
                  <div className="min-w-0"><div className="text-[11px] text-mist">{x.l}</div><div className="font-semibold text-sm truncate">{x.v}</div></div>
                </div>
              ))}
              <div className="text-xs text-mist pt-3 border-t border-line">Nội bộ: {internal.length} trận · {internal.reduce((n, m) => n + m.goals.length, 0)} bàn (không tính vào phong độ)</div>
            </div>
          </div>

          <div className="panel overflow-hidden">
            <div className="eyebrow px-5 pt-4 pb-2">Kết quả gần đây</div>
            {[...f.res].reverse().slice(0, 8).map(x => (
              <div key={x.m.id} className="flex items-center gap-3 px-5 py-2.5 border-t border-line/60 text-sm hover:bg-violet-500/10 transition">
                <span className={`w-7 h-7 shrink-0 grid place-items-center rounded-lg border text-base font-bold ${C[x.r][1]}`}>{C[x.r][0]}</span>
                <span className="flex-1 truncate">vs <b>{x.m.teamB.name}</b></span>
                <span className="score text-2xl">{x.gf} – {x.ga}</span>
                <span className="text-xs text-mist w-20 text-right">{fmtDate(x.m.date)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
