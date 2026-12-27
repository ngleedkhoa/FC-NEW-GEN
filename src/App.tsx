import { useEffect, useRef } from 'react';
import { CalendarDays, Shirt, Trophy, UserRound, Users } from 'lucide-react';
import { useData, useDragScroll, useHash, useHideOnScroll, useScrollReveal, useSwipe } from './lib';
import { Avatar, Crest, GoldenBall } from './components/ui';
import { Matches } from './components/Matches';
import { Players } from './components/Players';
import { Tournaments } from './components/Tournament';
import { Profile } from './components/Profile';
import { Admin } from './components/Admin';
import { LineupHub } from './components/LineupHub';
import { Ballon } from './components/Ballon';

const NAV = [
  { id: 'matches', label: 'Trận Đấu', short: 'Trận Đấu', icon: CalendarDays },
  { id: 'players', label: 'Cầu Thủ', short: 'Cầu Thủ', icon: Users },
  { id: 'lineup', label: 'Đội Hình', short: 'Đội Hình', icon: Shirt },
  { id: 'tournament', label: 'Giải Đấu', short: 'Giải Đấu', icon: Trophy },
  { id: 'ballon', label: 'Quả Bóng Vàng', short: 'Bóng Vàng', icon: GoldenBall },
  { id: 'profile', label: 'Cá Nhân', short: 'Cá Nhân', icon: UserRound },
];

const ORDER = NAV.map(n => n.id);

export default function App() {
  const page = useHash();
  const { data, error, reload } = useData();
  const main = useRef<HTMLElement>(null);
  const idx = ORDER.indexOf(page);
  const hidden = useHideOnScroll();
  useDragScroll();
  useScrollReveal();
  const ver = data?.logoVer || 0;
  useEffect(() => { // trang admin dùng manifest riêng và địa chỉ /admin để bản cài mở đúng trang admin
    const isAdminPage = page === 'admin';
    const path = location.pathname.replace(/\/+$/, '');
    if (isAdminPage && path !== '/admin') history.replaceState(null, '', '/admin');
    else if (!isAdminPage && path === '/admin') history.replaceState(null, '', '/' + location.hash);
    document.querySelector<HTMLLinkElement>('link[rel="manifest"]')?.setAttribute('href', isAdminPage ? '/api/manifest?app=admin' : '/api/manifest');
    document.querySelector('meta[name="apple-mobile-web-app-title"]')?.setAttribute('content', isAdminPage ? 'FC Admin' : 'FC New Gen');
  }, [page]);
  useEffect(() => { // logo CLB = icon tab trình duyệt + icon khi thêm vào màn hình chính
    document.querySelectorAll<HTMLLinkElement>('link[data-icon]').forEach(l => { l.href = `/api/icon?v=${ver}`; });
  }, [ver]);

  // hướng trượt khi đổi mục (chỉ tính một lần cho mỗi lần đổi trang)
  const anim = useRef({ page, cls: 'page-in' });
  if (anim.current.page !== page) {
    const p = ORDER.indexOf(anim.current.page);
    anim.current = { page, cls: idx < 0 || p < 0 ? 'page-in' : idx > p ? 'page-r' : 'page-l' };
  }
  useSwipe(main, dir => { const n = ORDER[idx + dir]; if (n) location.hash = `#/${n}`; }, idx >= 0);

  return (
    <div className="relative min-h-[100dvh]" data-theme={page === 'ballon' ? 'gold' : undefined}>
      <a className="skip" href="#main">Bỏ qua điều hướng</a>
      <div className="bg-fx" aria-hidden><i className="orb o1" /><i className="orb o2" /></div>

      <header className={`sticky top-0 z-40 header-glass ${hidden ? 'nav-hidden' : ''}`}>
        <div className="wrap h-16 flex items-center justify-between gap-4">
          <a href="#/matches" aria-label="FC New Gen, trang chủ" className="flex items-center gap-2.5 min-h-11">
            <span className="logo-hover block"><Crest own logoVer={data?.logoVer || 0} size={38} /></span>
            <span className="font-extrabold text-xl tracking-tight text-white">FC <span className="text-violet-300">New Gen</span></span>
          </a>
          <nav className="hidden sm:flex items-center gap-1">
            {NAV.map(n => (
              <a key={n.id} href={`#/${n.id}`} aria-current={page === n.id ? 'page' : undefined} className={`relative px-3.5 py-3 text-sm font-semibold rounded-lg transition-colors ${page === n.id ? 'text-white' : 'text-mist hover:text-white'}`}>
                {n.id === 'profile' && data?.me ? <span className="flex items-center gap-2"><Avatar p={data.me} size={22} />{data.me.name.split(' ').slice(-1)[0]}</span> : <><span className="md:hidden">{n.short}</span><span className="hidden md:inline">{n.label}</span></>}
                <span className={`absolute left-3 right-3 -bottom-px h-0.5 rounded bg-gradient-to-r from-violet-500 to-blue-500 transition-transform duration-300 origin-left ${page === n.id ? 'scale-x-100' : 'scale-x-0'}`} />
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="main" ref={main} className={`wrap swipe-area relative z-10 pt-5 ${page === 'admin' ? 'pb-[calc(2rem+env(safe-area-inset-bottom))]' : 'pb-[calc(6.5rem+env(safe-area-inset-bottom))]'} sm:pb-12 min-h-[70dvh]`}>
        <div key={page} className={anim.current.cls}>
          {!data ? (
            error ? <div className="py-24 text-center text-rose-300" role="alert">{error}</div> : (
              <div className="space-y-4" aria-busy="true" aria-label="Đang tải dữ liệu"><div className="skeleton h-64" /><div className="skeleton h-12" /><div className="skeleton h-44" /><div className="skeleton h-44" /></div>
            )
          ) : page === 'players' ? <Players data={data} />
            : page === 'tournament' ? <Tournaments data={data} />
            : page === 'lineup' ? <LineupHub data={data} />
            : page === 'ballon' ? <Ballon data={data} reload={reload} />
            : page === 'profile' ? <Profile data={data} reload={reload} />
            : page === 'admin' ? <Admin data={data} reload={reload} />
            : <Matches data={data} reload={reload} isAdmin={data.isAdmin} />}
        </div>
      </main>

      <nav className={`dock sm:hidden ${hidden ? 'nav-hidden' : ''} ${page === 'admin' ? '!hidden' : ''}`} style={{ ['--n' as any]: NAV.length, ['--i' as any]: Math.max(0, idx) }} aria-label="Điều hướng">
        <span className={`dock-lens ${idx < 0 ? 'off' : ''}`} aria-hidden />
        {NAV.map(n => (
          <a key={n.id} href={`#/${n.id}`} aria-current={page === n.id ? 'page' : undefined} aria-label={n.label} className={`dock-item ${page === n.id ? 'on' : ''}`}>
            {n.id === 'profile' && data?.me ? <Avatar p={data.me} size={26} /> : <n.icon size={22} aria-hidden />}
          </a>
        ))}
      </nav>
    </div>
  );
}
