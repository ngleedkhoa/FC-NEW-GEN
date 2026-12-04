import { useMemo, useState } from 'react';
import { Download, RotateCcw, Sparkles, X } from 'lucide-react';
import { shortName, type Data, type Player } from '../lib';
import { FORMATIONS, bestLineup, buildSlots, type Size, type Slot } from '../lineup';
import { infoMap, perfOf } from '../rules';
import { Avatar, PageTitle, Seg } from './ui';

type Assign = (string | null)[];
const RING: Record<number, string> = { 6: '#cd7f32', 7: '#c9d1e3', 8: '#f5c542', 9: '#67e8f9' };

const loadImg = (src: string) => new Promise<HTMLImageElement | null>(res => {
  const im = new Image(); im.crossOrigin = 'anonymous';
  im.onload = () => res(im); im.onerror = () => res(null); im.src = src;
});

/** Vẽ ảnh Dream Team (PNG 1080x1500) bằng canvas, không cần thư viện ngoài */
async function renderImage(title: string, slots: Slot[], assign: Assign, players: Player[], tiers: Map<string, number>, formation: string): Promise<Blob | null> {
  const W = 1080, H = 1500, PX = 90, PY = 190, PW = 900, PH = 1200;
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d')!;
  const bg = g.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#1a1050'); bg.addColorStop(1, '#070418');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);

  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = '800 72px system-ui, sans-serif';
  g.fillText((title || 'Dream Team').slice(0, 28), W / 2, 100, W - 120);
  g.fillStyle = '#c4b5fd'; g.font = '600 32px system-ui, sans-serif'; g.fillText(`FC New Gen · ${formation}`, W / 2, 150);

  const pitch = g.createLinearGradient(0, PY, 0, PY + PH); pitch.addColorStop(0, '#14532d'); pitch.addColorStop(1, '#166534');
  g.fillStyle = pitch; g.beginPath(); g.roundRect(PX, PY, PW, PH, 28); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.45)'; g.lineWidth = 4;
  const sx = PW / 300, sy = PH / 400;
  const R = (x: number, y: number, w: number, h: number) => g.strokeRect(PX + x * sx, PY + y * sy, w * sx, h * sy);
  R(6, 6, 288, 388); R(85, 6, 130, 54); R(120, 6, 60, 22); R(85, 340, 130, 54); R(120, 372, 60, 22);
  g.beginPath(); g.moveTo(PX + 6 * sx, PY + 200 * sy); g.lineTo(PX + 294 * sx, PY + 200 * sy); g.stroke();
  g.beginPath(); g.arc(PX + 150 * sx, PY + 200 * sy, 34 * sx, 0, Math.PI * 2); g.stroke();

  const imgs = await Promise.all(assign.map(id => { const p = players.find(x => x.id === id); return p?.avatarVer ? loadImg(`/api/img/avatar/${p.id}?v=${p.avatarVer}`) : Promise.resolve(null); }));
  const r = 62;
  slots.forEach((s, i) => {
    const x = PX + (s.x / 100) * PW, y = PY + (s.y / 100) * PH;
    const p = players.find(q => q.id === assign[i]);
    if (!p) { g.setLineDash([10, 10]); g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 3; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.stroke(); g.setLineDash([]); g.fillStyle = 'rgba(255,255,255,.5)'; g.font = '700 28px system-ui, sans-serif'; g.fillText(s.code, x, y + 10); return; }
    const tier = tiers.get(p.id) || 7;
    g.save(); g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
    g.fillStyle = RING[tier] || '#c9d1e3'; g.beginPath(); g.arc(x, y, r + 7, 0, Math.PI * 2); g.fill(); g.restore();
    g.save(); g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.clip();
    const im = imgs[i];
    if (im) { const m = Math.min(im.width, im.height); g.drawImage(im, (im.width - m) / 2, (im.height - m) / 2, m, m, x - r, y - r, r * 2, r * 2); }
    else { const f = g.createLinearGradient(x - r, y - r, x + r, y + r); f.addColorStop(0, '#7c3aed'); f.addColorStop(1, '#2563eb'); g.fillStyle = f; g.fillRect(x - r, y - r, r * 2, r * 2); g.fillStyle = '#fff'; g.font = '800 48px system-ui, sans-serif'; g.fillText(p.name.split(' ').slice(-2).map(w => w[0]).join('').toUpperCase(), x, y + 17); }
    g.restore();
    // nhãn vị trí và Overall
    const tag = (txt: string, tx: number, ty: number, fill: string, color = '#fff') => { g.font = '800 24px system-ui, sans-serif'; const w = g.measureText(txt).width + 20; g.fillStyle = fill; g.beginPath(); g.roundRect(tx - w / 2, ty - 17, w, 34, 10); g.fill(); g.fillStyle = color; g.fillText(txt, tx, ty + 8); };
    tag(s.code, x - r + 6, y - r + 6, '#4b35e0');
    tag(`${tier}X`, x + r - 4, y + r - 6, '#0b0826', RING[tier] || '#fff');
    g.font = '800 30px system-ui, sans-serif'; const name = shortName(p.name); const nw = Math.min(g.measureText(name).width + 28, 210);
    g.fillStyle = 'rgba(5,5,20,.85)'; g.beginPath(); g.roundRect(x - nw / 2, y + r + 18, nw, 44, 12); g.fill();
    g.fillStyle = '#fff'; g.fillText(name, x, y + r + 50, nw - 20);
  });
  g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '600 26px system-ui, sans-serif'; g.fillText('Dream Team · FC New Gen', W / 2, H - 50);
  return new Promise(res => c.toBlob(res, 'image/png'));
}

/** Dream Team: tự chọn từng cầu thủ cho từng vị trí rồi xuất ảnh */
export function DreamTeam({ data }: { data: Data }) {
  const [size, setSize] = useState<Size>(7);
  const [fid, setFid] = useState('');
  const [title, setTitle] = useState('Dream Team');
  const [assign, setAssign] = useState<Assign>([]);
  const [selSlot, setSelSlot] = useState<number | null>(0);
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');

  const formation = FORMATIONS[size].find(f => f.id === fid) || FORMATIONS[size][0];
  const slots = useMemo(() => buildSlots(formation), [formation]);
  const infos = useMemo(() => infoMap(data.players, data.matches), [data.players, data.matches]);
  const tiers = useMemo(() => new Map([...infos].map(([id, i]) => [id, i.tier])), [infos]);
  const cur: Assign = slots.map((_, i) => assign[i] ?? null);
  const pl = (id: string | null) => data.players.find(p => p.id === id);
  const filled = cur.filter(Boolean).length;

  const bench = data.players.filter(p => !cur.includes(p.id) && p.name.toLowerCase().includes(q.trim().toLowerCase()))
    .sort((a, b) => (tiers.get(b.id) || 0) - (tiers.get(a.id) || 0) || a.name.localeCompare(b.name, 'vi'));

  const changeFormation = (nextSize: Size, nextFid: string) => { setSize(nextSize); setFid(nextFid); setAssign([]); setSelSlot(0); };
  const nextEmpty = (a: Assign, from: number) => { for (let k = 1; k <= slots.length; k++) { const j = (from + k) % slots.length; if (!a[j]) return j; } return null; };

  const tapSlot = (i: number) => {
    if (selSlot !== null && selSlot !== i && cur[selSlot] && cur[i]) { const a = [...cur]; [a[selSlot], a[i]] = [a[i], a[selSlot]]; setAssign(a); setSelSlot(null); return; }
    setSelSlot(selSlot === i ? null : i);
  };
  const choose = (id: string) => {
    const i = selSlot ?? cur.findIndex(x => !x);
    if (i < 0) { setMsg('Sân đã đủ người, bấm một vị trí để thay.'); return; }
    const a = [...cur]; a[i] = id; setAssign(a); setMsg('');
    setSelSlot(nextEmpty(a, i));
  };
  const remove = (i: number) => { const a = [...cur]; a[i] = null; setAssign(a); setSelSlot(i); };
  const auto = () => {
    const perf = new Map<string, number>();
    for (const [id, inf] of infos) if (inf.entries.length) { const last = inf.entries.slice(-3); perf.set(id, last.reduce((s, e) => s + perfOf(e), 0) / last.length); }
    setAssign(bestLineup(slots, data.players, perf)); setSelSlot(null);
  };

  const exportImage = async () => {
    setBusy(true); setMsg('');
    try {
      const blob = await renderImage(title, slots, cur, data.players, tiers, `${size} người · ${formation.id}`);
      if (!blob) throw new Error('Không tạo được ảnh');
      const file = new File([blob], 'dream-team.png', { type: 'image/png' });
      const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
      if (matchMedia('(pointer: coarse)').matches && nav.canShare?.({ files: [file] })) {
        try { await nav.share({ files: [file], title: title || 'Dream Team' }); setBusy(false); return; } catch (e: any) { if (e?.name === 'AbortError') { setBusy(false); return; } }
      }
      const url = URL.createObjectURL(blob); const a = document.createElement('a');
      a.href = url; a.download = 'dream-team.png'; document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 4000);
    } catch (e: any) { setMsg(e.message || 'Xuất ảnh thất bại'); }
    setBusy(false);
  };

  return (
    <section>
      <PageTitle title="Dream Team" />
      <div className="space-y-3 mb-5">
        <input className="field" maxLength={28} aria-label="Tên đội hình" value={title} onChange={e => setTitle(e.target.value)} placeholder="Tên đội hình" />
        <div className="grid sm:grid-cols-[auto_1fr] gap-3">
          <Seg value={String(size)} onChange={v => changeFormation(Number(v) as Size, '')} options={[{ id: '5', label: 'Sân 5' }, { id: '7', label: 'Sân 7' }]} />
          <Seg full value={formation.id} onChange={v => changeFormation(size, v)} options={FORMATIONS[size].map(f => ({ id: f.id, label: f.id }))} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button className="btn btn-ghost" onClick={auto}><Sparkles size={15} />Gợi ý theo phong độ</button>
          <button className="btn btn-ghost" onClick={() => { setAssign([]); setSelSlot(0); }}><RotateCcw size={15} />Xóa hết</button>
          <button className="btn btn-primary" disabled={busy || filled === 0} onClick={exportImage}><Download size={15} />{busy ? 'Đang tạo ảnh...' : 'Xuất ảnh'}</button>
        </div>
        {msg && <p className="text-sm text-amber-200" role="status">{msg}</p>}
      </div>

      <div className="grid lg:grid-cols-[minmax(0,1.05fr)_minmax(0,.95fr)] gap-5 items-start">
        <div className="pitch-wrap select-none">
          <div className="pitch-box">
            <svg className="pitch-lines" viewBox="0 0 300 400" preserveAspectRatio="none" aria-hidden>
              <rect x="6" y="6" width="288" height="388" rx="4" /><line x1="6" y1="200" x2="294" y2="200" /><circle cx="150" cy="200" r="34" />
              <rect x="85" y="6" width="130" height="54" /><rect x="120" y="6" width="60" height="22" />
              <rect x="85" y="340" width="130" height="54" /><rect x="120" y="372" width="60" height="22" />
            </svg>
            {slots.map((s, i) => {
              const p = pl(cur[i]);
              return (
                <div key={i} className="token-pos" style={{ left: `${s.x}%`, top: `${s.y}%` }}>
                  {p ? (
                    <div role="button" tabIndex={0} aria-label={`${p.name}, vị trí ${s.code}`} onClick={() => tapSlot(i)} onKeyDown={e => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), tapSlot(i))} className={`token ${selSlot === i ? 'sel' : ''}`} style={{ cursor: 'pointer', touchAction: 'manipulation' }}>
                      <div className="token-avatar"><Avatar p={p} size={52} tier={tiers.get(p.id)} /><span className="token-code">{s.code}</span><span className="token-rate">{tiers.get(p.id)}X</span></div>
                      <span className="token-name">{shortName(p.name)}</span>
                    </div>
                  ) : (
                    <button type="button" aria-label={`Chọn cầu thủ cho vị trí ${s.code}`} onClick={() => tapSlot(i)} className={`slot-ring pointer-events-auto cursor-pointer ${selSlot === i ? 'sel' : ''}`} style={{ position: 'relative', transform: 'none', border: '2px dashed rgba(196,181,253,.5)', touchAction: 'manipulation' }}>{s.code}</button>
                  )}
                </div>
              );
            })}
          </div>
          <p className="text-xs text-mist mt-2">Bấm một vị trí rồi chọn cầu thủ ở danh sách. Bấm hai người trên sân để đổi chỗ cho nhau.</p>
        </div>

        <div className="panel p-4 sm:p-5 min-w-0">
          <div className="flex items-center justify-between gap-2 mb-3">
            <h2 className="font-extrabold text-lg">{selSlot !== null ? `Chọn cho vị trí ${slots[selSlot]?.code}` : 'Chọn cầu thủ'}</h2>
            {selSlot !== null && cur[selSlot] && <button className="btn btn-ghost !py-1" onClick={() => remove(selSlot)}><X size={14} />Bỏ người này</button>}
          </div>
          <input className="field mb-3" aria-label="Tìm cầu thủ" placeholder="Tìm cầu thủ..." value={q} onChange={e => setQ(e.target.value)} />
          {bench.length === 0 ? <p className="text-sm text-mist">Không còn cầu thủ phù hợp.</p> : (
            <ul className="flex flex-wrap gap-2 max-h-[22rem] overflow-y-auto">
              {bench.map(p => (
                <li key={p.id}>
                  <button type="button" onClick={() => choose(p.id)} className="bench-chip cursor-pointer" style={{ touchAction: 'manipulation' }}>
                    <Avatar p={p} size={26} tier={tiers.get(p.id)} /><span>{shortName(p.name)}</span><em>{tiers.get(p.id)}X</em>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}
