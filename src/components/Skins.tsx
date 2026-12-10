import type { Item } from '../lib';

/** Hình cầu thủ dạng bóng đen mờ (hình minh họa chung, không phải ảnh thật) kèm số áo. Admin có thể tải ảnh riêng cho từng vật phẩm. */
function Silhouette({ num }: { num?: number | null }) {
  return (
    <svg viewBox="0 0 170 230" fill="none" stroke="#fff" strokeWidth="1" aria-hidden>
      {num != null && <text x="84" y="196" textAnchor="middle" fontSize="120" fontWeight="800" fill="#fff" stroke="none" opacity=".22" fontFamily="Barlow Condensed, sans-serif">{num}</text>}
      <g strokeLinecap="round" strokeLinejoin="round" stroke="#fff">
        <circle cx="82" cy="30" r="15" fill="#fff" stroke="none" />
        <path d="M82 48 L80 110" strokeWidth="21" />
        <path d="M82 58 L52 86 L42 112" strokeWidth="11" />
        <path d="M82 58 L114 78 L132 64" strokeWidth="11" />
        <path d="M80 108 L74 156 L70 214" strokeWidth="14" />
        <path d="M80 108 L112 132 L142 120" strokeWidth="14" />
        <circle cx="156" cy="114" r="11" strokeWidth="4" />
      </g>
    </svg>
  );
}

/** Lớp nền của skin thẻ: màu CLB + họa tiết + hình mờ. Đặt làm phần tử con đầu tiên của thẻ (thẻ cần position: relative). */
export function SkinLayer({ item }: { item?: (Item & { previewSrc?: string }) | null }) {
  if (!item) return null;
  const src = item.previewSrc || (item.imgVer ? `/api/img/item/${item.id}?v=${item.imgVer}` : '');
  return (
    <span className="skin" data-pattern={item.pattern} style={{ ['--c1' as any]: item.c1, ['--c2' as any]: item.c2 }} aria-hidden>
      {src ? <img className="skin-img" src={src} alt="" loading="lazy" /> : <span className="skin-art"><Silhouette num={item.num} /></span>}
    </span>
  );
}
