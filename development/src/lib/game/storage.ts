import { startHand, type GameState } from './fiveCardDraw'
import type { AssessmentRecord } from './assessment'
import type { HandSummary } from './observationEngine'
import type { FrequencyData } from './frequencyData'

const KEY = 'dodo-poker-v1'

export interface SavedSession {
  table?: 'table' | 'table1b' | 'table2a'
  hand?: GameState
  avatar: string
  playerSeeds: number
  npcSeeds: number
  handNumber: number
  handsPlayed: number
  betAmount: number
  ante: number
  firedOnce: string[]
  assessmentLog: AssessmentRecord[]
  observationLog: HandSummary[]
  firedRules: string[]
  // Table 1B
  frequencyData?: FrequencyData
  handsAt1B?: number
  surveillanceRoomVisited?: boolean
  // NPC swap system
  currentNpcName?: string
  usedBackupIds?: string[]
  // Table 2A
  handsAt2A?: number
  gatePassedAt2A?: boolean
}

export function save(data: SavedSession): void {
  localStorage.setItem(KEY, JSON.stringify(data))
}

export function load(): SavedSession | null {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as SavedSession) : null
  } catch {
    return null
  }
}

export function clear(): void {
  localStorage.removeItem(KEY)
}

export function resumeTable(name: string | undefined, handsAt2A: number, passed1A: boolean, passed1B: boolean, table?: SavedSession['table']) {
  if (table) {
    if (passed1B) return table === 'table2a' ? 'table2a' : 'enter2a'
    if (passed1A) return table === 'table1b' ? 'table1b' : 'enter1b'
    return 'table'
  }
  // Older saves only identified the opponent.
  if (passed1B) return name === 'Vivian' || handsAt2A > 0 ? 'table2a' : 'enter2a'
  if (passed1A) return !name || name === 'Hank' ? 'enter1b' : 'table1b'
  return 'table'
}

export function restoreHand(base: GameState, snapshot: GameState | undefined, tableHands: number): GameState {
  if (snapshot) return snapshot
  const playerSeeds = base.playerSeeds < base.ante ? 100 : base.playerSeeds
  const npcSeeds = base.npcSeeds < base.ante ? 200 : base.npcSeeds
  return startHand({ ...base, playerSeeds, npcSeeds }, tableHands)
}
