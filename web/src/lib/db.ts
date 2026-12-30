import Dexie, { type Table } from 'dexie'
import { isDuplicateMed, missingMeds } from './med-rules'

export type MedicationKind = 'drug' | 'healthfood'

export interface RegisteredMedication {
  id?: number
  /** 처방약(drug) 또는 영양제(healthfood) — V2부터 추가, V1 기존 데이터는 마이그레이션에서 'drug' 부여 */
  kind: MedicationKind
  /** 식별자 — drug: 식약처 ITEM_SEQ / healthfood: PRDLST_REPORT_NO (2026-11-11 이전 등록분은 PRMS_DT 허가일자) */
  itemSeq: string
  itemName: string
  manufacturer?: string
  /** drug: MAIN_ITEM_INGR/MAIN_INGR · healthfood: RAWMTRL_NM (원료성분) */
  mainIngredient?: string
  /**
   * healthfood: 개별인정·기타 신고 원료 (plan.md 101). 빈 글은 "없음", 칸 자체가 없으면 이 칸이 생기기 전 등록분이라 모름.
   * 색인이 아니라 DB 버전은 올리지 않는다. 대조·가족 올리기는 읽지 않는다
   */
  extraIngredient?: string
  registeredAt: number
}

/**
 * DUR API 영구 캐시 (24시간). 키는 lib/dur.ts `cacheKey`가 만든다:
 * - 병용금기 `itemSeq-v2:<품목코드>` (모든 쪽을 받아 매칭 칸만 남김)
 * - 효능군중복 `efcy-v1:<품목코드>`, 노인주의 `odsn-v1:<품목코드>`
 * 예전 행은 남아 있을 수 있지만 읽지 않는다: V3 `sample`(1000건 샘플), V4 시절 `itemSeq:<품목코드>`(1쪽만 받아 잘림)
 */
export interface DurCacheRow {
  id: string // 위 키 형식
  data: unknown // 매칭에 쓰는 칸만 남긴 행 배열 (lib/dur.ts pick·pickEfcy·pickOdsn)
  fetchedAt: number
}

class PillCheckDB extends Dexie {
  medications!: Table<RegisteredMedication, number>
  durCache!: Table<DurCacheRow, string>

  constructor() {
    super('pillcheck')

    // V1: kind 필드 없음
    this.version(1).stores({
      medications: '++id, itemSeq, itemName, registeredAt',
    })

    // V2: kind 필드 추가 — 기존 데이터는 모두 'drug'로 마이그레이션
    this.version(2)
      .stores({
        medications: '++id, itemSeq, itemName, registeredAt, kind',
      })
      .upgrade((tx) => {
        return tx
          .table<RegisteredMedication>('medications')
          .toCollection()
          .modify((med) => {
            if (!med.kind) med.kind = 'drug'
          })
      })

    // V3: DUR sample 영구 캐시 테이블 추가
    this.version(3).stores({
      medications: '++id, itemSeq, itemName, registeredAt, kind',
      durCache: 'id',
    })

    // V4: DUR 캐시 키 체계 변경 (sample → itemSeq:X)
    //     기존 'sample' row는 더 이상 안 쓰므로 제거
    this.version(4)
      .stores({
        medications: '++id, itemSeq, itemName, registeredAt, kind',
        durCache: 'id, fetchedAt',
      })
      .upgrade((tx) => tx.table('durCache').clear())
  }
}

export const db = new PillCheckDB()

export const MAX_MEDICATIONS = 20

export async function listMedications(): Promise<RegisteredMedication[]> {
  // 저장소를 한 번 못 열면 Dexie는 그 뒤로 계속 같은 오류만 돌려준다. "다시 불러오기"가 통하도록 새로 열게 한다 (plan.md 103)
  if (db.hasFailed()) db.close({ disableAutoOpen: false })
  return db.medications.orderBy('registeredAt').toArray()
}

export class MedicationLimitError extends Error {
  constructor() {
    super(`등록 가능한 약은 최대 ${MAX_MEDICATIONS}개입니다. 기존 약을 정리한 후 추가하세요.`)
    this.name = 'MedicationLimitError'
  }
}

export class DuplicateMedicationError extends Error {
  constructor() {
    super('이미 등록된 약입니다.')
    this.name = 'DuplicateMedicationError'
  }
}

export async function addMedication(
  med: Omit<RegisteredMedication, 'id' | 'registeredAt'>,
): Promise<number> {
  const count = await db.medications.count()
  if (count >= MAX_MEDICATIONS) throw new MedicationLimitError()

  // 같은 품목코드, 영양제는 같은 제품명도 같은 제품 (med-rules.ts). 최대 20개라 전부 읽어도 된다
  if (isDuplicateMed(await db.medications.toArray(), med)) throw new DuplicateMedicationError()

  return db.medications.add({
    ...med,
    registeredAt: Date.now(),
  })
}

/**
 * 저장돼 있던 약을 한꺼번에 넣고, 넣은 개수를 돌려준다. 이미 있는 약은 건너뛴다.
 * 하나라도 못 넣거나 등록 한도를 넘으면 아무것도 넣지 않고 던진다 — 일부만 들어간 목록이 가족 서버를 덮지 않게 (plan.md 103)
 */
export async function restoreMedications(meds: Omit<RegisteredMedication, 'id' | 'registeredAt'>[]): Promise<number> {
  return db.transaction('rw', db.medications, async () => {
    const list = await db.medications.toArray()
    const rows = missingMeds(list, meds)
    if (list.length + rows.length > MAX_MEDICATIONS) throw new MedicationLimitError()
    const now = Date.now()
    await db.medications.bulkAdd(rows.map((med) => ({ ...med, registeredAt: now })))
    return rows.length
  })
}

export async function removeMedication(id: number): Promise<void> {
  await db.medications.delete(id)
}

export async function clearAllMedications(): Promise<number> {
  const count = await db.medications.count()
  await db.medications.clear()
  return count
}
