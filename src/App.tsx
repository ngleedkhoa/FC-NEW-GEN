import { CalendarDays, TrendingUp, UserRound, Users } from 'lucide-react';
import { useData, useHash } from './lib';
import { Avatar, Crest } from './components/ui';
import { Matches } from './components/Matches';
import { Players } from './components/Players';
import { Form } from './components/Form';
import { Profile } from './components/Profile';
import { Admin } from './components/Admin';

const NAV = [
  { id: 'matches', label: 'Trận Đấu', short: 'Trận Đấu', icon: CalendarDays },
  { id: 'players', label: 'Cầu Thủ', short: 'Cầu Thủ', icon: Users },
  { id: 'form', label: 'Phong Độ Đội', short: 'Phong Độ', icon: TrendingUp },
  { id: 'profile', label: 'Cá Nhân', short: 'Cá Nhân', icon: UserRound },
];

export default function App() {
  const page = useHash();
  const { data, error, reload } = useData();

  return (
    <div className="relative min-h-[100dvh]">
      <a className="skip" href="#main">Bỏ qua điều hướng</a>
      <div className="bg-fx" aria-hidden><i className="orb o1" /><i className="orb o2" /></div>

      <header className="sticky top-0 z-40 header-glass">
        <div className="wrap h-16 flex items-center justify-between gap-4">
          <a href="#/matches" aria-label="FC New Gen, trang chủ" className="flex items-center gap-2.5 min-h-11">
            <Crest own logoVer={data?.logoVer || 0} size={38} />
            <span className="h-display text-2xl text-white">FC <span className="text-grad">New Gen</span></span>
          </a>
          <nav className="hidden sm:flex items-center gap-1">
            {NAV.map(n => (
              <a key={n.id} href={`#/${n.id}`} aria-current={page === n.id ? 'page' : undefined} className={`relative px-3.5 py-3 text-sm font-semibold rounded-lg transition-colors ${page === n.id ? 'text-white' : 'text-mist hover:text-white'}`}>
                {n.id === 'profile' && data?.me ? <span className="flex items-center gap-2"><Avatar p={data.me} size={22} />{data.me.name.split(' ').slice(-1)[0]}</span> : n.label}
                <span className={`absolute left-3 right-3 -bottom-px h-0.5 rounded bg-gradient-to-r from-violet-500 to-blue-500 transition-transform duration-300 origin-left ${page === n.id ? 'scale-x-100' : 'scale-x-0'}`} />
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main id="main" className="wrap relative z-10 pt-5 pb-8">
        <div key={page} className="page-in">
          {!data ? (
            <div className="py-24 text-center text-mist">{error ? <span className="text-rose-300">{error}</span> : 'Đang tải dữ liệu…'}</div>
          ) : page === 'players' ? <Players data={data} />
            : page === 'form' ? <Form data={data} />
            : page === 'profile' ? <Profile data={data} reload={reload} />
            : page === 'admin' ? <Admin data={data} reload={reload} />
            : <Matches data={data} reload={reload} isAdmin={data.isAdmin} />}
        </div>
      </main>

      <footer className="wrap relative z-10 text-center text-xs text-mist/60 pb-[calc(7.5rem+env(safe-area-inset-bottom))] sm:pb-10">
        © FC NEW GEN · <a href="#/admin" className="inline-flex items-center min-h-11 px-2 hover:text-violet-300 underline-offset-2 hover:underline">Admin</a>
      </footer>

      <nav className="dock sm:hidden" aria-label="Điều hướng">
        {NAV.map(n => (
          <a key={n.id} href={`#/${n.id}`} aria-current={page === n.id ? 'page' : undefined} className={`dock-item ${page === n.id ? 'on' : ''}`}>
            <n.icon size={20} />{n.short}
          </a>
        ))}
      </nav>
    </div>
  );
}
