import { useState } from 'react';
import { Lock, LockOpen, Pencil, Trash2 } from 'lucide-react';
import { call, fmtMonth, type BallotView, type Data } from '../lib';
import { STATUS, windowText } from './Ballon';
import { Empty } from './ui';

const toLocalInput = (ms: number | null) => (ms ? new Date(ms - new Date(ms).getTimezoneOffset() * 6e4).toISOString().slice(0, 16) : '');
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/** Admin: mở đợt bình chọn, đặt khung thời gian, khóa / mở lại. Admin không xem được phiếu trước khi công bố. */
export function BallotAdmin({ data, reload }: { data: Data; reload: () => Promise<unknown> }) {
  const [month, setMonth] = useState(thisMonth());
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [note, setNote] = useState('');
  const run = async (f: () => Promise<unknown>, ok: string) => { try { await f(); setNote(ok); await reload(); } catch (e: any) { setNote('Lỗi: ' + e.message); } };
  const save = () => run(() => call('admin/ballot', 'POST', { month, startAt: start ? new Date(start).getTime() : null, endAt: end ? new Date(end).getTime() : null }, true), `Đã lưu đợt bình chọn tháng ${fmtMonth(month)}`);
  const edit = (b: BallotView) => { setMonth(b.month); setStart(toLocalInput(b.startAt)); setEnd(toLocalInput(b.endAt)); window.scrollTo({ top: 0, behavior: 'smooth' }); };

  return (
    <div className="space-y-5">
      {note && <p className="text-sm text-violet-200 break-words" role="status">{note}</p>}
      <div className="panel p-4 sm:p-5 space-y-4">
        <h2 className="font-extrabold text-lg">Mở hoặc sửa đợt bình chọn Quả Bóng Vàng</h2>
        <div className="grid sm:grid-cols-3 gap-3">
          <div><label className="label" htmlFor="bm">Tháng</label><input id="bm" className="field" type="month" value={month} onChange={e => setMonth(e.target.value)} /></div>
          <div><label className="label" htmlFor="bs">Bắt đầu (bỏ trống = mở ngay)</label><input id="bs" className="field" type="datetime-local" value={start} onChange={e => setStart(e.target.value)} /></div>
          <div><label className="label" htmlFor="be">Kết thúc (bỏ trống = không giới hạn)</label><input id="be" className="field" type="datetime-local" value={end} onChange={e => setEnd(e.target.value)} /></div>
        </div>
        <p className="text-xs text-mist">Ứng viên là cầu thủ đã ra sân ít nhất một trận trong tháng. Mỗi phiếu gồm 7 cầu thủ (điểm 15-12-10-8-6-4-2). Kết quả hiện khi mọi người đã bình chọn xong, hết giờ hoặc bạn bấm Khóa. Phiếu bầu luôn được giữ kín với cả admin.</p>
        <button className="btn btn-primary" disabled={!month} onClick={save}>Lưu đợt bình chọn</button>
      </div>

      <div>
        <h2 className="font-extrabold text-lg mb-3">Các đợt bình chọn ({data.ballots.length})</h2>
        {data.ballots.length === 0 ? <Empty>Chưa có đợt bình chọn nào.</Empty> : (
          <ul className="panel divide-y divide-line/60">
            {data.ballots.map(b => {
              const [label, tone] = STATUS[b.status];
              return (
                <li key={b.month} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3">
                  <div className="flex-1 min-w-[12rem]">
                    <div className="flex items-center gap-2 flex-wrap"><span className="font-semibold">Tháng {fmtMonth(b.month)}</span><span className={`tag ${tone} !text-[.7rem]`}><span>{label}</span></span>{b.locked && <span className="text-xs text-amber-200">đã khóa</span>}</div>
                    <div className="text-xs text-mist break-words">{windowText(b)} · {b.voted}/{b.total} đã bình chọn</div>
                  </div>
                  <div className="flex gap-2 ml-auto">
                    <button className="btn btn-ghost !px-3" aria-label="Sửa khung thời gian" onClick={() => edit(b)}><Pencil size={15} /></button>
                    <button className="btn btn-ghost" onClick={() => run(() => call(`admin/ballot/${b.month}/lock`, 'POST', { locked: !b.locked }, true), b.locked ? 'Đã mở lại bình chọn' : 'Đã khóa, kết quả được công bố')}>{b.locked ? <><LockOpen size={15} />Mở lại</> : <><Lock size={15} />Khóa và công bố</>}</button>
                    <button className="btn btn-danger !px-3" aria-label="Xóa đợt bình chọn" onClick={() => confirm(`Xóa đợt bình chọn tháng ${fmtMonth(b.month)} cùng toàn bộ phiếu bầu?`) && run(() => call(`admin/ballot/${b.month}`, 'DELETE', undefined, true), 'Đã xóa đợt bình chọn')}><Trash2 size={15} /></button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
