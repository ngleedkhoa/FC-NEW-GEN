import { useMemo, useState } from 'react';
import { Check, Copy, Search, Shuffle } from 'lucide-react';
import { norm, today, type Data } from '../lib';
import { formFor } from '../form';
import { splitTeams } from '../lineup';
import { Avatar, FormBadge } from './ui';

/** Random: chọn cầu thủ đá rồi chia hai đội đều nhau. Ai cũng dùng được, không cần đăng nhập. */
export function RandomTeams({ data }: { data: Data }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [q, setQ] = useState('');
  const [balanced, setBalanced] = useState(false);
  const [teams, setTeams] = useState<{ a: string[]; b: string[] } | null>(null);
  const [round, setRound] = useState(0);
  const [copied, setCopied] = useState(false);

  const forms = useMemo(() => new Map(data.players.map(p => [p.id, formFor(p.id, data.matches, p.formAdj || 0, today())])), [data.players, data.matches]);
  const list = data.players.filter(p => norm(p.name).includes(norm(q)));
  const pl = (id: string) => data.players.find(p => p.id === id);

  const toggle = (id: string) => { setPicked(x => (x.includes(id) ? x.filter(y => y !== id) : [...x, id])); setTeams(null); };
  const run = () => {
    setTeams(splitTeams(picked, data.players, new Map([...forms].map(([id, f]) => [id, f.score])), balanced));
    setRound(r => r + 1); setCopied(false);
  };
  const copy = async () => {
    if (!teams) return;
    const line = (t: string[]) => t.map(id => pl(id)?.name).join(', ');
    const text = `Đội A (${teams.a.length}): ${line(teams.a)}\nĐội B (${teams.b.length}): ${line(teams.b)}`;
    try { await navigator.clipboard.writeText(text); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* trình duyệt chặn: bỏ qua */ }
  };

  const team = (title: string, ids: string[], tone: string) => (
    <div className={`panel p-4 sm:p-5 min-w-0 ${tone}`}>
      <div className="flex items-baseline justify-between gap-2 mb-3">
        <h3 className="font-extrabold text-xl">{title}</h3><span className="text-sm text-mist">{ids.length} người</span>
      </div>
      <ul className="space-y-2">
        {ids.map((id, i) => {
          const p = pl(id); if (!p) return null;
          return (
            <li key={id} className="flex items-center gap-3 rise" style={{ ['--i' as any]: i }}>
              <Avatar p={p} size={34} />
              <span className="flex-1 min-w-0 font-semibold break-words">{p.name}</span>
              {p.positions?.includes('GK') && <span className="tag bg-amber-400/15 text-amber-200 border-amber-300/40 !text-[.68rem]"><span>GK</span></span>}
              {balanced && <FormBadge grade={forms.get(id)!.grade} />}
            </li>
          );
        })}
      </ul>
    </div>
  );

  return (
    <div className="space-y-5">
      <div className="panel p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="font-extrabold text-xl">Chọn cầu thủ đá ({picked.length})</h2>
          <span className="text-sm text-mist">Chia hai đội đều nhau, chênh tối đa 1 người</span>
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
                    <Avatar p={p} size={32} /><span className="flex-1 min-w-0 break-words font-medium">{p.name}</span>
                    {p.positions?.includes('GK') && <span className="text-xs font-bold text-amber-200">GK</span>}
                    <span className={`w-6 h-6 rounded-md border grid place-items-center transition-colors ${on ? 'bg-violet-500 border-violet-300' : 'border-line'}`}>{on && <Check size={14} aria-hidden />}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
        <label className="flex items-start gap-3 min-h-11 cursor-pointer">
          <input type="checkbox" checked={balanced} onChange={e => { setBalanced(e.target.checked); setTeams(null); }} className="mt-1 w-5 h-5 accent-violet-500" />
          <span className="text-sm"><span className="font-semibold">Cân bằng theo phong độ</span><span className="block text-mist">Người phong độ cao được chia đều hai bên. Tắt thì chia hoàn toàn ngẫu nhiên (thủ môn vẫn chia đều).</span></span>
        </label>
        <button className="btn btn-primary w-full sm:w-auto" disabled={picked.length < 2} onClick={run}><Shuffle size={16} />{teams ? 'Random lại' : 'Random'}</button>
        {picked.length < 2 && <p className="text-xs text-mist">Chọn ít nhất 2 cầu thủ để random.</p>}
      </div>

      {teams && (
        <div key={round} className="page-in space-y-4" role="status" aria-live="polite">
          <div className="grid sm:grid-cols-2 gap-4">
            {team('Đội A', teams.a, 'border-violet-400/40')}
            {team('Đội B', teams.b, 'border-blue-400/40')}
          </div>
          <div className="flex flex-wrap gap-2">
            <button className="btn btn-ghost" onClick={copy}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? 'Đã sao chép' : 'Sao chép kết quả'}</button>
          </div>
        </div>
      )}
    </div>
  );
}
