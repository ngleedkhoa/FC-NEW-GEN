import { useRef, type ReactNode } from 'react';
import { ShieldHalf, X, CalendarRange } from 'lucide-react';
import type { Player } from '../lib';

export function Avatar({ p, size = 36 }: { p?: Player | null; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (p?.avatarVer) return <img src={`/api/img/avatar/${p.id}?v=${p.avatarVer}`} alt={p.name} style={style} className="rounded-full object-cover shrink-0 ring-1 ring-violet/40" />;
  const ini = (p?.name || '?').split(' ').slice(-2).map(w => w[0]).join('').toUpperCase();
  return <span style={style} className="rounded-full shrink-0 grid place-items-center font-bold text-white bg-gradient-to-br from-violet-600 to-blue-600 ring-1 ring-violet/40">{ini}</span>;
}

/** Logo: own = logo CLB (mặc định là khiên NG), không own = logo trống */
export function Crest({ own, logoVer, size = 64 }: { own: boolean; logoVer: number; size?: number }) {
  if (!own) return <span style={{ width: size, height: size }} className="grid place-items-center rounded-full border border-dashed border-violet-400/30 text-violet-300/40"><ShieldHalf size={size * 0.5} strokeWidth={1.4} /></span>;
  if (logoVer) return <img src={`/api/img/logo?v=${logoVer}`} alt="Logo" style={{ width: size, height: size }} className="object-contain" />;
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-label="FC NEW GEN">
      <defs><linearGradient id="cg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8b5cf6" /><stop offset="1" stopColor="#3b5bff" /></linearGradient></defs>
      <path d="M32 3 7 11v19c0 14 10 24 25 31 15-7 25-17 25-31V11z" fill="url(#cg)" stroke="#ddd6fe" strokeWidth="1.5" />
      <text x="32" y="40" fontSize="23" fontWeight="800" textAnchor="middle" fill="#fff" fontFamily="Barlow Condensed, sans-serif">NG</text>
    </svg>
  );
}

export function PageTitle({ eyebrow, title, right }: { eyebrow: string; title: string; right?: ReactNode }) {
  return (
    <div data-enter className="flex flex-wrap items-end justify-between gap-4 pb-5">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h1 className="h-display text-4xl sm:text-5xl mt-1.5 text-white">{title}</h1>
      </div>
      {right}
    </div>
  );
}

export function Seg<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[] }) {
  return (
    <div className="inline-flex p-1 rounded-xl bg-night/70 border border-line">
      {options.map(o => (
        <button key={o.id} type="button" onClick={() => onChange(o.id)}
          className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition cursor-pointer ${value === o.id ? 'bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow shadow-violet-900/60' : 'text-mist hover:text-white'}`}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

const iso = (d: Date) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
export function DateFilter({ from, to, onChange }: { from: string; to: string; onChange: (f: string, t: string) => void }) {
  const now = new Date();
  const presets = [
    { l: 'Tất cả', f: '', t: '' },
    { l: '7 ngày', f: iso(new Date(now.getTime() - 6 * 864e5)), t: iso(now) },
    { l: '30 ngày', f: iso(new Date(now.getTime() - 29 * 864e5)), t: iso(now) },
    { l: 'Tháng này', f: iso(new Date(now.getFullYear(), now.getMonth(), 1)), t: iso(now) },
    { l: 'Năm nay', f: `${now.getFullYear()}-01-01`, t: iso(now) },
  ];
  return (
    <div className="flex flex-wrap items-center gap-2">
      <CalendarRange size={16} className="text-violet-300" />
      {presets.map(p => (
        <button key={p.l} type="button" onClick={() => onChange(p.f, p.t)}
          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border cursor-pointer transition ${from === p.f && to === p.t ? 'bg-violet-600/40 border-violet-400/60 text-white' : 'border-line text-mist hover:text-white hover:border-violet-400/40'}`}>{p.l}</button>
      ))}
      <input type="date" aria-label="Từ ngày" value={from} onChange={e => onChange(e.target.value, to)} className="field !w-auto !py-1 !text-xs" />
      <span className="text-mist text-xs">→</span>
      <input type="date" aria-label="Đến ngày" value={to} onChange={e => onChange(from, e.target.value)} className="field !w-auto !py-1 !text-xs" />
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  return (
    <div className="fixed inset-0 z-50 grid place-items-center p-3 bg-black/70 backdrop-blur-sm" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div className={`panel w-full ${wide ? 'max-w-3xl' : 'max-w-md'} max-h-[92vh] overflow-y-auto !bg-panel`}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-line bg-panel/95 backdrop-blur">
          <h3 className="h-display text-2xl">{title}</h3>
          <button onClick={onClose} aria-label="Đóng" className="p-1.5 rounded-lg hover:bg-white/10 cursor-pointer"><X size={18} /></button>
        </div>
        <div className="p-5">{children}</div>
      </div>
    </div>
  );
}

export const Empty = ({ children }: { children: ReactNode }) => (
  <div className="panel !border-dashed p-10 text-center text-mist text-sm">{children}</div>
);

/** Chọn ảnh → thu nhỏ → data URL */
export function ImagePicker({ label, onPick, mode = 'cover', size = 256 }: { label: string; onPick: (dataUrl: string) => void | Promise<void>; mode?: 'cover' | 'contain'; size?: number }) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = (f?: File) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas'); c.width = c.height = size;
      const x = c.getContext('2d')!;
      const k = mode === 'cover' ? Math.max(size / img.width, size / img.height) : Math.min(size / img.width, size / img.height);
      const w = img.width * k, h = img.height * k;
      x.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
      onPick(c.toDataURL(mode === 'cover' ? 'image/jpeg' : 'image/png', 0.85));
      URL.revokeObjectURL(img.src);
    };
    img.src = URL.createObjectURL(f);
  };
  return (
    <>
      <input ref={ref} type="file" accept="image/*" hidden onChange={e => { handle(e.target.files?.[0]); e.target.value = ''; }} />
      <button type="button" className="btn btn-ghost" onClick={() => ref.current?.click()}>{label}</button>
    </>
  );
}
