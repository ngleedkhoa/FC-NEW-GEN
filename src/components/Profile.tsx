import { useState } from 'react';
import { LogOut } from 'lucide-react';
import { call, playerRows, setPlayerToken, type Data } from '../lib';
import { Avatar, ImagePicker, PageTitle } from './ui';

export function Profile({ data, reload }: { data: Data; reload: () => void }) {
  const me = data.me;
  const [u, setU] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [cur, setCur] = useState('');
  const [nu, setNu] = useState<string | null>(null);
  const [np, setNp] = useState('');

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

  if (!me) {
    return (
      <section className="max-w-md mx-auto">
        <PageTitle eyebrow="Dành cho cầu thủ" title="Đăng Nhập" />
        <div data-enter="2" className="panel p-6 space-y-4">
          <div><label className="label">Tên đăng nhập</label><input className="field" autoCapitalize="none" value={u} onChange={e => setU(e.target.value)} placeholder="vd: phanthienan" /></div>
          <div><label className="label">Mật khẩu</label><input className="field" type="password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && login()} /></div>
          {msg && <p className="text-sm text-rose-300">{msg.t}</p>}
          <button className="btn btn-primary w-full" onClick={login}>Đăng nhập</button>
          <p className="text-xs text-mist">Tên đăng nhập là họ tên viết liền không dấu. Mật khẩu mặc định: <b className="text-violet-200">fcnewgen123</b> — hãy đổi sau khi vào.</p>
        </div>
      </section>
    );
  }

  const r = playerRows([me], data.matches)[0];
  return (
    <section className="max-w-2xl mx-auto">
      <PageTitle eyebrow="Trang cá nhân" title={me.name} right={<button className="btn btn-ghost" onClick={() => { setPlayerToken(null); reload(); }}><LogOut size={15} />Đăng xuất</button>} />
      <div data-enter="2" className="panel p-6 flex flex-wrap items-center gap-6">
        <Avatar p={me} size={96} />
        <div className="flex-1 min-w-[200px]">
          <div className="grid grid-cols-3 gap-3 text-center mb-4">
            {[['Trận', r.played], ['Bàn thắng', r.goals], ['Kiến tạo', r.assists]].map(([l, v]) => <div key={l as string}><div className="score text-4xl">{v}</div><div className="eyebrow !text-mist !text-[.62rem]">{l}</div></div>)}
          </div>
          <ImagePicker label="Tải ảnh đại diện từ máy" onPick={async d => { try { await call('me/avatar', 'POST', { dataUrl: d }); reload(); } catch (e: any) { setMsg({ ok: false, t: e.message }); } }} />
        </div>
      </div>
      <div data-enter="3" className="panel p-6 mt-4 space-y-4">
        <div className="eyebrow">Đổi tên đăng nhập / mật khẩu</div>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className="label">Tên đăng nhập</label><input className="field" autoCapitalize="none" value={nu ?? me.username ?? ''} onChange={e => setNu(e.target.value)} /></div>
          <div><label className="label">Mật khẩu mới (bỏ trống nếu giữ nguyên)</label><input className="field" type="password" value={np} onChange={e => setNp(e.target.value)} /></div>
        </div>
        <div><label className="label">Mật khẩu hiện tại (để xác nhận)</label><input className="field" type="password" value={cur} onChange={e => setCur(e.target.value)} /></div>
        {msg && <p className={`text-sm ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.t}</p>}
        <button className="btn btn-primary" onClick={save}>Lưu thay đổi</button>
      </div>
    </section>
  );
}
