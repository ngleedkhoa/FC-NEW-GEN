import { useEffect, useRef, type ReactNode } from 'react';
import { createLucideIcon, ShieldHalf, X, CalendarRange } from 'lucide-react';
import { TYPE_LABEL, useCount, type Player } from '../lib';

/** Cúp Quả Bóng Vàng (quả bóng trên đế), cùng nét vẽ với icon lucide */
export const GoldenBall = createLucideIcon('golden-ball', [
  ['circle', { cx: '12', cy: '9', r: '7', key: 'ball' }],
  ['path', { d: 'm12 6 2.85 2.07-1.09 3.36h-3.52L9.15 8.07z', key: 'patch' }],
  ['path', { d: 'M12 6V2M14.85 8.07l3.81-1.23M13.76 11.43l2.35 3.23M10.24 11.43l-2.35 3.23M9.15 8.07 5.34 6.84', key: 'seams' }],
  ['path', { d: 'M9.5 15.6 8 21M14.5 15.6 16 21M6 21h12', key: 'base' }],
]);

export function Avatar({ p, size = 36, tier, animate }: { p?: Player | null; size?: number; tier?: number; animate?: boolean }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  const core = p?.avatarVer
    ? <img src={`/api/img/avatar/${p.id}?v=${p.avatarVer}`} alt={p.name} style={style} className="rounded-full object-cover shrink-0" />
    : <span style={style} className="rounded-full shrink-0 grid place-items-center font-bold text-white bg-gradient-to-br from-violet-600 to-blue-600">{(p?.name || '?').split(' ').slice(-2).map(w => w[0]).join('').toUpperCase()}</span>;
  if (!tier) return p?.avatarVer ? <img src={`/api/img/avatar/${p.id}?v=${p.avatarVer}`} alt={p.name} style={style} className="rounded-full object-cover shrink-0 ring-1 ring-violet/40" /> : core;
  const pad = Math.max(2, Math.round(size / 13));
  return <span className={`frame t${tier} ${animate ? 'anim' : ''}`} style={{ width: size + pad * 2, height: size + pad * 2, padding: pad }}>{core}</span>;
}

/** Overall 6X / 7X / 8X / 9X: đồng, bạc, vàng, cầu vồng pha lê */
export function Ovr({ tier, className = '' }: { tier: number; className?: string }) {
  return <span className={`ovr ovr-${tier} ${className}`} aria-label={`Overall ${tier}X`}>{tier}X</span>;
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

export function PageTitle({ title, right }: { eyebrow?: string; title: string; right?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 pb-5">
      <h1 className="font-extrabold text-3xl sm:text-4xl leading-tight tracking-tight text-white">{title}</h1>
      {right}
    </div>
  );
}

export function Seg<T extends string>({ value, onChange, options, full }: { value: T; onChange: (v: T) => void; options: { id: T; label: string }[]; full?: boolean }) {
  const i = Math.max(0, options.findIndex(o => o.id === value));
  return (
    <div role="group" className={`tabs ${full ? 'w-full' : 'w-full sm:w-auto sm:min-w-[22rem]'}`} style={{ ['--n' as any]: options.length, ['--i' as any]: i }}>
      <span className="tabs-pill" aria-hidden />
      {options.map(o => (
        <button key={o.id} type="button" aria-pressed={value === o.id} onClick={() => onChange(o.id)}>{o.label}</button>
      ))}
    </div>
  );
}

const TAG = {
  keo: 'bg-blue-500/15 text-blue-200 border-blue-400/40',
  derby: 'bg-sky-400/15 text-sky-200 border-sky-300/40',
  noibo: 'bg-violet-500/20 text-violet-100 border-violet-400/45',
} as const;
export function TypeTag({ type }: { type: keyof typeof TAG }) {
  return <span className={`tag ${TAG[type]}`}><span>{TYPE_LABEL[type]}</span></span>;
}

export function Count({ to, signed, suffix = '' }: { to: number; signed?: boolean; suffix?: string }) {
  const v = useCount(Math.abs(to));
  return <>{to < 0 ? '−' : signed && to > 0 ? '+' : ''}{v}{suffix}</>;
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
    <div className="space-y-2 min-w-0">
      <div className="scroll-x -mx-1 px-1 pb-1">
        <div className="flex gap-2 w-max">
          {presets.map(p => (
            <button key={p.l} type="button" onClick={() => onChange(p.f, p.t)}
              className={`min-h-11 px-3.5 rounded-lg text-xs font-semibold border cursor-pointer transition whitespace-nowrap ${from === p.f && to === p.t ? 'bg-violet-600/40 border-violet-400/60 text-white' : 'border-line text-mist hover:text-white hover:border-violet-400/40'}`}>{p.l}</button>
          ))}
        </div>
      </div>
      <div className="flex items-center gap-2">
        <CalendarRange size={16} className="text-violet-300 shrink-0" aria-hidden />
        <input type="date" aria-label="Từ ngày" value={from} onChange={e => onChange(e.target.value, to)} className="field min-w-0 flex-1 !text-xs" />
        <span className="text-mist text-xs" aria-hidden>→</span>
        <input type="date" aria-label="Đến ngày" value={to} onChange={e => onChange(from, e.target.value)} className="field min-w-0 flex-1 !text-xs" />
      </div>
    </div>
  );
}

export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  useEffect(() => { const o = document.body.style.overflow; document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = o; }; }, []);
  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 bg-black/80 modal-bg" onMouseDown={e => e.target === e.currentTarget && onClose()}>
      <div data-noswipe className={`panel panel-solid modal-in w-full ${wide ? 'sm:max-w-3xl' : 'sm:max-w-md'} max-h-[92dvh] overflow-y-auto overscroll-contain !rounded-b-none sm:!rounded-b-[1.25rem] pb-[env(safe-area-inset-bottom)]`}>
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-3.5 border-b border-line bg-[#120d3d]">
          <h2 className="h-display text-2xl">{title}</h2>
          <button onClick={onClose} aria-label="Đóng" className="w-11 h-11 grid place-items-center rounded-lg hover:bg-white/10 active:scale-95 transition cursor-pointer"><X size={18} /></button>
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

/** Chọn logo CLB: tạo 2 ảnh 512px, logo (nền trong suốt) và icon (nền vuông tối để làm icon web/app) */
export function LogoPicker({ label, onPick }: { label: string; onPick: (logo: string, icon: string) => void | Promise<void> }) {
  const ref = useRef<HTMLInputElement>(null);
  const handle = (f?: File) => {
    if (!f) return;
    const img = new Image();
    img.onload = () => {
      const S = 512;
      const make = (scale: number, bg: boolean) => {
        const c = document.createElement('canvas'); c.width = c.height = S;
        const x = c.getContext('2d')!;
        if (bg) { const g = x.createLinearGradient(0, 0, 0, S); g.addColorStop(0, '#1b1050'); g.addColorStop(1, '#0b0826'); x.fillStyle = g; x.fillRect(0, 0, S, S); }
        const k = Math.min((S * scale) / img.width, (S * scale) / img.height), w = img.width * k, h = img.height * k;
        x.drawImage(img, (S - w) / 2, (S - h) / 2, w, h);
        return c.toDataURL('image/png');
      };
      onPick(make(1, false), make(0.66, true));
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

const GRADE_STYLE = {
  S: 'bg-amber-400/20 text-amber-200 border-amber-300/50',
  A: 'bg-violet-500/25 text-violet-100 border-violet-300/50',
  B: 'bg-blue-500/20 text-blue-100 border-blue-400/45',
  C: 'bg-slate-500/25 text-slate-200 border-slate-400/40',
  D: 'bg-rose-500/20 text-rose-200 border-rose-400/40',
} as const;
/** Huy hiệu phong độ S A B C D */
export function FormBadge({ grade, title }: { grade: keyof typeof GRADE_STYLE | null; title?: string }) {
  if (!grade) return <span className="tag bg-slate-500/15 text-slate-300 border-slate-400/30 !px-3 !text-sm" aria-label="Chưa có phong độ"><span>–</span></span>;
  return <span title={title} aria-label={`Phong độ ${grade}`} className={`tag ${GRADE_STYLE[grade]} !px-3 !text-sm !font-extrabold`}><span>{grade}</span></span>;
}
