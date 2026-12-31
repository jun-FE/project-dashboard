import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PlanBody, Shell } from './JejuPlan'
import { Interior, Products } from './JejuShare'
import JejuBoard from '../components/jeju/JejuBoard'
import { fetchBoardLinkView, linkBoardApi, type BoardLinkView } from '../lib/jejuBoard'
import { JejuShareClosed } from '../lib/jejuShare'

// 같이 일하는 사람이 편집 링크로 들어오는 화면 (/jb/:token). 로그인 없이.
// 업무 보드만 고칠 수 있고, 계획·판매 예정 물품·인테리어는 보기만 한다.
// 데이터는 jeju_board_view / jeju_board_save / jeju_board_delete(토큰)로만 오간다.
export default function JejuTeam({ token }: { token: string }) {
  const [view, setView] = useState<BoardLinkView | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [params] = useSearchParams()
  const tab = params.get('tab')

  useEffect(() => {
    document.title = '제주 매장 업무'
    fetchBoardLinkView(token).then(setView, (e: Error) =>
      setError(e instanceof JejuShareClosed ? e.message : `불러오지 못했어요: ${e.message}`),
    )
  }, [token])

  const api = useMemo(() => (view ? linkBoardApi(token, view.holder) : undefined), [token, view])

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 px-6 py-16 text-center text-sm text-slate-500">
        <p>🔒 {error}</p>
      </div>
    )
  }
  if (view === undefined || !api) return <p className="min-h-screen bg-slate-50 px-6 py-16 text-center text-slate-400">불러오는 중…</p>

  return (
    <Shell title={view.plan?.data.title} owner={false} defaultTab="board" note={`${view.holder}님 화면 · 업무는 고칠 수 있고, 나머지는 보기만 돼요`}>
      {tab === 'products' ? (
        <Products items={view.products} />
      ) : tab === 'interior' ? (
        <Interior pins={view.interior} />
      ) : tab === 'plan' ? (
        view.plan ? <PlanBody row={view.plan} /> : <p className="text-slate-400">아직 계획 내용이 없어요.</p>
      ) : (
        <JejuBoard api={api} initial={view.tasks} />
      )}
    </Shell>
  )
}
