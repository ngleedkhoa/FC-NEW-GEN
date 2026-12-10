import { useRef, useState } from 'react';
import { ChevronDown, LogOut, Smartphone } from 'lucide-react';
import { call, playerRows, POSITIONS, setPlayerToken, type Data } from '../lib';
import { infoMap } from '../rules';
import { Avatar, FormBadge, ImagePicker, Ovr, PageTitle } from './ui';

/** Mục nổi gọn: bấm vào tiêu đề mới hiện hướng dẫn cài web app */
function InstallGuide() {
  const [open, setOpen] = useState(false);
  const Steps = ({ title, steps }: { title: string; steps: string[] }) => (
    <div>
      <h3 className="font-bold text-white mb-2">{title}</h3>
      <ol className="list-decimal pl-5 space-y-1.5 text-sm text-white/85">{steps.map(s => <li key={s}>{s}</li>)}</ol>
    </div>
  );
  return (
    <div className="panel mt-4 overflow-hidden">
      <button type="button" aria-expanded={open} aria-controls="install-guide" onClick={() => setOpen(o => !o)} className="w-full min-h-14 px-5 sm:px-6 py-3 flex items-center gap-3 text-left cursor-pointer touch-manipulation">
        <Smartphone size={18} className="text-violet-300 shrink-0" />
        <span className="flex-1 font-bold">Tải web về máy (cài như ứng dụng)</span>
        <ChevronDown size={18} className={`text-mist transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div id="install-guide" className="px-5 sm:px-6 pb-5 space-y-5 border-t border-line pt-4">
          <Steps title="Cách cài Web App trên iPhone" steps={[
            'Mở Safari và truy cập vào địa chỉ ứng dụng web.',
            'Nhấn biểu tượng Chia sẻ (hình vuông có mũi tên hướng lên) ở thanh công cụ.',
            'Cuộn xuống và chọn Thêm vào Màn hình chính.',
            'Đặt tên ứng dụng (nếu muốn) rồi nhấn Thêm để biểu tượng xuất hiện ngoài màn hình chính.',
          ]} />
          <Steps title="Cách cài Web App trên Android (Chrome)" steps={[
            'Mở Google Chrome và vào trang web cần dùng.',
            'Nhấn biểu tượng ba chấm ở góc trên bên phải.',
            'Chọn Thêm vào Màn hình chính hoặc Cài đặt ứng dụng.',
            'Xác nhận tên và nhấn Thêm / Cài đặt để tạo lối tắt ứng dụng.',
          ]} />
        </div>
      )}
    </div>
  );
}

export function Profile({ data, reload }: { data: Data; reload: () => void }) {
  const me = data.me;
  const [u, setU] = useState('');
  const [pw, setPw] = useState('');
  const [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null);
  const [cur, setCur] = useState('');
  const [nu, setNu] = useState<string | null>(null);
  const [np, setNp] = useState('');
  const [localPos, setLocalPos] = useState<string[] | null>(null);
  const posSeq = useRef(0);
  const posChain = useRef<Promise<unknown>>(Promise.resolve());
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
  // Cập nhật giao diện ngay khi bấm, gửi lên máy chủ ở nền; lỗi thì hoàn tác
  const togglePos = (pos: string) => {
    const cur = localPos ?? me!.positions ?? [];
    const next = cur.includes(pos) ? cur.filter(x => x !== pos) : [...cur, pos];
    if (next.length > 3) { setMsg({ ok: false, t: 'Chỉ chọn tối đa 3 vị trí, hãy bỏ một vị trí trước' }); return; }
    setMsg(null); setLocalPos(next);
    const seq = ++posSeq.current;
    // gửi tuần tự để lần bấm sau luôn ghi đè lần bấm trước
    posChain.current = posChain.current.catch(() => {}).then(() => call('me/positions', 'POST', { positions: next }))
      .then(() => { if (seq === posSeq.current) return Promise.resolve(reload()).then(() => setLocalPos(null)); })
      .catch((e: any) => { if (seq === posSeq.current) { setLocalPos(null); setMsg({ ok: false, t: e.message }); } });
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
  const info = infoMap([me], data.matches).get(me.id)!;
  const mine = localPos ?? me.positions ?? [];
  return (
    <section className="max-w-2xl mx-auto">
      <PageTitle title={me.name} right={<button className="btn btn-ghost" onClick={() => { setPlayerToken(null); reload(); }}><LogOut size={15} />Đăng xuất</button>} />
      <div className="panel p-5 sm:p-6 flex flex-wrap items-center gap-5">
        <Avatar p={me} size={88} tier={info.tier} animate />
        <div className="flex-1 min-w-[200px]">
          <div className="grid grid-cols-3 gap-3 text-center mb-4">
            {[['PL', r.played], ['G', r.goals], ['A', r.assists]].map(([l, v]) => <div key={l as string}><div className="score text-4xl">{v}</div><div className="text-xs text-mist mt-1">{l}</div></div>)}
          </div>
          <p className="flex items-center gap-3 mb-4"><Ovr tier={info.tier} className="text-4xl" /><span className="flex items-center gap-2 text-sm text-mist"><FormBadge grade={info.form} />Phong độ hiện tại</span></p>
          <p className="mb-4 text-sm text-mist">GP: <b className="text-amber-200 tabular-nums">{(me.gp ?? 0).toLocaleString('vi-VN')}</b> · <a href="#/shop" className="text-violet-300 font-semibold underline underline-offset-2">Vào cửa hàng</a></p>
          <ImagePicker label="Tải ảnh đại diện từ máy" onPick={async d => { try { await call('me/avatar', 'POST', { dataUrl: d }); reload(); } catch (e: any) { setMsg({ ok: false, t: e.message }); } }} />
        </div>
      </div>

      <div className="panel p-5 sm:p-6 mt-4">
        <div className="eyebrow">Vị trí yêu thích</div>
        <p className="text-sm text-mist mt-1 mb-4">Chọn 3 vị trí theo thứ tự ưu tiên: vị trí bấm đầu tiên là ưu tiên 1. Bấm lần nữa để bỏ chọn.</p>
        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {POSITIONS.map(pos => {
            const on = mine.includes(pos);
            return (
              <button key={pos} type="button" aria-pressed={on} onClick={() => togglePos(pos)}
                className={`relative min-h-11 rounded-xl border text-sm font-bold cursor-pointer touch-manipulation transition-colors duration-150 ${on ? 'bg-gradient-to-b from-violet-500 to-indigo-600 border-violet-300/60 text-white shadow-[0_6px_14px_-4px_rgba(91,61,245,.65)]' : 'border-line text-mist hover:text-white hover:border-violet-400/50'}`}>
                {pos}{on && <span className="absolute -top-1.5 -right-1.5 w-5 h-5 grid place-items-center rounded-full bg-white text-[#2a1a85] text-[.68rem] font-extrabold">{mine.indexOf(pos) + 1}</span>}
              </button>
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
      <InstallGuide />
    </section>
  );
}
