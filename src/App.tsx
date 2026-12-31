import { Routes, Route, useMatch } from 'react-router-dom'
import { useSession } from './lib/auth'
import LoginForm from './components/LoginForm'
import Dashboard from './pages/Dashboard'
import ProjectDetail from './pages/ProjectDetail'
import Memos from './pages/Memos'
import Friends from './pages/Friends'
import FriendShare from './pages/FriendShare'
import GamePrompts from './pages/GamePrompts'
import Checklist from './pages/Checklist'
import Trips from './pages/Trips'
import TripOwner from './pages/TripOwner'
import TripShare from './pages/TripShare'
import JejuPlan from './pages/JejuPlan'
import JejuShare from './pages/JejuShare'
import JejuTeam from './pages/JejuTeam'

function App() {
  // 사이트 전체가 로그인 뒤에 있다. 데이터도 RLS 로 본인만 읽을 수 있다. (supabase/03_owner_only.sql)
  // 예외: 제주 매장 /j/:token(보기)·/jb/:token(업무 보드 편집)도 링크 토큰으로 열린다.
  // 예외: 친구 공유 페이지(/f/:slug)는 로그인 없이 비밀번호로 열린다. (supabase/09_friends.sql 의 friend_* 함수)
  const session = useSession()
  const friendPage = useMatch('/f/:slug')
  const tripPage = useMatch('/t/:slug') // 여행 초대 페이지도 로그인 없이 초대 코드로 (supabase/14_trips.sql)
  const jejuPage = useMatch('/j/:token') // 제주 매장 공유 링크: 로그인 없이 보기만 (supabase/21_jeju_share.sql)
  const jejuTeamPage = useMatch('/jb/:token') // 제주 매장 편집 링크: 로그인 없이 업무 보드만 고침 (supabase/23_jeju_board.sql)

  if (friendPage) return <FriendShare slug={friendPage.params.slug ?? ""} />
  if (tripPage) return <TripShare slug={tripPage.params.slug ?? ''} />
  if (jejuPage) return <JejuShare token={jejuPage.params.token ?? ''} />
  if (jejuTeamPage) return <JejuTeam token={jejuTeamPage.params.token ?? ''} />

  if (!session) {
    return (
      <div className="min-h-screen bg-slate-50 px-6 py-8 text-slate-900">
        {session === undefined ? <p className="text-center text-slate-400">확인 중…</p> : <LoginForm />}
      </div>
    )
  }

  return (
    <Routes>
      <Route path="/" element={<Dashboard />} />
      <Route path="/project/:id" element={<ProjectDetail />} />
      <Route path="/memos" element={<Memos />} />
      <Route path="/friends" element={<Friends />} />
      <Route path="/game-prompts" element={<GamePrompts />} />
      <Route path="/checklist" element={<Checklist />} />
      <Route path="/trips" element={<Trips />} />
      <Route path="/trips/:slug" element={<TripOwner />} />
      <Route path="/jeju" element={<JejuPlan />} />
    </Routes>
  )
}

export default App
