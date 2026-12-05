import { useEffect, useMemo, type CSSProperties } from 'react';
import type { Player } from '../lib';
import { Avatar } from './ui';

/**
 * Mảnh vụn kim loại bay quanh khung avatar, màu theo Overall:
 * 6X đồng, 7X bạc, 8X vàng, 9X pha lê cầu vồng.
 * Chỉ dùng CSS transform nên nhẹ, tự dừng khi máy bật chế độ giảm chuyển động.
 *
 * Dùng: thay <Avatar p={p} size={70} tier={t} animate /> bằng <AvatarFX p={p} size={70} tier={t} animate />
 *       hoặc đặt <Shards tier={t} size={70} /> trong một thẻ position: relative bao quanh avatar.
 */

const CSS = `
.afx { position: relative; display: inline-grid; place-items: center; flex: none; isolation: isolate; }
.afx > .frame, .afx > img, .afx > span:not(.shards) { position: relative; z-index: 1; }
.shards { position: absolute; inset: 0; pointer-events: none; }
.sh-pivot { position: absolute; left: 50%; top: 50%; width: 0; height: 0; animation: afx-cw var(--t) linear infinite; animation-delay: var(--dl); }
.sh-pivot.ccw { animation-name: afx-ccw; }
.sh-arm { position: absolute; left: 0; top: 0; width: 0; height: 0; transform: translateX(var(--r)); animation: afx-drift var(--dt) ease-in-out infinite; animation-delay: var(--dl); }
.sh-piece { position: absolute; left: calc(var(--w) / -2); top: calc(var(--h) / -2); width: var(--w); height: var(--h); clip-path: var(--clip); transform: rotate(var(--rz)); animation: afx-flip var(--ft) linear infinite; animation-delay: var(--dl); will-change: transform; }
.sh-front { z-index: 2; } .sh-back { z-index: 0; }
.shards.t6 .sh-piece { background: linear-gradient(135deg, #f6c39b, #b4642f 42%, #6b3416 68%, #e8aa7a); }
.shards.t7 .sh-piece { background: linear-gradient(135deg, #ffffff, #a3adc0 42%, #5c677a 68%, #eef2f8); }
.shards.t8 .sh-piece { background: linear-gradient(135deg, #fff8cf, #f6bf24 42%, #9a6a05 68%, #ffe27a); }
.shards.t9 .sh-piece { background: linear-gradient(135deg, rgba(255,255,255,.95), #7cf3ff 22%, #ff9bf0 45%, #fff3a0 66%, #9dffc4 84%, #9aa8ff); background-size: 260% 260%; animation: afx-flip var(--ft) linear infinite, afx-rainbow 3.2s linear infinite; animation-delay: var(--dl), var(--dl); }
.shards.t8 .sh-arm { filter: drop-shadow(0 0 3px rgba(255, 214, 90, .75)); }
.shards.t9 .sh-arm { filter: drop-shadow(0 0 4px rgba(170, 235, 255, .85)); }
.shards.t7 .sh-arm { filter: drop-shadow(0 0 2px rgba(220, 230, 245, .6)); }
@keyframes afx-cw { from { transform: rotate(var(--a)); } to { transform: rotate(calc(var(--a) + 360deg)); } }
@keyframes afx-ccw { from { transform: rotate(var(--a)); } to { transform: rotate(calc(var(--a) - 360deg)); } }
@keyframes afx-drift { 0%, 100% { transform: translateX(var(--r)); } 50% { transform: translateX(calc(var(--r) + var(--dr))); } }
@keyframes afx-flip { from { transform: rotate(var(--rz)) rotateY(0deg); } to { transform: rotate(var(--rz)) rotateY(360deg); } }
@keyframes afx-rainbow { to { background-position: 260% 260%; } }
@media (prefers-reduced-motion: reduce) { .sh-pivot, .sh-arm, .sh-piece { animation: none !important; } }
`;

let injected = false;
function useShardStyles() {
  useEffect(() => {
    if (injected || typeof document === 'undefined') return;
    injected = true;
    const el = document.createElement('style'); el.setAttribute('data-afx', ''); el.textContent = CSS; document.head.appendChild(el);
  }, []);
}

const CLIPS = [
  'polygon(50% 0, 100% 100%, 0 100%)',                 // tam giác
  'polygon(50% 0, 100% 50%, 50% 100%, 0 50%)',         // thoi
  'polygon(18% 0, 100% 28%, 72% 100%, 0 72%)',         // mảnh vỡ nghiêng
  'polygon(0 20%, 60% 0, 100% 55%, 35% 100%)',         // mảnh vỡ lệch
  'polygon(50% 0, 62% 38%, 100% 50%, 62% 62%, 50% 100%, 38% 62%, 0 50%, 38% 38%)', // lấp lánh 4 cánh
];
// Số ngẫu nhiên cố định theo chỉ số, để mảnh không nhảy vị trí mỗi lần render
const rnd = (i: number, k: number) => { const x = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return x - Math.floor(x); };
const COUNT: Record<number, number> = { 6: 6, 7: 7, 8: 9, 9: 11 };

export function Shards({ tier, size, count, reach = 14 }: { tier: number; size: number; count?: number; reach?: number }) {
  useShardStyles();
  const t = Math.max(6, Math.min(9, tier || 7));
  const pad = Math.max(2, Math.round(size / 13));
  const total = size + pad * 2;
  const n = count ?? Math.max(4, Math.round((COUNT[t] || 7) * (size < 60 ? 0.7 : 1)));
  const items = useMemo(() => Array.from({ length: n }, (_, i) => {
    const base = Math.max(4, Math.min(10, size * 0.1));
    const scale = 0.7 + rnd(i, 1) * 0.9;
    const w = Math.round(base * scale * (0.8 + rnd(i, 2) * 0.6) * 10) / 10;
    const h = Math.round(base * scale * (0.9 + rnd(i, 3) * 0.9) * 10) / 10;
    return {
      a: Math.round((i / n) * 360 + rnd(i, 4) * (360 / n)),
      r: Math.round((total / 2 + 3 + rnd(i, 5) * reach) * 10) / 10,
      dr: Math.round((rnd(i, 6) - 0.5) * 12 * 10) / 10,
      t: Math.round(14 + rnd(i, 7) * 18),
      dt: Math.round((2.2 + rnd(i, 8) * 2.6) * 10) / 10,
      ft: Math.round((2.6 + rnd(i, 9) * 3.4) * 10) / 10,
      dl: -Math.round(rnd(i, 10) * 20 * 10) / 10,
      rz: Math.round(rnd(i, 11) * 180),
      w, h, clip: CLIPS[Math.floor(rnd(i, 12) * CLIPS.length)], ccw: i % 3 === 1, front: i % 2 === 0,
    };
  }), [n, size, total, reach]);

  return (
    <span className={`shards t${t}`} aria-hidden>
      {items.map((s, i) => (
        <span key={i} className={`sh-pivot ${s.ccw ? 'ccw' : ''} ${s.front ? 'sh-front' : 'sh-back'}`}
          style={{ '--a': `${s.a}deg`, '--t': `${s.t}s`, '--dl': `${s.dl}s` } as CSSProperties}>
          <span className="sh-arm" style={{ '--r': `${s.r}px`, '--dr': `${s.dr}px`, '--dt': `${s.dt}s` } as CSSProperties}>
            <span className="sh-piece" style={{ '--w': `${s.w}px`, '--h': `${s.h}px`, '--clip': s.clip, '--rz': `${s.rz}deg`, '--ft': `${s.ft}s` } as CSSProperties} />
          </span>
        </span>
      ))}
    </span>
  );
}

/** Avatar kèm khung và mảnh vụn bay quanh. Không có tier thì hiện avatar thường. */
export function AvatarFX({ p, size = 36, tier, animate, count, reach }: { p?: Player | null; size?: number; tier?: number; animate?: boolean; count?: number; reach?: number }) {
  if (!tier) return <Avatar p={p} size={size} />;
  const pad = Math.max(2, Math.round(size / 13));
  const total = size + pad * 2;
  return (
    <span className="afx" style={{ width: total, height: total }}>
      <Shards tier={tier} size={size} count={count} reach={reach} />
      <Avatar p={p} size={size} tier={tier} animate={animate} />
    </span>
  );
}
