import { useMemo, useState } from 'react';
import { Coins } from 'lucide-react';
import { call, fmtGP, playerRows, type Data, type Item, type Player, type Row } from '../lib';
import { infoMap, type Info } from '../rules';
import { FutCard } from './FutCard';
import { DailyGame } from './DailyGame';
import { Teams } from './Teams';
import { PageTitle, Seg } from './ui';

const SAMPLE: Player = { id: 'sample', name: 'Cầu thủ mẫu', avatarVer: 0, positions: ['ST', 'CF', 'LW'], number: null };
export const SAMPLE_ROW: Row = { p: SAMPLE, played: 12, goals: 9, assists: 5, ga: 14, wins: 7, draws: 2, losses: 3 };
export const SAMPLE_INFO: Info = { tier: 8, form: 'A', played: 12, g: 9, a: 5, entries: [] };

/** Cửa hàng: mua thẻ cầu thủ bằng GenPoint (GP) chơi Daily Game, và Chia Team */
export function Shop({ data, reload }: { data: Data; reload: () => void }) {
  const [tab, setTab] = useState<'cards' | 'daily' | 'teams'>('cards');
  const [busy, setBusy] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const me = data.me;
  const gp = me?.gp ?? 0;
  const owned = me?.owned || [];
  const preview = useMemo(() => {
    if (!me) return { row: SAMPLE_ROW, info: SAMPLE_INFO };
    return { row: playerRows([me], data.matches)[0], info: infoMap([me], data.matches).get(me.id)! };
  }, [me, data.matches]);

  const act = async (key: string, f: () => Promise<unknown>, ok: string) => {
    setBusy(key); setMsg(null);
    try { await f(); setMsg({ ok: true, t: ok }); reload(); } catch (e: any) { setMsg({ ok: false, t: e.message }); }
    setBusy('');
  };

  const action = (it: Item) => {
    if (!me) return <a href="#/profile" className="btn btn-ghost w-full">Đăng nhập để mua</a>;
    if (me.equipped === it.id) return <button className="btn btn-ghost w-full" disabled={!!busy} onClick={() => act(it.id, () => call('shop/equip', 'POST', { itemId: null }), 'Đã bỏ dùng, thẻ trở về mặc định')}>Đang dùng · Bỏ dùng</button>;
    if (owned.includes(it.id)) return <button className="btn btn-primary w-full" disabled={!!busy} onClick={() => act(it.id, () => call('shop/equip', 'POST', { itemId: it.id }), `Đã dùng thẻ ${it.name}`)}>Dùng thẻ này</button>;
    const short = it.price - gp;
    return <button className="btn btn-primary w-full" disabled={!!busy || short > 0} onClick={() => act(it.id, () => call('shop/buy', 'POST', { itemId: it.id }), `Đã mua thẻ ${it.name}`)}>{short > 0 ? `Thiếu ${fmtGP(short)} GP` : `Mua · ${fmtGP(it.price)} GP`}</button>;
  };

  return (
    <section>
      <PageTitle title="Cửa hàng" />
      {tab !== 'teams' && <div className="panel p-4 sm:p-5 mb-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="w-11 h-11 grid place-items-center rounded-full bg-amber-400/15 border border-amber-300/40 text-amber-200"><Coins size={22} aria-hidden /></span>
            <div><div className="text-xs text-mist">GenPoint (GP) của bạn</div><div className="score text-4xl">{me ? fmtGP(gp) : '—'}</div></div>
          </div>
          <ul className="text-xs text-mist space-y-0.5">
            <li>Thắng +100 GP, hòa +50 GP</li>
            <li>Phong độ trận S/A/B/C/D: +200/150/100/50/0 GP</li>
          </ul>
        </div>
      </div>}
      <div className="mb-4"><Seg full value={tab} onChange={setTab} options={[{ id: 'cards', label: 'Thẻ cầu thủ' }, { id: 'daily', label: 'Daily Game' }, { id: 'teams', label: 'Chia Team' }]} /></div>
      {msg && <p className={`mb-3 text-sm ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">{msg.t}</p>}

      {tab === 'cards' && (
        data.items.length === 0 ? <div className="panel !border-dashed p-10 text-center text-mist text-sm">Cửa hàng chưa có vật phẩm nào.</div> : (
          <ul className="grid grid-cols-2 lg:grid-cols-3 gap-4">
            {data.items.map(it => (
              <li key={it.id} className="flex flex-col gap-3 min-w-0">
                <FutCard preview row={preview.row} info={preview.info} skin={it} />
                <div className="px-1 min-w-0">
                  <div className="font-bold break-words">{it.name}</div>
                  <div className="text-xs text-mist break-words">{it.club ? `${it.club} · ` : ''}{fmtGP(it.price)} GP</div>
                </div>
                {action(it)}
              </li>
            ))}
          </ul>
        )
      )}
      {tab === 'daily' && <DailyGame data={data} reload={reload} />}
      {tab === 'teams' && <Teams data={data} />}

      {me && !!me.gpLog?.length && tab === 'cards' && (
        <div className="panel p-4 sm:p-5 mt-6">
          <h2 className="font-extrabold text-lg mb-3">Lịch sử GP gần đây</h2>
          <ul className="divide-y divide-line/50">
            {me.gpLog.slice(0, 6).map((l, i) => (
              <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="min-w-0 break-words">{l.note}<span className="block text-xs text-mist">{new Date(l.at).toLocaleDateString('vi-VN')}</span></span>
                <span className={`font-bold tabular-nums ${l.amount >= 0 ? 'text-emerald-300' : 'text-rose-300'}`}>{l.amount >= 0 ? '+' : '−'}{fmtGP(Math.abs(l.amount))}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
