import { CalendarDays, TrendingUp, UserRound, Users } from 'lucide-react';
import { adminToken, useData, useHash } from './lib';
import { Avatar, Crest } from './components/ui';
import { Matches } from './components/Matches';
import { Players } from './components/Players';
import { Form } from './components/Form';
import { Profile } from './components/Profile';
import { Admin } from './components/Admin';

const NAV = [
  { id: 'matches', label: 'Trận Đấu', icon: CalendarDays },
  { id: 'players', label: 'Cầu Thủ', icon: Users },
  { id: 'form', label: 'Phong Độ Đội', icon: TrendingUp },
  { id: 'profile', label: 'Cá Nhân', icon: UserRound },
];

export default function App() {
  const page = useHash();
  const isAdminPage = page === 'admin';
  const { data, error, reload } = useData(isAdminPage && !!adminToken());
  const isAdmin = isAdminPage && !!adminToken();

  return (
    <div className="min-h-screen pb-24 sm:pb-0">
      <header className="sticky top-0 z-40 border-b border-line bg-night/80 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center justify-between gap-4">
          <a href="#/matches" className="flex items-center gap-2.5">
            <Crest own logoVer={data?.logoVer || 0} size={38} />
            <span className="h-display text-2xl text-white">FC <span className="text-violet-400">New Gen</span></span>
          </a>
          <nav className="hidden sm:flex items-center gap-1">
            {NAV.map(n => (
              <a key={n.id} href={`#/${n.id}`} className={`relative px-3.5 py-2 text-sm font-semibold rounded-lg transition ${page === n.id ? 'text-white' : 'text-mist hover:text-white'}`}>
                {n.id === 'profile' && data?.me ? <span className="flex items-center gap-2"><Avatar p={data.me} size={22} />{data.me.name.split(' ').slice(-1)[0]}</span> : n.label}
                <span className={`absolute left-3 right-3 -bottom-px h-0.5 rounded bg-gradient-to-r from-violet-500 to-blue-500 transition-transform origin-left ${page === n.id ? 'scale-x-100' : 'scale-x-0'}`} />
              </a>
            ))}
          </nav>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {!data ? (
          <div className="py-24 text-center text-mist">{error ? <span className="text-rose-300">{error}</span> : 'Đang tải dữ liệu…'}</div>
        ) : page === 'players' ? <Players data={data} />
          : page === 'form' ? <Form data={data} />
          : page === 'profile' ? <Profile data={data} reload={reload} />
          : page === 'admin' ? <Admin data={data} reload={reload} />
          : <Matches data={data} reload={reload} isAdmin={isAdmin} />}
      </main>

      <footer className="max-w-5xl mx-auto px-4 pb-10 text-center text-xs text-mist/60">
        © FC NEW GEN · <a href="#/admin" className="hover:text-violet-300 underline-offset-2 hover:underline">Admin</a>
      </footer>

      <nav className="sm:hidden fixed bottom-0 inset-x-0 z-40 grid grid-cols-4 border-t border-line bg-night/90 backdrop-blur-md pb-[env(safe-area-inset-bottom)]">
        {NAV.map(n => (
          <a key={n.id} href={`#/${n.id}`} className={`flex flex-col items-center gap-1 py-2.5 text-[10px] font-semibold ${page === n.id ? 'text-violet-300' : 'text-mist'}`}>
            <n.icon size={20} />{n.id === 'form' ? 'Phong Độ' : n.label}
          </a>
        ))}
      </nav>
    </div>
  );
}
