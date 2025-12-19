"use client"

import { useEffect, useMemo, useRef, useState } from "react"
import type { CutOperation, CutPlanStock, CutRegion, OptimizationResult } from "@/lib/types"
import { buildTreeFromOps, computeLeavesBeforeStep, layoutTree } from "@/lib/cut-tree"
import { Button } from "@/components/ui/button"
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { CutTreeViewer3D } from "@/components/cut-tree-viewer-3d"

const COLORS = {
  selected: "#d62728", // red
  next: "#2ca02c", // green
  later: "#1f77b4", // blue
  done: "#fbbf24", // yellow
  waste: "#374151", // dark gray
  defaultFill: "#ffffff",
  defaultEdge: "#111827",
} as const

type CutTreeViewerProps = {
  result: OptimizationResult
}

function axisLabel(axis: "x" | "y" | "z") {
  return axis.toUpperCase()
}

type ChildStatus = { label: "次に切る" | "後で切る" | "完成" | "残材"; color: string }

function doneOrWaste(region: Pick<CutRegion, "piece_ids">, cutStep: number): ChildStatus {
  // cutStep が有限なら「完成/残材」ではない（＝まだ切る可能性がある）
  if (Number.isFinite(cutStep)) return { label: "後で切る", color: COLORS.later }
  const isDone = (region.piece_ids?.length ?? 0) > 0
  return { label: isDone ? "完成" : "残材", color: isDone ? COLORS.done : COLORS.waste }
}

function Legend() {
  const Item = ({ label, color }: { label: string; color: string }) => (
    <div className="flex items-center gap-2">
      <span className="inline-block h-3.5 w-3.5 rounded-sm border" style={{ background: color, borderColor: COLORS.defaultEdge }} />
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  )

  return (
    <div className="flex flex-col gap-2">
      <Item label="選択中" color={COLORS.selected} />
      <Item label="次に切る" color={COLORS.next} />
      <Item label="後で切る" color={COLORS.later} />
      <Item label="完成" color={COLORS.done} />
      <Item label="残材" color={COLORS.waste} />
      <div className="flex items-center gap-2">
        <span className="inline-block h-3.5 w-3.5 rounded-sm border" style={{ background: COLORS.defaultFill, borderColor: COLORS.defaultEdge }} />
        <span className="text-xs text-muted-foreground">その他</span>
      </div>
    </div>
  )
}

function CutTreeSvg({
  ops,
  selectedRegionId,
  nodeFillById,
  onSelectRegion,
}: {
  ops: CutOperation[]
  selectedRegionId: string | null
  nodeFillById: Record<string, string>
  onSelectRegion: (id: string) => void
}) {
  const { rootId, childrenById } = useMemo(() => buildTreeFromOps(ops), [ops])

  const pos = useMemo(() => (rootId ? layoutTree(rootId, childrenById) : {}), [rootId, childrenById])
  const nodeIds = useMemo(() => Object.keys(pos), [pos])

  const { minX, maxX, minY, maxY } = useMemo(() => {
    let minX = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY
    let minY = Number.POSITIVE_INFINITY
    let maxY = Number.NEGATIVE_INFINITY
    for (const id of nodeIds) {
      const p = pos[id]
      minX = Math.min(minX, p.x)
      maxX = Math.max(maxX, p.x)
      minY = Math.min(minY, p.y)
      maxY = Math.max(maxY, p.y)
    }
    if (!Number.isFinite(minX)) {
      minX = 0
      maxX = 1
      minY = 0
      maxY = 1
    }
    return { minX, maxX, minY, maxY }
  }, [nodeIds, pos])

  const width = 520
  const height = 520
  const margin = 20
  const sx = (width - margin * 2) / Math.max(1, maxX - minX)
  const sy = (height - margin * 2) / Math.max(1, maxY - minY)

  const toPx = (id: string) => {
    const p = pos[id]
    const x = margin + (p.x - minX) * sx
    const y = margin + (maxY - p.y) * sy
    return { x, y }
  }

  if (!rootId || ops.length === 0) {
    return <div className="text-sm text-muted-foreground">手順データがありません</div>
  }

  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="bg-background rounded-md border">
      {/* edges */}
      {Object.entries(childrenById).flatMap(([pid, kids]) =>
        kids
          .filter((cid) => pos[pid] && pos[cid])
          .map((cid) => {
            const p1 = toPx(pid)
            const p2 = toPx(cid)
            return <line key={`${pid}->${cid}`} x1={p1.x} y1={p1.y} x2={p2.x} y2={p2.y} stroke="#D1D5DB" strokeWidth={1.4} />
          }),
      )}

      {/* nodes */}
      {nodeIds.map((id) => {
        const { x, y } = toPx(id)
        const fill = nodeFillById[id] ?? COLORS.defaultFill
        const isSelected = selectedRegionId === id
        return (
          <g key={id} onClick={() => onSelectRegion(id)} style={{ cursor: "pointer" }} role="button" aria-label={`region ${id}`}>
            <circle cx={x} cy={y} r={12} fill={fill} stroke={COLORS.defaultEdge} strokeWidth={isSelected ? 3 : 2} />
          </g>
        )
      })}
    </svg>
  )
}

export function CutTreeViewer({ result }: CutTreeViewerProps) {
  const cutPlanStocks = (result.cut_plan?.stocks ?? []).slice().sort((a, b) => (a.order ?? 0) - (b.order ?? 0))

  const [stockId, setStockId] = useState<string | null>(cutPlanStocks[0]?.id ?? null)
  const selectedStock: CutPlanStock | null = useMemo(() => {
    if (!stockId) return cutPlanStocks[0] ?? null
    return cutPlanStocks.find((s) => s.id === stockId) ?? null
  }, [cutPlanStocks, stockId])

  const ops = useMemo(() => (selectedStock?.cut_operations ?? []) as CutOperation[], [selectedStock])
  const maxStep = Math.max(0, ops.length)

  const [step, setStep] = useState<number>(1)
  const [isPlaying, setIsPlaying] = useState(false)
  const [selectedRegionId, setSelectedRegionId] = useState<string | null>(null)

  const playTimerRef = useRef<number | null>(null)
  const stepTableScrollRef = useRef<HTMLDivElement | null>(null)
  const activeStepRowRef = useRef<HTMLTableRowElement | null>(null)

  useEffect(() => {
    setStep(1)
    setIsPlaying(false)
    setSelectedRegionId(null)
  }, [stockId])

  useEffect(() => {
    if (!isPlaying) return
    if (maxStep <= 1) return

    if (playTimerRef.current) window.clearInterval(playTimerRef.current)
    playTimerRef.current = window.setInterval(() => {
      setStep((prev) => {
        const next = prev >= maxStep ? 1 : prev + 1
        const tgt = ops[next - 1]?.target?.id
        if (tgt) setSelectedRegionId(tgt)
        return next
      })
    }, 900)
    return () => {
      if (playTimerRef.current) window.clearInterval(playTimerRef.current)
      playTimerRef.current = null
    }
  }, [isPlaying, maxStep, ops])

  // テーブルのハイライト行が見える位置に自動スクロール
  useEffect(() => {
    const container = stepTableScrollRef.current
    const row = activeStepRowRef.current
    if (!container || !row) return

    // layout後に測る（描画直後だと高さが安定しないことがある）
    const raf = window.requestAnimationFrame(() => {
      const cTop = container.scrollTop
      const cHeight = container.clientHeight
      const cBottom = cTop + cHeight

      const rTop = row.offsetTop
      const rBottom = rTop + row.offsetHeight

      // 既に表示範囲内なら何もしない
      if (rTop >= cTop && rBottom <= cBottom) return

      // 近い側に寄せる（"nearest" 相当）
      if (rTop < cTop) {
        container.scrollTop = rTop
      } else {
        container.scrollTop = Math.max(0, rBottom - cHeight)
      }
    })

    return () => window.cancelAnimationFrame(raf)
  }, [step])

  const currentOp = ops[step - 1] ?? null

  const treeBuild = useMemo(() => buildTreeFromOps(ops), [ops])
  const rootId = treeBuild.rootId

  // テーブル（cut_operations）を正として、各リージョンが target になる最初の step を記録
  const firstTargetStepById = useMemo(() => {
    const m: Record<string, number> = {}
    for (const op of ops) {
      const id = op.target?.id
      if (!id) continue
      if (m[id] == null) m[id] = op.step
    }
    return m
  }, [ops])
  const cutStepOf = useMemo(() => {
    return (id: string) => firstTargetStepById[id] ?? Number.POSITIVE_INFINITY
  }, [firstTargetStepById])

  const parentById = useMemo(() => {
    const m: Record<string, string> = {}
    for (const [pid, kids] of Object.entries(treeBuild.childrenById)) {
      for (const cid of kids) m[cid] = pid
    }
    return m
  }, [treeBuild.childrenById])

  // 初期選択（ストック切替直後など）だけ target に合わせる。以降はユーザクリックを優先。
  useEffect(() => {
    if (selectedRegionId) return
    const id = ops[0]?.target?.id
    if (id) setSelectedRegionId(id)
  }, [ops, selectedRegionId])

  const setStepFromControls = (s: number) => {
    setIsPlaying(false)
    setStep(s)
    const tgt = ops[s - 1]?.target?.id
    if (tgt) setSelectedRegionId(tgt)
  }

  const leaves = useMemo(() => {
    if (maxStep === 0) return { leafIds: new Set<string>(), warnings: [] as string[] }
    const rootForLeaves = rootId === "ROOT" ? ops[0]?.target?.id ?? null : rootId
    return computeLeavesBeforeStep(ops, step, rootForLeaves)
  }, [maxStep, ops, rootId, step])

  const leafRegions = useMemo(() => {
    if (!currentOp) return [] as CutRegion[]
    const ids = Array.from(leaves.leafIds)
    return ids.map((id) => treeBuild.nodeById[id]).filter(Boolean)
  }, [currentOp, leaves.leafIds, treeBuild.nodeById])

  const selectedRegion: CutRegion | null = useMemo(() => {
    if (!selectedRegionId) return null
    return treeBuild.nodeById[selectedRegionId] ?? null
  }, [selectedRegionId, treeBuild.nodeById])

  const focus = useMemo(() => {
    const selectedId = selectedRegionId ?? currentOp?.target?.id ?? null
    if (!selectedId) return { focusRoot: null as CutRegion | null, focusChildren: [] as CutRegion[], selectedLeafId: null as string | null }

    const kids = treeBuild.childrenById[selectedId] ?? []
    // データ不整合や仮想ROOTなども考慮して「2つ以上なら内部ノード」とみなす
    const selectedHasChildren = kids.length >= 2

    if (selectedHasChildren) {
      return {
        focusRoot: treeBuild.nodeById[selectedId] ?? null,
        focusChildren: [kids[0], kids[1]].map((id) => treeBuild.nodeById[id]).filter(Boolean),
        selectedLeafId: null,
      }
    }

    const parentId = parentById[selectedId] ?? null
    const parentKids = parentId ? treeBuild.childrenById[parentId] ?? [] : []
    if (parentId && parentKids.length >= 2) {
      return {
        focusRoot: treeBuild.nodeById[parentId] ?? null,
        focusChildren: [parentKids[0], parentKids[1]].map((id) => treeBuild.nodeById[id]).filter(Boolean),
        selectedLeafId: selectedId,
      }
    }

    return { focusRoot: treeBuild.nodeById[selectedId] ?? null, focusChildren: [], selectedLeafId: null }
  }, [currentOp?.target?.id, parentById, selectedRegionId, treeBuild.childrenById, treeBuild.nodeById])

  const focusChildStatuses = useMemo(() => {
    const kids = focus.focusChildren
    if (kids.length !== 2) {
      return kids.map((c) => ({ region: c, status: doneOrWaste(c, cutStepOf(c.id)) }))
    }

    const a = kids[0]
    const b = kids[1]
    const aCut = cutStepOf(a.id)
    const bCut = cutStepOf(b.id)

    const aFixed = focus.selectedLeafId === a.id
    const bFixed = focus.selectedLeafId === b.id

    const statusA = (() => {
      if (aFixed) return doneOrWaste(a, aCut)
      if (!Number.isFinite(aCut)) return doneOrWaste(a, aCut)
      if (!Number.isFinite(bCut)) return { label: "次に切る", color: COLORS.next } as ChildStatus
      if (aCut < bCut) return { label: "次に切る", color: COLORS.next } as ChildStatus
      if (aCut > bCut) return { label: "後で切る", color: COLORS.later } as ChildStatus
      // tie: A green, B blue（下で調整）
      return { label: "次に切る", color: COLORS.next } as ChildStatus
    })()

    const statusB = (() => {
      if (bFixed) return doneOrWaste(b, bCut)
      if (!Number.isFinite(bCut)) return doneOrWaste(b, bCut)
      if (!Number.isFinite(aCut)) return { label: "次に切る", color: COLORS.next } as ChildStatus
      if (bCut < aCut) return { label: "次に切る", color: COLORS.next } as ChildStatus
      if (bCut > aCut) return { label: "後で切る", color: COLORS.later } as ChildStatus
      return { label: "後で切る", color: COLORS.later } as ChildStatus
    })()

    // 両方が cuttable で両方緑になってしまう場合だけ、遅い方を青にする
    if (Number.isFinite(aCut) && Number.isFinite(bCut) && statusA.label === "次に切る" && statusB.label === "次に切る") {
      if (aCut < bCut) return [{ region: a, status: statusA }, { region: b, status: { label: "後で切る", color: COLORS.later } }]
      if (bCut < aCut) return [{ region: a, status: { label: "後で切る", color: COLORS.later } }, { region: b, status: statusB }]
      return [{ region: a, status: statusA }, { region: b, status: { label: "後で切る", color: COLORS.later } }]
    }

    // 葉クリックで片方固定の場合、もう片方は「次に切る」か done/waste になる（青にはならない）
    if ((aFixed || bFixed) && !Number.isFinite(aCut) && !Number.isFinite(bCut)) {
      return [{ region: a, status: doneOrWaste(a, aCut) }, { region: b, status: doneOrWaste(b, bCut) }]
    }

    // 片方だけ切れるなら、それが次に切る（緑）・もう片方は done/waste
    if (Number.isFinite(aCut) && !Number.isFinite(bCut)) return [{ region: a, status: { label: "次に切る", color: COLORS.next } }, { region: b, status: doneOrWaste(b, bCut) }]
    if (!Number.isFinite(aCut) && Number.isFinite(bCut)) return [{ region: a, status: doneOrWaste(a, aCut) }, { region: b, status: { label: "次に切る", color: COLORS.next } }]

    return [{ region: a, status: statusA }, { region: b, status: statusB }]
  }, [cutStepOf, focus.focusChildren, focus.selectedLeafId])

  const selectedStatus = useMemo(() => {
    if (!selectedRegion) return null
    const cutStep = cutStepOf(selectedRegion.id)
    if (Number.isFinite(cutStep)) {
      if (cutStep === step) return { label: "次に切る", color: COLORS.next } as ChildStatus
      if (cutStep > step) return { label: "後で切る", color: COLORS.later } as ChildStatus
      return { label: "後で切る", color: COLORS.later } as ChildStatus
    }
    return doneOrWaste(selectedRegion, cutStep)
  }, [cutStepOf, selectedRegion, step])

  const nodeFillById = useMemo(() => {
    const map: Record<string, string> = {}

    // フォーカス（最小二分木）だけ色付け
    if (focus.focusRoot?.id) map[focus.focusRoot.id] = COLORS.selected
    for (const c of focusChildStatuses) {
      map[c.region.id] = c.status.color
    }
    return map
  }, [focus.focusRoot?.id, focusChildStatuses])

  const handleSelectRegion = (id: string) => {
    setIsPlaying(false)
    setSelectedRegionId(id)

    // クリックでフォーカス根が決まるので、その cut step にテーブル（step）を合わせる
    const kids = treeBuild.childrenById[id] ?? []
    const focusRootId = kids.length >= 2 ? id : parentById[id]
    if (!focusRootId) return
    const s = firstTargetStepById[focusRootId]
    if (!s) return
    if (s !== step) setStep(s)
  }

  if (!result.cut_plan || cutPlanStocks.length === 0) {
    return <div className="text-sm text-muted-foreground">切断手順データ（cut_plan）がありません</div>
  }

  return (
    <div className="flex flex-col gap-4">
      {/* controls */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground">ストック</span>
          <select
            className="border rounded-md px-2 py-1 text-sm bg-background"
            value={selectedStock?.id ?? ""}
            onChange={(e) => setStockId(e.target.value)}
          >
            {cutPlanStocks.map((s) => (
              <option key={s.id} value={s.id}>
                {s.id}（order={s.order}）
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={() => setStepFromControls(Math.max(1, step - 1))} disabled={maxStep === 0 || step <= 1}>
            前へ
          </Button>
          <Button variant="outline" size="sm" onClick={() => setStepFromControls(Math.min(maxStep, step + 1))} disabled={maxStep === 0 || step >= maxStep}>
            次へ
          </Button>
          <Button variant={isPlaying ? "default" : "outline"} size="sm" onClick={() => setIsPlaying((v) => !v)} disabled={maxStep <= 1}>
            {isPlaying ? "停止" : "再生"}
          </Button>
          <span className="text-sm tabular-nums">
            Step {maxStep === 0 ? "-" : step} / {maxStep === 0 ? "-" : maxStep}
          </span>
        </div>

        <div className="flex items-center gap-2 flex-1 min-w-[240px]">
          <input
            type="range"
            min={1}
            max={Math.max(1, maxStep)}
            value={Math.min(step, Math.max(1, maxStep))}
            onChange={(e) => setStepFromControls(Number(e.target.value))}
            disabled={maxStep === 0}
            className="w-full"
          />
        </div>

        {currentOp && <div className="text-sm text-muted-foreground">axis={axisLabel(currentOp.axis)} / coord={Math.round(currentOp.coord)}mm</div>}
      </div>

      {maxStep === 0 ? (
        <div className="text-sm text-muted-foreground">このストックには切断手順（cut_operations）がありません</div>
      ) : (
        <div className="flex flex-col gap-4">
          {/* steps table */}
          <div ref={stepTableScrollRef} className="max-h-[220px] overflow-auto border rounded-md">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-[80px]">Step</TableHead>
                  <TableHead className="w-[80px]">Axis</TableHead>
                  <TableHead>Coord (mm)</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {ops.map((op) => {
                  const active = op.step === step
                  return (
                    <TableRow
                      key={op.step}
                      ref={(el) => {
                        if (active) activeStepRowRef.current = el
                      }}
                      className={active ? "bg-red-100" : "cursor-pointer"}
                      onClick={() => setStepFromControls(op.step)}
                    >
                      <TableCell className="tabular-nums">{op.step}</TableCell>
                      <TableCell>{axisLabel(op.axis)}</TableCell>
                      <TableCell className="tabular-nums">{Math.round(op.coord)}</TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </div>

          {/* panes */}
          <div className="grid grid-cols-1 lg:grid-cols-[560px_360px_1fr] gap-4">
            {/* Tree card */}
            <Card className="min-w-0">
              <CardHeader className="p-4 pb-3">
                <CardTitle className="text-base">ツリー</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <CutTreeSvg
                  ops={ops}
                  selectedRegionId={selectedRegionId}
                  nodeFillById={nodeFillById}
                  onSelectRegion={handleSelectRegion}
                />
              </CardContent>
            </Card>

            {/* Details column (card + legend below the card) */}
            <div className="min-w-0 flex flex-col gap-3">
              <Card className="min-w-0">
                <CardHeader className="p-4 pb-3">
                  <CardTitle className="text-base">詳細</CardTitle>
                </CardHeader>
                <CardContent className="p-4 pt-0 flex flex-col gap-4">
                  {selectedRegion ? (
                    <div className="text-sm">
                      <ul className="list-disc pl-5 space-y-1">
                        <li>
                          <span className="font-medium">寸法</span>: {selectedRegion.dims.w}×{selectedRegion.dims.h}×{selectedRegion.dims.d}
                        </li>
                        <li>
                          <span className="font-medium">位置</span>: [{selectedRegion.xyz[0]}, {selectedRegion.xyz[1]}, {selectedRegion.xyz[2]}]
                        </li>
                        {selectedStatus && (
                          <li className="break-words">
                            <span className="font-medium">状態</span>: {selectedStatus.label}
                            {selectedStatus.label === "完成" && (selectedRegion.piece_ids?.length ?? 0) > 0 && (
                              <span className="ml-1 inline-block max-w-full align-top break-all">
                                （piece_ids: <span className="font-mono">{selectedRegion.piece_ids.join(", ")}</span>）
                              </span>
                            )}
                          </li>
                        )}
                      </ul>
                    </div>
                  ) : (
                    <div className="text-sm text-muted-foreground">ツリーのノードをクリックすると詳細を表示します。</div>
                  )}
                </CardContent>
              </Card>

              {/* Legend below the details card (outside of the card) */}
              <div className="min-w-0 rounded-md border bg-background p-3">
                <div className="text-xs font-medium mb-2">凡例</div>
                <Legend />
              </div>
            </div>

            {/* 3D card */}
            <Card className="min-w-0">
              <CardHeader className="p-4 pb-3">
                <CardTitle className="text-base">3D</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="w-full h-[560px] border rounded-md bg-muted/10">
                  {selectedStock?.dims && currentOp && (
                    <CutTreeViewer3D
                      stockDims={selectedStock.dims}
                      op={currentOp}
                      leafRegions={leafRegions}
                      selectedRegion={focus.focusRoot}
                      focusChildren={focus.focusChildren}
                      nodeFillById={nodeFillById}
                    />
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      )}
    </div>
  )
}

