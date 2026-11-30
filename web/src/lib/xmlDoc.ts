/**
 * 식약처 의약품정보 응답의 EE_DOC_DATA / UD_DOC_DATA / NB_DOC_DATA 파싱.
 *
 * 응답 형식 (예):
 * <DOC title="효능효과" type="EE">
 *   <SECTION title="">
 *     <ARTICLE title="1. 정맥혈전증">
 *       <PARAGRAPH>...</PARAGRAPH>
 *     </ARTICLE>
 *   </SECTION>
 * </DOC>
 */

export interface DocArticle {
  title: string
  paragraphs: string[]
}

export interface DocSection {
  title: string
  articles: DocArticle[]
}

export interface ParsedDoc {
  title: string
  sections: DocSection[]
  /** 파싱 실패 시 원본 텍스트로 fallback */
  rawFallback?: string
}

export function parseDoc(xml: string | null | undefined): ParsedDoc | null {
  if (!xml || xml.trim().length === 0) return null

  try {
    const parser = new DOMParser()
    const doc = parser.parseFromString(xml, 'text/xml')

    const parserError = doc.querySelector('parsererror')
    if (parserError) {
      return { title: '', sections: [], rawFallback: paragraphToReadable(xml) }
    }

    const docEl = doc.querySelector('DOC')
    if (!docEl) return { title: '', sections: [], rawFallback: paragraphToReadable(xml) }

    const docTitle = docEl.getAttribute('title') ?? ''
    const sections: DocSection[] = []

    docEl.querySelectorAll('SECTION').forEach((sectionEl) => {
      const sectionTitle = sectionEl.getAttribute('title') ?? ''
      const articles: DocArticle[] = []

      sectionEl.querySelectorAll('ARTICLE').forEach((articleEl) => {
        const articleTitle = articleEl.getAttribute('title') ?? ''
        const paragraphs: string[] = []
        articleEl.querySelectorAll('PARAGRAPH').forEach((p) => {
          const raw = p.textContent ?? ''
          // 표 문단은 HTML 그대로 둔다: 원문 전체 화면이 표(`paragraphToNodes`)로 그린다.
          // 예전에는 여기서 글자로 풀어 버려 표가 "연령 | 몸무게"로 깨졌다 (plan.md 80)
          if (isTableParagraph(raw)) {
            paragraphs.push(raw.trim())
            return
          }
          // PARAGRAPH 안에 HTML 태그가 그대로 들어있는 경우(식약처 응답 패턴) 정화 + 줄바꿈 보존
          const txt = paragraphToReadable(raw)
          if (txt) paragraphs.push(txt)
        })
        // PARAGRAPH가 없으면 ARTICLE 자체 textContent 사용
        if (paragraphs.length === 0) {
          const txt = paragraphToReadable(articleEl.textContent ?? '')
          if (txt) paragraphs.push(txt)
        }
        articles.push({ title: articleTitle, paragraphs })
      })

      sections.push({ title: sectionTitle, articles })
    })

    return { title: docTitle, sections }
  } catch {
    return { title: '', sections: [], rawFallback: paragraphToReadable(xml) }
  }
}

/**
 * 표 문단인가. 식약처 원문 표는 `<table>` 없이 `<tbody>`·`<tr>`부터 오기도 한다
 * (어린이타이레놀산 용법용량 `PARAGRAPH tagName="table"`, 2026-11-30 운영 응답 확인)
 */
export function isTableParagraph(p: string): boolean {
  return /<tr[\s>]/i.test(p)
}

/** 문서에 표 문단이 있나. 한눈에 보기는 표를 줄로 풀지 않고 "원문 전체 보기에 있어요"로 안내한다 */
export function docHasTable(doc: ParsedDoc | null): boolean {
  return !!doc?.sections.some((s) => s.articles.some((a) => a.paragraphs.some(isTableParagraph)))
}

/** 문서 글을 위에서부터 줄로 편다(항목 제목, 문단 줄). 빈 줄과 표 문단은 뺀다. 상세 "한눈에 보기"용 */
export function docLines(doc: ParsedDoc | null): string[] {
  if (!doc) return []
  if (doc.rawFallback) return splitLines(doc.rawFallback)
  const out: string[] = []
  for (const section of doc.sections) {
    for (const article of section.articles) {
      if (article.title.trim()) out.push(article.title.trim())
      for (const p of article.paragraphs) if (!isTableParagraph(p)) out.push(...splitLines(p))
    }
  }
  return out
}

/** 줄바꿈이 있는 원문(영양제 신고 글 등)을 줄로 나눈다. 줄 안의 공백만 정리하고 글자는 바꾸지 않는다 */
export function plainLines(raw: string | null | undefined): string[] {
  if (!raw) return []
  return raw.split(/\r?\n/).flatMap((line) => splitLines(paragraphToReadable(line)))
}

function splitLines(s: string): string[] {
  return s
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0)
}

/**
 * 앞에서부터 줄 단위로 담다가 글자 수가 maxChars를 넘으면 멈춘다.
 * 첫 줄은 길어도 담는다. 줄 중간에서 자르지 않는다(말줄임 없음).
 */
export function leadLines(lines: string[], maxChars = 160): { lines: string[]; more: boolean } {
  const out: string[] = []
  let total = 0
  for (const line of lines) {
    if (out.length > 0 && total + line.length > maxChars) break
    out.push(line)
    total += line.length
  }
  return { lines: out, more: out.length < lines.length }
}

/** 강조할 조각. 이어 붙이면 원문 줄과 글자가 같다 */
export interface MarkedPiece {
  text: string
  mark: boolean
}

// 숫자 + 단위 하나 (범위 포함): "1~2정", "3-4회", "4그램", "2～5 mg", "12세"
const DOSE_TOKEN =
  '\\d+(?:[.,]\\d+)?(?:\\s?[~～\\-–]\\s?\\d+(?:[.,]\\d+)?)?\\s?(?:mg|㎎|mL|ml|㎖|그램|캡슐|방울|스푼|시간|개월|정|포|알|회|번|g|분|세|일)'
// "최대 4그램", "만 12세"처럼 숫자 앞에 붙는 말
const DOSE_PREFIX = '(?:최대|최고|하루|만)\\s'
const DOSE_RE = new RegExp(`(?:${DOSE_PREFIX})?${DOSE_TOKEN}(?:\\s(?:${DOSE_PREFIX})?${DOSE_TOKEN})*`, 'g')

/**
 * 먹는 법 줄에서 횟수, 개수, 양, 나이 같은 숫자 묶음을 찾아 강조 조각으로 나눈다.
 * 글자는 바꾸지 않는다: 조각을 이어 붙이면 원래 줄과 같다 (scripts/gate-search/check-glance.mjs).
 * 예: "1회 1~2정씩 1일 3-4회" → [1회 1~2정]씩 [1일 3-4회]
 */
export function markDose(line: string): MarkedPiece[] {
  const out: MarkedPiece[] = []
  let last = 0
  for (const m of line.matchAll(DOSE_RE)) {
    const at = m.index ?? 0
    if (at > last) out.push({ text: line.slice(last, at), mark: false })
    out.push({ text: m[0], mark: true })
    last = at + m[0].length
  }
  if (last < line.length) out.push({ text: line.slice(last), mark: false })
  return out
}

/**
 * 원문 안의 짧은 소제목 줄인가. 글자는 그대로 두고 굵게만 보이려고 쓴다.
 * 예: "1. 주효능·효과", "만 12세 이상 소아 및 성인:", "<성인>"
 * "2. 다음 질환에도 사용할 수 있다."처럼 문장으로 끝나는 줄은 소제목이 아니다.
 */
export function isSubheadLine(line: string): boolean {
  const t = line.trim()
  if (t.length === 0 || t.length > 30) return false
  if (/[:：]$/.test(t)) return true
  if (/^[<\[(（].{1,20}[>\])）]$/.test(t)) return true
  // "1. 주효능·효과"처럼 마침표 번호만. "1) …", "① …"는 목록 항목이라 소제목이 아니다
  return /^\d+\.\s*\S/.test(t) && t.length <= 22 && !/[.다요]$/.test(t)
}

/**
 * 사용상의 주의사항에서 "…하지 말 것" 항목을 찾는다(예: "2. 다음과 같은 사람은 이 약을 복용하지 말 것").
 * 2026-11-13 의약품 79개 중 74개에서 찾았다. 못 찾은 5개는 그런 항목이 없거나 항목 제목이 비어 있었다.
 */
export function findDontArticle(doc: ParsedDoc | null): { title: string; items: string[] } | null {
  if (!doc || doc.rawFallback) return null
  for (const section of doc.sections) {
    for (const article of section.articles) {
      if (!/하지\s*말/.test(article.title)) continue
      return {
        title: article.title.replace(/^\s*\(?\d+\)?[.)]\s*/, '').trim(),
        items: article.paragraphs.filter((p) => !isTableParagraph(p)).flatMap(splitLines),
      }
    }
  }
  return null
}

/**
 * 표 데이터를 분리한 결과 노드.
 * - text: 일반 텍스트 (줄바꿈 보존)
 * - table: 행/열 배열 (실제 React table로 렌더 권장)
 */
export type DocNode =
  | { type: 'text'; content: string }
  | { type: 'table'; rows: string[][] }

const HTML_ENTITY_MAP: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&lt;': '<',
  '&gt;': '>',
  '&quot;': '"',
  '&#39;': "'",
}

function decodeEntities(s: string): string {
  return s.replace(/&nbsp;|&amp;|&lt;|&gt;|&quot;|&#39;/gi, (m) => HTML_ENTITY_MAP[m.toLowerCase()] ?? m)
}

function stripTags(s: string): string {
  return s.replace(/<[^>]+>/g, '')
}

/**
 * PARAGRAPH 안에 <table>이 있으면 노드 단위로 분리.
 * - 텍스트 노드: 줄바꿈 보존
 * - 테이블 노드: rows/cells 배열로 추출 (React table로 렌더)
 *
 * 표가 없으면 [{type:'text', content: paragraphToReadable(raw)}] 단일 노드.
 */
export function paragraphToNodes(input: string | null | undefined): DocNode[] {
  if (!input) return []
  const raw = wrapBareTable(input)
  if (!/<table[^>]*>/i.test(raw)) {
    const text = paragraphToReadable(raw)
    return text ? [{ type: 'text', content: text }] : []
  }

  const nodes: DocNode[] = []
  const tableRegex = /<table[^>]*>[\s\S]*?<\/table>/gi
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = tableRegex.exec(raw)) !== null) {
    // 표 앞의 텍스트
    if (match.index > lastIndex) {
      const before = paragraphToReadable(raw.slice(lastIndex, match.index))
      if (before) nodes.push({ type: 'text', content: before })
    }
    // 표 자체 파싱
    const rows = parseTableRows(match[0])
    if (rows.length > 0) nodes.push({ type: 'table', rows })
    lastIndex = match.index + match[0].length
  }
  // 마지막 표 뒤의 텍스트
  if (lastIndex < raw.length) {
    const after = paragraphToReadable(raw.slice(lastIndex))
    if (after) nodes.push({ type: 'text', content: after })
  }

  return nodes
}

/** `<table>` 없이 온 표(`<tbody>…</tbody>` 또는 `<tr>…</tr>`)를 `<table>`로 감싼다. 앞뒤 글은 그대로 둔다 */
function wrapBareTable(raw: string): string {
  if (/<table[\s>]/i.test(raw) || !isTableParagraph(raw)) return raw
  const lower = raw.toLowerCase()
  const open = /<tbody[\s>]/i.test(raw) ? lower.search(/<tbody[\s>]/) : lower.search(/<tr[\s>]/)
  const closeTag = open >= 0 && lower.startsWith('<tbody', open) ? '</tbody>' : '</tr>'
  const closeAt = lower.lastIndexOf(closeTag)
  if (open < 0 || closeAt < open) return raw
  const end = closeAt + closeTag.length
  return `${raw.slice(0, open)}<table>${raw.slice(open, end)}</table>${raw.slice(end)}`
}

function parseTableRows(tableHtml: string): string[][] {
  const rows: string[][] = []
  const trRegex = /<tr[^>]*>([\s\S]*?)<\/tr>/gi
  let trMatch: RegExpExecArray | null
  while ((trMatch = trRegex.exec(tableHtml)) !== null) {
    const cells: string[] = []
    const cellRegex = /<t[hd][^>]*>([\s\S]*?)<\/t[hd]>/gi
    let cellMatch: RegExpExecArray | null
    while ((cellMatch = cellRegex.exec(trMatch[1])) !== null) {
      const cellHtml = cellMatch[1]
      // 셀 내부 HTML 정리: <p>, <br> 등 제거하고 텍스트만
      const cellText = decodeEntities(stripTags(cellHtml)).replace(/\s+/g, ' ').trim()
      cells.push(cellText)
    }
    if (cells.length > 0 && cells.some((c) => c.length > 0)) rows.push(cells)
  }
  return rows
}

/**
 * PARAGRAPH 안에 HTML이 내포된 경우(식약처 표 등) 가독 가능한 텍스트로 변환.
 * - <br>, </p>, </tr>, </li>, </h*>, </tbody>, </table> → 줄바꿈
 * - </td><td...> → " | " (셀 구분)
 * - 모든 HTML 태그 제거
 * - HTML entity 디코드
 * - 연속 공백 정리, 줄바꿈은 보존
 *
 * 결과는 white-space: pre-line으로 렌더링 시 줄바꿈 표시됨.
 */
export function paragraphToReadable(raw: string | null | undefined): string {
  if (!raw) return ''
  // HTML 태그 없으면 단순 정리만
  if (!/<[a-z][^>]*>/i.test(raw)) {
    return raw
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')
      .replace(/&lt;/gi, '<')
      .replace(/&gt;/gi, '>')
      .replace(/&quot;/gi, '"')
      .replace(/&#39;/gi, "'")
      .replace(/\s+/g, ' ')
      .trim()
  }

  let s = raw

  // 표 셀 구분자: </td><td> → " | "
  s = s.replace(/<\/td>\s*<td[^>]*>/gi, ' | ')

  // 표 시작·끝, 행 시작 → 줄바꿈
  s = s
    .replace(/<\/?(table|tbody|thead)[^>]*>/gi, '\n')
    .replace(/<tr[^>]*>/gi, '')
    .replace(/<\/tr>/gi, '\n')
    .replace(/<\/td>/gi, '')
    .replace(/<td[^>]*>/gi, '')

  // 단락·항목·헤딩 끝 → 줄바꿈
  s = s
    .replace(/<br\s*\/?>(?!\n)/gi, '\n')
    .replace(/<\/(p|li|h[1-6]|div)>/gi, '\n')
    .replace(/<(p|li|h[1-6]|div)[^>]*>/gi, '')

  // 남은 모든 HTML 태그 제거
  s = s.replace(/<[^>]+>/g, '')

  // HTML entity 디코드
  s = s
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;/gi, "'")

  // 줄별로 공백 정리, 빈 줄·과한 빈 줄 정리
  s = s
    .split('\n')
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .filter((line) => line.length > 0)
    .join('\n')

  return s
}
