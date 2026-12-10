import type { Row } from '../lib';
import type { Info } from '../rules';
import { Avatar, Crest, FormBadge, Ovr } from './ui';

/** Nền thẻ chỉ dùng CSS nhẹ: gradient tím đêm, sọc chéo, đường sân SVG, đèn rọi sau avatar và logo CLB nghiêng. Không có phần tử bay ra ngoài thẻ. */
export function CardBg({ logoVer }: { logoVer: number }) {
  return (
    <span className="fut-bg" aria-hidden>
      <span className="fut-logo"><Crest own logoVer={logoVer} size={240} /></span>
      <svg className="fut-lines" viewBox="0 0 100 70" preserveAspectRatio="none">
        <polyline points="-4,70 26,34 56,70" /><polyline points="14,70 44,34 74,70" /><polyline points="32,70 62,34 92,70" />
        <circle cx="50" cy="70" r="22" /><line x1="0" y1="52" x2="100" y2="52" />
      </svg>
    </span>
  );
}

/** Thẻ cầu thủ kiểu FUT: Overall lớn + huy hiệu phong độ + avatar có khung theo hạng; tên và vị trí; thanh PL / G / A */
export function FutCard({ row, info, logoVer, onOpen }: { row: Row; info: Info; logoVer: number; onOpen: () => void }) {
  const { p } = row;
  return (
    <button type="button" onClick={onOpen} aria-label={`Xem hồ sơ ${p.name}`} className={`fut t${info.tier}`}>
      <CardBg logoVer={logoVer} />
      <div className="fut-top">
        <div className="min-w-0">
          <Ovr tier={info.tier} className="text-[3.3rem] sm:text-6xl" />
          <div className="fut-form"><FormBadge grade={info.form} /><span className="hidden sm:inline text-[.68rem] text-mist">Phong độ</span></div>
        </div>
        <div className="fut-photo"><Avatar p={p} size={66} tier={info.tier} animate={info.tier >= 8} /></div>
      </div>
      <div className="min-w-0">
        <div className="fut-name">{p.name}</div>
        <div className="fut-pills">
          {(p.positions || []).slice(0, 3).map(x => <span key={x} className="fut-pill">{x}</span>)}
          {!p.positions?.length && <span className="text-xs text-mist">Chưa chọn vị trí</span>}
        </div>
      </div>
      <dl className="fut-stats">
        {([['PL', row.played], ['G', row.goals], ['A', row.assists]] as const).map(([l, v]) => (
          <div key={l}><dd className="score text-2xl">{v}</dd><dt className="lbl">{l}</dt></div>
        ))}
      </dl>
    </button>
  );
}
