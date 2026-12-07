/**
 * Umsetzung des Insel-Registers (`src/domain/islands.ts`): je Gag-ID eine Animation, je Insel optional ein
 * Dauer-Verhalten. `Record<GagId, …>` sorgt dafür, dass TypeScript fehlende Umsetzungen meldet.
 */
import type { GagId, IslandId } from '../../domain/islands'
import { cowBehaviour, cowGags } from './cow'
import {
  baum1,
  fahne,
  felsbrocken,
  haus,
  inselBasis,
  kristall,
  pfuetze,
  ranken,
  smallTree,
  steine,
} from './gags'
import type { BehaviourFactory, GagImpl } from './types'

export const GAG_IMPL: Record<GagId, GagImpl> = {
  Baum_1: baum1,
  Baum_2: smallTree(['Baum_2']),
  Baum_3: smallTree(['Baum_3']),
  Haus: haus,
  Fahne: fahne,
  Pfuetze: pfuetze,
  Steine: steine,
  Kristall: kristall,
  Ranken: ranken,
  Felsbrocken: felsbrocken,
  Insel_Basis: inselBasis(),
  ...cowGags,
}

/** Dauer-Verhalten je Insel (Inseln ohne Eintrag haben nur die Wetter-Animationen aus Island.tsx). */
export const BEHAVIOUR: Partial<Record<IslandId, BehaviourFactory>> = {
  kuh: cowBehaviour,
}

export type { BehaviourFrame, GagContext, GagImpl, IslandBehaviour } from './types'
