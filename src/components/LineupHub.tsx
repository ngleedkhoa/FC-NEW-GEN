import { useState } from 'react';
import type { Data } from '../lib';
import { Lineup } from './Lineup';
import { DreamTeam } from './DreamTeam';
import { Seg } from './ui';

/** Mục Đội Hình: tab Team of the Week (tự động theo phong độ) và tab Dream Team (tự dựng, xuất ảnh) */
export function LineupHub({ data }: { data: Data }) {
  const [tab, setTab] = useState<'totw' | 'dream'>('totw');
  return (
    <div>
      <div className="mb-4"><Seg full value={tab} onChange={setTab} options={[{ id: 'totw', label: 'Team of the Week' }, { id: 'dream', label: 'Dream Team' }]} /></div>
      {tab === 'totw' ? <Lineup data={data} /> : <DreamTeam data={data} />}
    </div>
  );
}
