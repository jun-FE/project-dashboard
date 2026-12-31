import { useEffect, useState } from 'react'
import { fetchJejuShare, jejuShareUrl, rotateJejuShare, updateJejuShare, type JejuShare } from '../../lib/jejuShare'

// /jeju 머리의 "공유" 버튼. 사업 준비를 같이 돕는 사람에게 보낼 보기 전용 링크를 켜고 끈다.
export default function JejuSharePanel() {
  const [open, setOpen] = useState(false)
  const [share, setShare] = useState<JejuShare | null | undefined>(undefined)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    fetchJejuShare().then(setShare, (e: Error) => setError(e.message))
  }, [])

  async function run(fn: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await fn()
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  const url = share ? jejuShareUrl(share.token) : ''

  return (
    <div className="relative">
      <button
        onClick={() => setOpen(!open)}
        className={`rounded-lg border px-3 py-1.5 text-sm ${
          share?.enabled ? 'border-emerald-300 bg-emerald-50 text-emerald-800' : 'border-slate-200 bg-white text-slate-600 hover:border-slate-400'
        }`}
      >
        {share?.enabled ? '🔗 공유 중' : '🔗 공유'}
      </button>

      {open && (
        <div className="absolute right-0 z-10 mt-2 w-80 rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-lg">
          {error && <p className="mb-2 text-rose-600">{error}</p>}
          {share === undefined && !error && <p className="text-slate-400">불러오는 중…</p>}
          {share === null && <p className="text-slate-500">공유 설정이 아직 없어요. supabase/21_jeju_share.sql 이 적용됐는지 확인하세요.</p>}
          {share && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">
                링크를 받은 사람은 로그인 없이 이 제주 매장 화면(계획·판매 예정 물품·인테리어)만 볼 수 있어요. 고치거나 체크할 수는 없고, 다른 페이지는 열리지 않아요.
              </p>

              <label className="flex items-center justify-between gap-3">
                <span className="font-medium text-slate-800">링크로 보기 허용</span>
                <input
                  type="checkbox"
                  checked={share.enabled}
                  disabled={busy}
                  onChange={(e) => run(async () => setShare(await updateJejuShare({ enabled: e.target.checked })))}
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>

              <label className="flex items-center justify-between gap-3">
                <span className="text-slate-700">실업급여 관련 내용 숨기기</span>
                <input
                  type="checkbox"
                  checked={share.hide_benefit}
                  disabled={busy}
                  onChange={(e) => run(async () => setShare(await updateJejuShare({ hide_benefit: e.target.checked })))}
                  className="h-4 w-4 accent-emerald-600"
                />
              </label>

              {share.enabled ? (
                <div className="space-y-2">
                  <input readOnly value={url} onFocus={(e) => e.target.select()} className="w-full rounded-md border border-slate-200 bg-slate-50 px-2 py-1.5 text-xs text-slate-700" />
                  <div className="flex gap-2">
                    <button
                      onClick={async () => {
                        try {
                          await navigator.clipboard.writeText(url)
                          setCopied(true)
                          setTimeout(() => setCopied(false), 1500)
                        } catch {
                          setError('복사하지 못했어요. 위 주소를 길게 눌러 복사해 주세요.')
                        }
                      }}
                      className="flex-1 rounded-md bg-slate-900 py-1.5 text-xs text-white hover:bg-slate-700"
                    >
                      {copied ? '복사했어요' : '링크 복사'}
                    </button>
                    <a href={url} target="_blank" rel="noreferrer" className="rounded-md border border-slate-200 px-3 py-1.5 text-xs text-slate-600 hover:border-slate-400">
                      열어 보기
                    </a>
                  </div>
                </div>
              ) : (
                <p className="text-xs text-slate-400">꺼져 있어서 지금은 링크가 열리지 않아요.</p>
              )}

              <button
                disabled={busy}
                onClick={() => {
                  if (!confirm('새 링크로 바꿀까요? 지금까지 보낸 링크는 바로 안 열려요.')) return
                  run(async () => {
                    const token = await rotateJejuShare()
                    setShare((s) => s && { ...s, token })
                  })
                }}
                className="text-xs text-slate-400 underline hover:text-slate-700"
              >
                새 링크로 바꾸기 (예전 링크 막기)
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
