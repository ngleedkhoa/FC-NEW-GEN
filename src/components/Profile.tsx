import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { call, playerRows, POSITIONS, setPlayerToken, today, type Data } from '../lib';
import { formFor } from '../form';
import { Avatar, FormBadge, ImagePicker, PageTitle } from './ui';

export function Profile({ data, reload }: { data: Data; reload: () => void }) {
  const me = data.me;
  const [u, setU] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [cur, setCur] = useState('');
  const [nu, setNu] = useState<string | null>(null);
  const [np, setNp] = useState('');
  const [num, setNum] = useState(data.me?.number != null ? String(data.me.number) : '');

  const login = async () => {
    try { const r = await call<{ token: string }>('login', 'POST', { username: u, password: pw }); setPlayerToken(r.token); setPw(''); setMsg(null); reload(); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };
  const save = async () => {
    try {
      await call('me/update', 'POST', { currentPassword: cur, ...(nu !== null && nu !== me!.username ? { username: nu } : {}), ...(np ? { newPassword: np } : {}) });
      setCur(''); setNp(''); setNu(null); setMsg({ ok: true, t: 'Đã cập nhật thông tin' }); reload();
    } catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };
  const togglePos = async (pos: string) => {
    const cur = me!.positions || [];
    const next = cur.includes(pos) ? cur.filter(x => x !== pos) : [...cur, pos];
    if (next.length > 3) { setMsg({ ok: false, t: 'Chọn tối đa 3 vị trí' }); return; }
    try { await call('me/positions', 'POST', { positions: next }); setMsg(null); reload(); } catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };

  const saveNum = async (clear = false) => {
    try { await call('me/number', 'POST', { number: clear ? null : num }); if (clear) setNum(''); setMsg({ ok: true, t: clear ? 'Đã bỏ số áo' : 'Đã lưu số áo' }); reload(); }
    catch (e: any) { setMsg({ ok: false, t: e.message }); }
  };

  if (!me) {
    return (
      <section className="max-w-md mx-auto">
        <PageTitle title="Đăng nhập" />
        <div className="panel p-5 sm:p-6 space-y-4">
          <div><label className="label" htmlFor="u">Tên đăng nhập</label><input id="u" className="field" autoCapitalize="none" autoComplete="username" value={u} onChange={e => setU(e.target.value)} /></div>
          <div><label className="label" htmlFor="p">Mật khẩu</label><input id="p" className="field" type="password" autoComplete="current-password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} /></div>
          {msg && <p className="text-sm text-rose-300">{msg.t}</p>}
          <button className="btn btn-primary w-full" onClick={login}>Đăng nhập</button>
        </div>
      </section>
    );
  }

  const r = playerRows([me], data.matches)[0];
  const form = formFor(me.id, data.matches, me.formAdj || 0, today());
  const mine = me.positions || [];
  return (
    <section className="max-w-2xl mx-auto">
      <PageTitle title={me.name} right={<button className="btn btn-ghost" onClick={() => { setPlayerToken(null); reload(); }}><LogOut size={15} />Đăng xuất</button>} />
      <div className="panel p-5 sm:p-6 flex flex-wrap items-center gap-5">
        <Avatar p={me} size={88} />
        <div className="flex-1 min-w-[200px]">
          <div className="grid grid-cols-3 gap-3 text-center mb-4">
            {[['Trận', r.played], ['Bàn thắng', r.goals], ['Kiến tạo', r.assists]].map(([l, v]) => <div key={l as string}><div className="score text-4xl">{v}</div><div className="text-xs text-mist mt-1">{l}</div></div>)}
          </div>
          <p className="flex items-center gap-2 mb-4 text-sm text-mist"><FormBadge grade={form.grade} title={`${form.score} điểm`} />Phong độ hiện tại. Ra sân đều để giữ phong độ.</p>
          <ImagePicker label="Tải ảnh đại diện từ máy" onPick={async d => { try { await call('me/avatar', 'POST', { dataUrl: d }); reload(); } catch (e: any) { setMsg({ ok: false, t: e.message }); } }} />
        </div>
      </div>

      <div className="panel p-5 sm:p-6 mt-4">
        <div className="eyebrow">Vị trí yêu thích</div>
        <p className="text-sm text-mist mt-1 mb-4">Chọn tối đa 3 vị trí, bấm lần nữa để bỏ chọn.</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {POSITIONS.map(pos => {
            const on = mine.includes(pos);
            return (
              <button key={pos} type="button" aria-pressed={on} onClick={() => togglePos(pos)}
                className={`min-h-11 rounded-xl border text-sm font-bold cursor-pointer transition-all duration-200 ${on ? 'bg-gradient-to-b from-violet-500 to-indigo-600 border-violet-300/60 text-white shadow-[0_6px_14px_-4px_rgba(91,61,245,.65)]' : 'border-line text-mist hover:text-white hover:border-violet-400/50'}`}>{pos}</button>
            );
          })}
        </div>
      </div>

      <div className="panel p-5 sm:p-6 mt-4">
        <div className="eyebrow">Số áo yêu thích</div>
        <p className="text-sm text-mist mt-1 mb-4">Chọn một số từ 0 đến 99.</p>
        <div className="flex flex-wrap items-end gap-3">
          <div className="w-28"><label className="label" htmlFor="num">Số áo</label>
            <input id="num" className="field score !text-2xl text-center" type="number" inputMode="numeric" min={0} max={99} value={num} onChange={e => setNum(e.target.value.slice(0, 2))} /></div>
          <button className="btn btn-primary" onClick={() => saveNum()}>Lưu số áo</button>
          {me.number != null && <button className="btn btn-ghost" onClick={() => saveNum(true)}>Bỏ số áo</button>}
        </div>
      </div>

      <div className="panel p-5 sm:p-6 mt-4 space-y-4">
        <div className="eyebrow">Đổi tên đăng nhập hoặc mật khẩu</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label" htmlFor="nu">Tên đăng nhập</label><input id="nu" className="field" autoCapitalize="none" value={nu ?? me.username ?? ''} onChange={e => setNu(e.target.value)} /></div>
          <div><label className="label" htmlFor="np">Mật khẩu mới (bỏ trống nếu giữ nguyên)</label><input id="np" className="field" type="password" autoComplete="new-password" value={np} onChange={e => setNp(e.target.value)} /></div>
        </div>
        <div><label className="label" htmlFor="cp">Mật khẩu hiện tại (để xác nhận)</label><input id="cp" className="field" type="password" autoComplete="current-password" value={cur} onChange={e => setCur(e.target.value)} /></div>
        <button className="btn btn-primary" onClick={save}>Lưu thay đổi</button>
      </div>
      {msg && <p className={`mt-3 text-sm ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">{msg.t}</p>}
    </section>
  );
}
