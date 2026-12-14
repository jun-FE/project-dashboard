// 핀터레스트 핀 링크 → 썸네일 주소. 브라우저에서 바로 부르면 CORS 에 막혀서 여기서 대신 가져온다.
// GET /api/pin?url=<핀 링크>  →  { url, thumb, title }
// 핀터레스트 주소(pinterest.* , pin.it)만 받는다.

const PIN_HOST = /(^|\.)pinterest\.(com|co\.kr|co\.uk|jp|fr|de|ca|com\.au|ch|at|es|it|pt|nz|ie|se|dk|cl|com\.mx|ph|ru)$/
const isPinHost = (h: string) => PIN_HOST.test(h) || h === 'pin.it'

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': status === 200 ? 'public, s-maxage=86400' : 'no-store',
    },
  })
}

// 짧은 링크(pin.it)는 리다이렉트를 따라가되, 매 단계 핀터레스트 주소인지 확인한다.
async function resolve(start: URL): Promise<URL> {
  let cur = start
  for (let i = 0; i < 5; i++) {
    if (!isPinHost(cur.hostname)) throw new Error('not pinterest')
    if (cur.hostname !== 'pin.it' && /\/pin\//.test(cur.pathname)) return cur
    const res = await fetch(cur, { redirect: 'manual', headers: { 'user-agent': 'Mozilla/5.0' } })
    const loc = res.headers.get('location')
    if (!loc) return cur
    cur = new URL(loc, cur)
  }
  return cur
}

function ogImage(html: string): string | null {
  const m =
    html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)["']/i) ??
    html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i)
  return m ? m[1].replace(/&amp;/g, '&') : null
}

export async function GET(request: Request) {
  const raw = new URL(request.url).searchParams.get('url') ?? ''
  let start: URL
  try {
    start = new URL(raw.trim())
  } catch {
    return json({ error: '링크 형식이 아니에요' }, 400)
  }
  if (start.protocol !== 'https:' && start.protocol !== 'http:') return json({ error: '링크 형식이 아니에요' }, 400)
  if (!isPinHost(start.hostname)) return json({ error: '핀터레스트 링크만 넣을 수 있어요' }, 400)

  let pin: URL
  try {
    pin = await resolve(start)
  } catch {
    return json({ error: '핀터레스트 링크만 넣을 수 있어요' }, 400)
  }
  pin.search = ''
  pin.hash = ''
  const url = pin.toString()

  // 1) oEmbed
  try {
    const r = await fetch(`https://www.pinterest.com/oembed.json?url=${encodeURIComponent(url)}`)
    if (r.ok) {
      const o = (await r.json()) as { thumbnail_url?: string; title?: string }
      if (o.thumbnail_url) return json({ url, thumb: o.thumbnail_url, title: o.title ?? null })
    }
  } catch {
    // 아래로
  }
  // 2) 핀 페이지의 og:image
  try {
    const r = await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0', 'accept-language': 'ko' } })
    if (r.ok) {
      const thumb = ogImage(await r.text())
      if (thumb) return json({ url, thumb, title: null })
    }
  } catch {
    // 아래로
  }
  return json({ url, thumb: null, title: null })
}
