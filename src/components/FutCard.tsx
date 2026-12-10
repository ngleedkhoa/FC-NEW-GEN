import type { Item, Row } from '../lib';
import type { Info } from '../rules';
import { Avatar, FormBadge, Ovr } from './ui';
import { SkinLayer } from './Skins';

/** Thẻ cầu thủ kiểu FUT: Overall lớn, phong độ hiện tại, avatar có khung theo hạng, 3 vị trí ưu tiên, PL / G / A */
export function FutCard({ row, info, onOpen, skin, preview }: { row: Row; info: Info; onOpen?: () => void; skin?: (Item & { previewSrc?: string }) | null; preview?: boolean }) {
  const { p } = row;
  const Tag: any = preview ? 'div' : 'button';
  return (
    <Tag {...(preview ? {} : { type: 'button', onClick: onOpen, 'aria-label': `Xem hồ sơ ${p.name}` })} className={`fut t${info.tier} ${preview ? 'cursor-default' : ''}`}>
      <SkinLayer item={skin} />
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <Ovr tier={info.tier} className="text-5xl" />
          <div className="mt-2 flex items-center gap-1.5"><FormBadge grade={info.form} /><span className="hidden sm:inline text-[.68rem] text-mist">Phong độ</span></div>
        </div>
        <Avatar p={p} size={70} tier={info.tier} animate={info.tier >= 8} />
      </div>
      <div className="min-w-0">
        <div className="fut-name font-bold text-base">{p.name}</div>
        <div className="flex flex-wrap content-start gap-1 mt-1.5 min-h-[3.1rem]">
          {(p.positions || []).slice(0, 3).map(x => <span key={x} className="tag bg-violet-500/20 text-violet-100 border-violet-400/45 !text-[.68rem]"><span>{x}</span></span>)}
          {!p.positions?.length && <span className="text-xs text-mist">Chưa chọn vị trí</span>}
        </div>
      </div>
      <div className="grid grid-cols-3 gap-1.5">
        {([['PL', row.played], ['G', row.goals], ['A', row.assists]] as const).map(([l, v]) => (
          <div key={l} className="fut-stat"><div className="score text-2xl">{v}</div><div className="text-[.68rem] font-semibold text-mist">{l}</div></div>
        ))}
      </div>
    </Tag>
  );
}
