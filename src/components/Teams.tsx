import { useMemo, useState } from 'react';
import { Check, Copy, Search, Shuffle } from 'lucide-react';
import { norm, type Data } from '../lib';
import { infoMap, strength } from '../rules';
import { splitBalanced } from '../lineup';
import { Avatar, FormBadge, Ovr, PageTitle } from './ui';

/** Chia team: chọn cầu thủ đi đá, bấm Chia team để chia hai đội cân bằng. Ai cũng dùng được. */
export function Teams({ data }: { data: Data }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [teams, setTeams] = useState<{ a: string[]; b: string[] } | null>(null);
  const [round, setRound] = useState(0);
  const [sel, setSel] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  const infos = useMemo(() => infoMap(data.players, data.matches), [data.players, data.matches]);
  const list = data.players.filter(p => norm(p.name).includes(norm(q)));
  const pl = (id: string) => data.players.find(p => p.id === id);

  const toggle = (id: string) => { setPicked(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id])); setTeams(null); setSel(null); };
  const run = () => {
    setTeams(splitBalanced(picked, data.players, new Map([...infos].map(([id, i]) => [id, strength(i)]))));
    setRound(r => r + 1); setSel(null); setCopied(false);
  };
  // đổi chỗ thủ công: chạm một người rồi chạm người ở đội còn lại
  const tapPlayer = (id: string, side: 'a' | 'b') => {
    if (!teams) return;
    if (!sel) { setSel(id); return; }
    if (sel === id) { setSel(null); return; }
    const selSide = teams.a.includes(sel) ? 'a' : 'b';
    if (selSide === side) { setSel(id); return; }
    const sw = (t: string[], from: string, to: string) => t.map(x => (x === from ? to : x));
    setTeams(selSide === 'a' ? { a: sw(teams.a, sel, id), b: sw(teams.b, id, sel) } : { a: sw(teams.a, id, sel), b: sw(teams.b, sel, id) });
    setSel(null);
  };
  const copy = async () => {
    if (!teams) return;
    const line = (t: string[]) => t.map(id => pl(id)?.name).join(', ');
    try { await navigator.clipboard.writeText(`Đội A (${teams.a.length}): ${line(teams.a)}\nĐội B (${teams.b.length}): ${line(teams.b)}`); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* bị chặn */ }
  };

  const team = (title: string, ids: string[], side: 'a' | 'b', tone: string) => (
    <div className={`panel p-4 sm:p-5 min-w-0 ${tone}`}>
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h3 className="font-extrabold text-xl">{title}</h3><span className="text-sm text-mist">{ids.length} người</span>
      </div>
      <ul className="space-y-1.5">
        {ids.map((id, i) => {
          const p = pl(id), inf = infos.get(id); if (!p) return null;
          return (
            <li key={id} className="rise" style={{ ['--i' as any]: i }}>
              <button type="button" aria-pressed={sel === id} onClick={() => tapPlayer(id, side)} className={`w-full min-h-12 flex items-center gap-3 px-2 py-1 rounded-xl text-left cursor-pointer transition-colors ${sel === id ? 'bg-violet-500/25 ring-1 ring-violet-300/60' : 'hover:bg-white/5'}`}>
                <Avatar p={p} size={34} tier={inf?.tier} />
                <span className="flex-1 min-w-0"><span className="block font-semibold break-words">{p.name}</span>
                  {!!p.positions?.length && <span className="block text-xs text-mist">{p.positions.slice(0, 3).join(' · ')}</span>}</span>
                {inf && <Ovr tier={inf.tier} className="text-xl" />}
                <FormBadge grade={inf?.form ?? null} />
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <section>
      <PageTitle title="Chia team" />
      <div className="space-y-5">
        <div className="panel p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-extrabold text-xl">Cầu thủ đi đá tuần này ({picked.length})</h2>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[10rem]">
              <Search size={15} aria-hidden className="absolute left-3 top-1/2 -translate-y-1/2 text-mist" />
              <input className="field !pl-9" value={q} placeholder="Tìm cầu thủ" aria-label="Tìm cầu thủ" onChange={e => setQ(e.target.value)} />
            </div>
            <button type="button" className="btn btn-ghost" onClick={() => { setPicked(x => [...new Set([...x, ...list.map(p => p.id)])]); setTeams(null); }}>Chọn tất cả</button>
            <button type="button" className="btn btn-ghost" onClick={() => { setPicked([]); setTeams(null); }}>Bỏ chọn</button>
          </div>
          {data.players.length === 0 ? <p className="text-sm text-mist">Chưa có cầu thủ nào.</p> : (
            <ul className="max-h-80 overflow-y-auto overscroll-contain rounded-xl border border-line divide-y divide-line/50 bg-black/20">
              {list.length === 0 && <li className="p-4 text-sm text-mist">Không tìm thấy.</li>}
              {list.map(p => {
                const on = picked.includes(p.id);
                return (
                  <li key={p.id}>
                    <button type="button" aria-pressed={on} onClick={() => toggle(p.id)} className={`w-full min-h-12 flex items-center gap-3 px-3 text-left cursor-pointer transition-colors ${on ? 'bg-violet-600/25' : 'hover:bg-white/5'}`}>
                      <Avatar p={p} size={32} tier={infos.get(p.id)?.tier} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
                      <span className={`w-6 h-6 rounded-md border grid place-items-center transition-colors ${on ? 'bg-violet-500 border-violet-300' : 'border-line'}`}>{on && <Check size={14} aria-hidden />}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <button className="btn btn-primary w-full sm:w-auto" disabled={picked.length < 2} onClick={run}><Shuffle size={16} />{teams ? 'Chia lại' : 'Chia team ngẫu nhiên'}</button>
          {picked.length < 2 && <p className="text-xs text-mist">Chọn ít nhất 2 cầu thủ để chia team.</p>}
        </div>

        {teams && (
          <div key={round} className="page-in space-y-4" role="status" aria-live="polite">
            <div className="grid sm:grid-cols-2 gap-4">
              {team('Đội A', teams.a, 'a', 'border-violet-400/40')}
              {team('Đội B', teams.b, 'b', 'border-blue-400/40')}
            </div>
            <p className="text-xs text-mist">Muốn đổi chỗ: chạm một cầu thủ ở đội này rồi chạm cầu thủ ở đội kia.</p>
            <button className="btn btn-ghost" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Đã sao chép' : 'Sao chép kết quả'}</button>
          </div>
        )}
      </div>
    </section>
  );
}
