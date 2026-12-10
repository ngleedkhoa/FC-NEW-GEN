import { useRef, useState } from 'react';
import { Coins, Plus, Trash2 } from 'lucide-react';
import { call, fmtGP, type Data, type Item } from '../lib';
import { FutCard } from './FutCard';
import { Empty } from './ui';
import { SAMPLE_INFO, SAMPLE_ROW } from './Shop';

type Reload = () => Promise<unknown>;

/** Thu nhỏ ảnh tải lên (tối đa 640px) thành data URL để lưu nhẹ */
function readImage(f: File, max = 640): Promise<string> {
  return new Promise((ok, no) => {
    const img = new Image();
    img.onload = () => {
      const k = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
      c.getContext('2d')!.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(img.src); ok(c.toDataURL('image/jpeg', 0.82));
    };
    img.onerror = () => no(new Error('Không đọc được ảnh'));
    img.src = URL.createObjectURL(f);
  });
}

const PATTERNS = [['plain', 'Trơn'], ['vstripes', 'Sọc dọc'], ['hband', 'Dải ngang'], ['diag', 'Sọc chéo']] as const;

/** Admin: thưởng GP, thêm / sửa / xóa vật phẩm cửa hàng */
export function ShopAdmin({ data, reload }: { data: Data; reload: Reload }) {
  const [note, setNote] = useState('');
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); setNote(ok); await reload(); } catch (e: any) { setNote('Lỗi: ' + e.message); } };

  // ----- thưởng GP -----
  const [pid, setPid] = useState('');
  const [amount, setAmount] = useState('');
  const [why, setWhy] = useState('');
  const reward = () => run(async () => { await call('admin/gp', 'POST', { playerId: pid, amount: Number(amount), note: why }, true); setAmount(''); setWhy(''); }, 'Đã cập nhật GP');

  // ----- thêm vật phẩm -----
  const [f, setF] = useState({ name: '', club: '', price: '500', c1: '#4b35e0', c2: '#0a0824', pattern: 'plain', num: '' });
  const [img, setImg] = useState('');
  const file = useRef<HTMLInputElement>(null);
  const add = () => run(async () => {
    await call('admin/items', 'POST', { ...f, price: Number(f.price), num: f.num === '' ? null : Number(f.num), image: img }, true);
    setF({ name: '', club: '', price: '500', c1: '#4b35e0', c2: '#0a0824', pattern: 'plain', num: '' }); setImg('');
  }, 'Đã thêm vật phẩm');
  const draft: Item = { id: 'draft', name: f.name, club: f.club, price: Number(f.price) || 0, c1: f.c1, c2: f.c2, pattern: f.pattern as Item['pattern'], num: f.num === '' ? null : Number(f.num) };

  return (
    <div className="space-y-5">
      {note && <p className="text-sm text-violet-200 break-words" role="status">{note}</p>}

      <div className="panel p-4 sm:p-5 space-y-3">
        <h2 className="font-extrabold text-lg flex items-center gap-2"><Coins size={18} aria-hidden />Thưởng GP</h2>
        <div className="grid sm:grid-cols-[1.2fr_.7fr_1.2fr_auto] gap-2 items-end">
          <div><label className="label" htmlFor="gpp">Cầu thủ</label>
            <select id="gpp" className="field" value={pid} onChange={e => setPid(e.target.value)}><option value="">Chọn cầu thủ</option>{data.players.map(p => <option key={p.id} value={p.id}>{p.name} ({fmtGP(p.gp ?? 0)} GP)</option>)}</select></div>
          <div><label className="label" htmlFor="gpa">Số GP (âm để trừ)</label><input id="gpa" className="field" type="number" inputMode="numeric" value={amount} onChange={e => setAmount(e.target.value)} /></div>
          <div><label className="label" htmlFor="gpn">Lý do</label><input id="gpn" className="field" value={why} placeholder="Thưởng MVP tuần" onChange={e => setWhy(e.target.value)} /></div>
          <button className="btn btn-primary" disabled={!pid || !Number(amount)} onClick={reward}>Cập nhật</button>
        </div>
      </div>

      <div className="panel p-4 sm:p-5">
        <h2 className="font-extrabold text-lg mb-3">Thêm vật phẩm (thẻ cầu thủ)</h2>
        <div className="grid md:grid-cols-[minmax(0,1fr)_12rem] gap-5">
          <div className="grid sm:grid-cols-2 gap-3 content-start">
            <div><label className="label" htmlFor="in">Tên</label><input id="in" className="field" value={f.name} onChange={e => setF({ ...f, name: e.target.value })} /></div>
            <div><label className="label" htmlFor="ic">Câu lạc bộ</label><input id="ic" className="field" value={f.club} onChange={e => setF({ ...f, club: e.target.value })} /></div>
            <div><label className="label" htmlFor="ip">Giá (GP)</label><input id="ip" className="field" type="number" inputMode="numeric" min={0} value={f.price} onChange={e => setF({ ...f, price: e.target.value })} /></div>
            <div><label className="label" htmlFor="inum">Số áo (tuỳ chọn)</label><input id="inum" className="field" type="number" inputMode="numeric" min={0} max={99} value={f.num} onChange={e => setF({ ...f, num: e.target.value })} /></div>
            <div className="flex gap-3"><div className="flex-1"><label className="label" htmlFor="c1">Màu 1</label><input id="c1" className="field !p-1" type="color" value={f.c1} onChange={e => setF({ ...f, c1: e.target.value })} /></div>
              <div className="flex-1"><label className="label" htmlFor="c2">Màu 2</label><input id="c2" className="field !p-1" type="color" value={f.c2} onChange={e => setF({ ...f, c2: e.target.value })} /></div></div>
            <div><label className="label" htmlFor="pt">Họa tiết</label><select id="pt" className="field" value={f.pattern} onChange={e => setF({ ...f, pattern: e.target.value })}>{PATTERNS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></div>
            <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
              <input ref={file} type="file" accept="image/*" hidden onChange={async e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) try { setImg(await readImage(x)); } catch (er: any) { setNote(er.message); } }} />
              <button type="button" className="btn btn-ghost" onClick={() => file.current?.click()}>{img ? 'Đổi ảnh mờ' : 'Tải ảnh mờ (tuỳ chọn)'}</button>
              {img && <button type="button" className="btn btn-ghost" onClick={() => setImg('')}>Bỏ ảnh</button>}
              <span className="text-xs text-mist">Ảnh hiện mờ ở bên phải thẻ để không che số liệu. Không tải ảnh thì dùng hình cầu thủ mờ mặc định.</span>
            </div>
            <div className="sm:col-span-2"><button className="btn btn-primary" disabled={!f.name.trim()} onClick={add}><Plus size={16} />Thêm vật phẩm</button></div>
          </div>
          <div className="w-44 mx-auto md:w-full"><FutCard preview row={SAMPLE_ROW} info={SAMPLE_INFO} skin={img ? { ...draft, previewSrc: img } : draft} /></div>
        </div>
      </div>

      <div>
        <h2 className="font-extrabold text-lg mb-3">Vật phẩm đang bán ({data.items.length})</h2>
        {data.items.length === 0 ? <Empty>Chưa có vật phẩm nào.</Empty> : (
          <ul className="panel divide-y divide-line/60">{data.items.map(it => <ItemRow key={it.id} it={it} run={run} />)}</ul>
        )}
      </div>
    </div>
  );
}

function ItemRow({ it, run }: { it: Item; run: (f: () => Promise<unknown>, ok: string) => void }) {
  const [price, setPrice] = useState(String(it.price));
  const file = useRef<HTMLInputElement>(null);
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
      <span className="w-9 h-9 rounded-lg shrink-0 border border-line" style={{ background: `linear-gradient(155deg, ${it.c1}, ${it.c2})` }} aria-hidden />
      <div className="flex-1 min-w-[8rem]"><div className="font-semibold break-words">{it.name}</div><div className="text-xs text-mist break-words">{it.club || 'Không ghi CLB'}{it.imgVer ? ' · có ảnh' : ''}</div></div>
      <div className="flex items-center gap-2">
        <input className="field !w-24" type="number" inputMode="numeric" min={0} value={price} aria-label={`Giá của ${it.name}`} onChange={e => setPrice(e.target.value)} />
        <button className="btn btn-ghost" disabled={Number(price) === it.price} onClick={() => run(() => call(`admin/items/${it.id}`, 'PUT', { price: Number(price) }, true), `Đã đổi giá ${it.name}`)}>Lưu giá</button>
      </div>
      <div className="flex gap-2 ml-auto">
        <input ref={file} type="file" accept="image/*" hidden onChange={async e => { const x = e.target.files?.[0]; e.target.value = ''; if (x) run(async () => call(`admin/items/${it.id}`, 'PUT', { image: await readImage(x) }, true), `Đã đổi ảnh ${it.name}`); }} />
        <button className="btn btn-ghost" onClick={() => file.current?.click()}>Ảnh</button>
        {it.imgVer && <button className="btn btn-ghost" onClick={() => run(() => call(`admin/items/${it.id}`, 'PUT', { removeImage: true }, true), `Đã xóa ảnh ${it.name}`)}>Xóa ảnh</button>}
        <button className="btn btn-danger !px-3" aria-label={`Xóa ${it.name}`} onClick={() => confirm(`Xóa vật phẩm ${it.name}? Người đã mua sẽ được hoàn lại GP.`) && run(() => call(`admin/items/${it.id}`, 'DELETE', undefined, true), `Đã xóa ${it.name}`)}><Trash2 size={15} /></button>
      </div>
    </li>
  );
}
