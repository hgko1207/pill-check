import type { InteractionResult, InteractionDetail, UnifiedSearchResult } from './types'
import type { RegisteredMedication } from './db'
// 확장자를 붙여 둔다: scripts/gate-search/check-judge.mjs가 Node로 이 파일을 바로 읽는다
import { knownIngredients, sharedIngredients } from './ingredient-alias.ts'
import {
  EFFICACY_SOURCE,
  findDurConflicts,
  findEfficacyDuplicates,
  isSameProduct,
  medCoverage,
  medKey,
  type DurRow,
  type DurSide,
  type EfcyRow,
  type MedCoverage,
} from './dur-match.ts'

/**
 * 받은 DUR 자료로 판정하는 부분 (plan.md 87). 자료 받기·캐시는 `dur.ts`에 있고, 여기는 fetch·DB 없이
 * 순수 함수만 둔다 — Node 검사(`check-judge.mjs`)가 판정 갈래를 하나씩 확인한다.
 */

/** `fetchDurAll`이 돌려주는 받은 자료 */
export interface DurReceived {
  /** 병용금기를 받은 품목 */
  receivedTaboo: Set<string>
  /** 병용금기와 효능군을 둘 다 받은 품목 (의약품끼리 비교에 필요) */
  receivedBoth: Set<string>
  rows: DurRow[]
  efcyRows: EfcyRow[]
}

/** 이 둘을 비교할 때 쓰는 "받은 품목" 집합: 의약품끼리는 효능군 자료까지 받아야 대조한 것이다 */
function receivedFor(a: DurSide, b: DurSide, got: { receivedTaboo: Set<string>; receivedBoth: Set<string> }): Set<string> {
  return a.kind === 'drug' && b.kind === 'drug' ? got.receivedBoth : got.receivedTaboo
}

function toSide(m: RegisteredMedication): DurSide {
  return { kind: m.kind, id: m.itemSeq, name: m.itemName, ingredient: m.mainIngredient }
}

function productSideOf(product: UnifiedSearchResult): DurSide {
  return { kind: product.kind, id: product.id, name: product.name, ingredient: product.ingredient }
}

/** 자료를 받기 전에 결론이 나는 경우(등록약 없음, 비교할 다른 내 약 없음). 아니면 null */
export function judgeBeforeFetch(product: UnifiedSearchResult, registered: RegisteredMedication[]): InteractionResult | null {
  if (registered.length === 0) {
    return {
      level: 'unknown',
      title: '등록된 약이 없어요',
      message: '먼저 드시는 약을 등록해 주세요. 검색 결과에서 "내 약에 등록"을 누르면 돼요.',
    }
  }

  const productSide = productSideOf(product)
  const alreadyRegistered = registered.some((m) => isSameProduct(toSide(m), productSide))
  const others = registered.filter((m) => !isSameProduct(toSide(m), productSide))
  if (others.length === 0) {
    return {
      level: 'unknown',
      alreadyRegistered,
      title: '비교할 다른 내 약이 없어요',
      message: '이 제품은 이미 내 약에 있어요. 드시는 다른 약을 등록하면 함께 드셔도 되는지 확인할 수\u00A0있어요.',
    }
  }
  return null
}

/** 조회할 품목코드: 등록된 의약품 + 확인 제품(의약품이면) */
export function querySeqsFor(product: UnifiedSearchResult, registered: RegisteredMedication[]): string[] {
  const itemSeqsToQuery = new Set<string>()
  for (const med of registered) {
    if (med.kind === 'drug' && med.itemSeq) itemSeqsToQuery.add(med.itemSeq)
  }
  if (product.kind === 'drug' && product.id) itemSeqsToQuery.add(product.id)
  return [...itemSeqsToQuery]
}

/**
 * 받은 자료로 확인 제품과 내 약을 판정한다. `judgeBeforeFetch`가 null일 때만 부른다.
 * 받은 자료에서 충돌이 나오면 못 받은 약이 있어도 빨강·노랑, 아니면 대조한 정도에 따라 회색 문구가 달라진다.
 */
export function judgeWithMeds(product: UnifiedSearchResult, registered: RegisteredMedication[], got: DurReceived): InteractionResult {
  const productSide = productSideOf(product)
  const alreadyRegistered = registered.some((m) => isSameProduct(toSide(m), productSide))
  const others = registered.filter((m) => !isSameProduct(toSide(m), productSide))

  // 내 약별 대조 상태. 자료를 못 받은 약에 "충돌 못 찾음"을 붙이지 않으려고 따로 센다
  // (0행으로 받은 것도 받은 것이다. 의약품끼리는 효능군 자료까지 받아야 대조한 것이다)
  const coverage: Record<string, MedCoverage> = {}
  for (const med of registered) {
    const side = toSide(med)
    coverage[medKey(side)] = medCoverage(productSide, side, receivedFor(productSide, side, got))
  }
  const states = Object.values(coverage)
  const comparedCount = states.filter((s) => s === 'compared').length
  const uncheckedCount = states.filter((s) => s === 'unchecked').length

  // 영양제끼리 같은 성분 겹침 (식약처 신고 재료 이름 대조). 제품에 별칭표 성분이 없으면 찾지 않는다
  const overlap: Record<string, string[]> = {}
  if (product.kind === 'healthfood' && knownIngredients(product.ingredient).length > 0) {
    for (const med of others) {
      if (med.kind === 'healthfood' && med.mainIngredient?.trim()) {
        overlap[medKey(toSide(med))] = sharedIngredients(product.ingredient, med.mainIngredient)
      }
    }
  }
  const hasOverlap = Object.values(overlap).some((labels) => labels.length > 0)
  const overlapChecked = Object.keys(overlap).length > 0

  // 3) 매칭 (자기 자신은 dur-match.ts에서 뺀다). 병용금기(빨강) 다음에 효능군중복(노랑)
  const sides = registered.map(toSide)
  const conflicts: InteractionDetail[] = [
    ...findDurConflicts(productSide, sides, got.rows),
    ...findEfficacyDuplicates(productSide, sides, got.efcyRows),
  ]

  // 받은 자료에서 충돌이 나오면, 못 받은 약이 있어도 빨강은 그대로다
  if (conflicts.length > 0) {
    const hasDanger = conflicts.some((c) => c.severity === 'danger')
    return {
      level: hasDanger ? 'danger' : 'warn',
      checked: true,
      alreadyRegistered,
      coverage,
      overlap,
      title: hasDanger ? '함께 드시면 안 돼요' : '함께 드실 때 주의가 필요해요',
      message: hasDanger
        ? '드시기 전에 약사에게 이\u00A0화면을 보여 주세요.'
        : conflicts.every((c) => c.source === EFFICACY_SOURCE)
          ? '같은 종류의 약을 겹쳐 드시게 될 수 있어요. 함께\u00A0드셔도 되는지 약사에게 물어보세요.'
          : '함께\u00A0드셔도 되는지 약사에게 물어보세요.',
      details: conflicts,
    }
  }

  // 같은 성분이 겹친다: 식약처 충돌은 아니지만 많이 먹게 될 수 있어 노랑으로 알린다
  if (hasOverlap) {
    return {
      level: 'warn',
      checked: true,
      alreadyRegistered,
      coverage,
      overlap,
      title: '같은 성분이 겹쳐요',
      message: '같은 성분을 여러 제품으로 드시면 너무 많이 드시게 될 수 있어요. 함께\u00A0드셔도 되는지 약사에게 물어보세요.',
    }
  }

  // 충돌은 못 찾았다. 실제로 얼마나 대조했는지에 따라 말이 달라진다
  if (uncheckedCount > 0 && comparedCount === 0) {
    // 대조한 약이 하나도 없다 (네트워크, 키 문제)
    return {
      level: 'unknown',
      alreadyRegistered,
      coverage,
      title: '지금은 확인할 수 없어요',
      message:
        '식약처 자료를 받아 오지 못했어요. 인터넷 연결을 확인한 뒤 "다시 확인"을 눌러 보시고, 급하면 약사에게 직접 물어보세요.',
    }
  }
  if (uncheckedCount > 0) {
    // 일부만 대조했다. 못 받은 약을 "충돌 못 찾음"이라고 하지 않는다
    return {
      level: 'unknown',
      checked: true,
      alreadyRegistered,
      coverage,
      overlap,
      title: '일부 내 약은 확인하지\u00A0못했어요',
      message: '식약처 자료를 다 받지 못했어요. 아래에서 확인\u00A0못\u00A0한 약을 보시고 "다시 확인"을 눌러\u00A0주세요.',
    }
  }
  if (comparedCount === 0 && overlapChecked) {
    // 영양제끼리: 병용금기 자료는 없지만 재료 이름으로 같은 성분은 찾아봤다. 괜찮다고 하지 않는다
    return {
      level: 'unknown',
      checked: true,
      alreadyRegistered,
      coverage,
      overlap,
      title: '같은 성분은 못\u00A0찾았어요',
      message: '신고한 재료 이름에서 같은 성분이 겹치는지만 찾아봤어요. 함께 드셔도\u00A0된다는 뜻은\u00A0아니에요.',
    }
  }
  if (comparedCount === 0) {
    // 영양제끼리: 조회할 병용금기 자료가 없다. "비교했어요"라고 하지 않는다
    return {
      level: 'unknown',
      alreadyRegistered,
      coverage,
      title: '식약처 자료로는 비교할 수\u00A0없어요',
      message:
        '식약처 병용금기 자료는 의약품 기준이에요. 영양제끼리는 이 자료로 비교할 수 없으니, 함께\u00A0드셔도 되는지 약사에게 물어보세요.',
    }
  }

  return {
    level: 'unknown',
    checked: true,
    alreadyRegistered,
    coverage,
    overlap,
    // 판정처럼 읽히지 않게 "없어요"가 아니라 "자료에서 못 찾았어요". 약사 안내는 ResultSheet가 상자 안에 붙인다
    title: '식약처 자료에서는 문제를 못\u00A0찾았어요',
    message: '자료에 없는 조합도 있어요. 함께 드셔도\u00A0된다는 뜻은\u00A0아니에요.',
  }
}

/** 한 사람의 약 목록 안에서 찾은 짝: 병용금기(빨강, plan.md 56) 또는 효능군중복(노랑, plan.md 64) */
export interface PairConflict {
  /** medKey (kind:itemSeq) */
  aKey: string
  bKey: string
  aName: string
  bName: string
  severity: 'danger' | 'warn'
  /** 효능군중복이면 효능군 이름 (예: 해열진통소염제) */
  group?: string
}

/** 이 약이 걸린 짝만 (내 약 줄 배지·상세 주의 카드·등록 뒤 경고). 대조 전(undefined)이면 빈 목록 */
export function conflictsOf(conflicts: PairConflict[] | undefined, med: { kind: string; id: string }): PairConflict[] {
  const key = medKey(med)
  return conflicts?.filter((c) => c.aKey === key || c.bKey === key) ?? []
}

export interface AmongResult {
  conflicts: PairConflict[]
  /** 자료를 받지 못해 다른 약과 대조하지 못한 약 수 */
  unchecked: number
}

/** 같은 내 약 목록 안에서 짝마다 한 번씩 대조한다. 같은 제품은 건너뛴다 */
export function pairsAmong(sides: DurSide[], got: DurReceived): AmongResult {
  const conflicts: PairConflict[] = []
  const uncheckedKeys = new Set<string>()
  for (let i = 0; i < sides.length; i++) {
    for (let j = i + 1; j < sides.length; j++) {
      const a = sides[i]
      const b = sides[j]
      if (isSameProduct(a, b)) continue
      const received = receivedFor(a, b, got)
      if (medCoverage(a, b, received) === 'unchecked') {
        for (const s of [a, b]) if (s.kind === 'drug' && !received.has(s.id)) uncheckedKeys.add(medKey(s))
      }
      const pair = { aKey: medKey(a), bKey: medKey(b), aName: a.name, bName: b.name }
      const found = findDurConflicts(a, [b], got.rows)
      if (found.length > 0) {
        conflicts.push({ ...pair, severity: found.some((c) => c.severity === 'danger') ? 'danger' : 'warn' })
      }
      const dup = findEfficacyDuplicates(a, [b], got.efcyRows)
      if (dup.length > 0) {
        conflicts.push({ ...pair, severity: 'warn', group: [...new Set(dup.map((d) => d.conflictWith))].join(', ') })
      }
    }
  }
  return { conflicts, unchecked: uncheckedKeys.size }
}
