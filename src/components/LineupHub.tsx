import { useState } from 'react';
import type { Data } from '../lib';
import { Lineup } from './Lineup';
import { DreamTeam } from './DreamTeam';
import { Teams } from './Teams';
import { Seg } from './ui';

/** Mục Đội Hình: Team of the Week (tự động theo phong độ), Dream Team (tự dựng, xuất ảnh) và Chia Team */
export function LineupHub({ data }: { data: Data }) {
  const [tab, setTab] = useState<'totw' | 'dream' | 'teams'>('totw');
  return (
    <div>
      <div className="mb-4"><Seg full value={tab} onChange={setTab} options={[{ id: 'totw', label: 'Team of the Week' }, { id: 'dream', label: 'Dream Team' }, { id: 'teams', label: 'Chia Team' }]} /></div>
      {tab === 'totw' ? <Lineup data={data} /> : tab === 'dream' ? <DreamTeam data={data} /> : <Teams data={data} />}
    </div>
  );
}
