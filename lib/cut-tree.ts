import type { CutOperation, CutRegion } from "@/lib/types"

export type RegionClass = "NEXT" | "DONE" | "WASTE" | "EMPTY_NEXT"

export type TreeLayoutPos = Record<string, { x: number; y: number }>

export type CutTreeBuildResult = {
  rootId: string | null
  childrenById: Record<string, string[]>
  nodeById: Record<string, CutRegion>
  warnings: string[]
}

export function shortRegionId(regionId: string): string {
  const m = /^reg_0*(\d+)$/.exec(regionId)
  if (!m) return regionId
  return `reg_${Number(m[1])}`
}

export function buildTreeFromOps(ops: CutOperation[]): CutTreeBuildResult {
  const warnings: string[] = []
  const nodeById: Record<string, CutRegion> = {}
  const childrenById: Record<string, string[]> = {}

  const allTargets = new Set<string>()
  const allChildren = new Set<string>()

  for (const op of ops) {
    const tgt = op.target
    nodeById[tgt.id] ??= tgt
    allTargets.add(tgt.id)

    if (!op.children || op.children.length !== 2) {
      warnings.push(`step=${op.step}: children が2つではありません（len=${op.children?.length ?? 0}）`)
      continue
    }
    const [c0, c1] = op.children
    nodeById[c0.id] ??= c0
    nodeById[c1.id] ??= c1
    allChildren.add(c0.id)
    allChildren.add(c1.id)

    // 同一targetが複数回登場した場合は最後のopを正として上書き
    childrenById[tgt.id] = [c0.id, c1.id]
  }

  const roots = Array.from(allTargets).filter((t) => !allChildren.has(t)).sort()
  if (roots.length === 0) {
    const first = ops[0]?.target?.id
    return { rootId: first ?? null, childrenById, nodeById, warnings }
  }
  if (roots.length === 1) {
    return { rootId: roots[0], childrenById, nodeById, warnings }
  }

  // 複数root → 仮想ROOTにぶら下げる
  const virtualRoot = "ROOT"
  childrenById[virtualRoot] = roots
  return { rootId: virtualRoot, childrenById, nodeById, warnings }
}

export function layoutTree(rootId: string, childrenById: Record<string, string[]>): TreeLayoutPos {
  const pos: TreeLayoutPos = {}
  let leafX = 0
  const visited = new Set<string>()

  const dfs = (nodeId: string, depth: number): { lo: number; hi: number } => {
    if (visited.has(nodeId)) {
      // ループ防止（不整合データ対策）
      pos[nodeId] ??= { x: leafX, y: -depth }
      return { lo: pos[nodeId].x, hi: pos[nodeId].x }
    }
    visited.add(nodeId)

    const kids = (childrenById[nodeId] ?? []).filter(Boolean)
    if (kids.length === 0) {
      const x = leafX
      leafX += 1
      pos[nodeId] = { x, y: -depth }
      return { lo: x, hi: x }
    }

    const spans = kids.map((k) => dfs(k, depth + 1))
    const lo = spans[0].lo
    const hi = spans[spans.length - 1].hi
    pos[nodeId] = { x: (lo + hi) / 2, y: -depth }
    return { lo, hi }
  }

  dfs(rootId, 0)
  return pos
}

export function computeLastTargetStep(ops: CutOperation[]): Record<string, number> {
  const last: Record<string, number> = {}
  for (const op of ops) {
    const rid = op.target?.id
    if (rid) last[rid] = op.step
  }
  return last
}

export function classifyRegion(region: Pick<CutRegion, "id" | "piece_ids">, step: number, lastTargetStep: Record<string, number>): RegionClass {
  const willBeCutLater = (lastTargetStep[region.id] ?? -1) > step
  const hasPieces = (region.piece_ids?.length ?? 0) > 0

  if (hasPieces && willBeCutLater) return "NEXT"
  if (hasPieces && !willBeCutLater) return "DONE"
  if (!hasPieces && !willBeCutLater) return "WASTE"
  return "EMPTY_NEXT"
}

export function regionClassLabelJa(cls: RegionClass): string {
  switch (cls) {
    case "NEXT":
      return "使用(後で切る)"
    case "DONE":
      return "完成(以後切らない)"
    case "WASTE":
      return "残材(使わない)"
    case "EMPTY_NEXT":
      return "空だが後で切る"
  }
}

export function computeLeavesBeforeStep(
  ops: CutOperation[],
  step: number,
  rootIdHint?: string | null
): { leafIds: Set<string>; warnings: string[] } {
  const warnings: string[] = []
  const rootId = rootIdHint ?? ops[0]?.target?.id ?? null
  const leafIds = new Set<string>()
  if (!rootId) return { leafIds, warnings }

  leafIds.add(rootId)

  for (let s = 1; s <= step - 1; s++) {
    const op = ops[s - 1]
    if (!op) break
    const tgtId = op.target?.id
    if (!tgtId) continue

    if (!leafIds.has(tgtId)) {
      warnings.push(`step=${op.step}: target(${tgtId}) が葉集合に存在しません（データ不整合の可能性）`)
      continue
    }
    if (!op.children || op.children.length !== 2) {
      warnings.push(`step=${op.step}: children が2つではありません（len=${op.children?.length ?? 0}）`)
      continue
    }

    leafIds.delete(tgtId)
    leafIds.add(op.children[0].id)
    leafIds.add(op.children[1].id)
  }

  return { leafIds, warnings }
}

export type RegionLifecycle = { created_step: number; cut_step: number } // cut_step: Infinity allowed

export function computeRegionLifecycle(ops: CutOperation[]): Record<string, RegionLifecycle> {
  const lifecycle: Record<string, RegionLifecycle> = {}
  const rootId = ops[0]?.target?.id
  if (rootId) lifecycle[rootId] = { created_step: 0, cut_step: Number.POSITIVE_INFINITY }

  // created_step: 初めて children[*] として登場した step
  for (const op of ops) {
    if (!op.children || op.children.length !== 2) continue
    for (const child of op.children) {
      lifecycle[child.id] ??= { created_step: op.step, cut_step: Number.POSITIVE_INFINITY }
      lifecycle[child.id].created_step = Math.min(lifecycle[child.id].created_step, op.step)
    }
  }

  // cut_step: target として登場する step（最小）
  for (const op of ops) {
    const id = op.target?.id
    if (!id) continue
    lifecycle[id] ??= { created_step: 0, cut_step: Number.POSITIVE_INFINITY }
    lifecycle[id].cut_step = Math.min(lifecycle[id].cut_step, op.step)
  }

  return lifecycle
}

export function regionExistsAsLeafBeforeStep(regionId: string, step: number, lifecycle: Record<string, RegionLifecycle>): boolean {
  const lc = lifecycle[regionId]
  if (!lc) return false
  // 仕様書の近似: created_step < k <= cut_step
  return lc.created_step < step && step <= lc.cut_step
}

export function suggestJumpStepForRegion(
  regionId: string,
  currentStep: number,
  maxStep: number,
  lifecycle: Record<string, RegionLifecycle>
): number | null {
  const lc = lifecycle[regionId]
  if (!lc) return null

  const minK = Math.min(maxStep, Math.max(1, lc.created_step + 1))
  const maxK = Number.isFinite(lc.cut_step) ? Math.min(maxStep, Math.max(1, lc.cut_step)) : maxStep

  if (minK > maxK) return null

  if (currentStep < minK) return minK
  if (currentStep > maxK) return maxK
  return currentStep
}


