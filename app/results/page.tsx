"use client"

import { useState, useEffect } from "react"
import { AppShell } from "@/components/app-shell"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { Checkbox } from "@/components/ui/checkbox"
import { Label } from "@/components/ui/label"
import type { OptimizationResult, PartPiece } from "@/lib/types"
import { getPartPieceColor } from "@/lib/color-utils"
import { StockViewer3D } from "@/components/stock-viewer-3d"
import { PartBreakdownViewer } from "@/components/part-breakdown-viewer"
import { PieceInfoTable } from "@/components/piece-info-table"
import { CutTreeViewer } from "@/components/cut-tree-viewer"
import { TrendingUp, Package, Scissors, Layers } from "lucide-react"

export default function ResultsPage() {
  const [result, setResult] = useState<OptimizationResult | null>(null)
  const [selectedParts, setSelectedParts] = useState<string[]>([])
  const [hoveredPieceId, setHoveredPieceId] = useState<string | null>(null)
  const [clickedPieceId, setClickedPieceId] = useState<string | null>(null)

  useEffect(() => {
    fetch("/data/lns_result.json")
      .then((res) => res.json())
      .then((data) => {
        setResult(data)
        const firstPartId = Object.keys(data.part_decomposition)[0]
        if (firstPartId) {
          setSelectedParts([firstPartId])
        }
      })
      .catch((err) => console.error("Failed to load result:", err))
  }, [])

  if (!result) {
    return (
      <AppShell>
        <div className="flex items-center justify-center py-24">
          <p className="text-muted-foreground">結果を読み込んでいます...</p>
        </div>
      </AppShell>
    )
  }

  const togglePart = (partId: string) => {
    setSelectedParts((prev) => (prev.includes(partId) ? prev.filter((id) => id !== partId) : [...prev, partId]))
  }

  const selectedPartPieces: PartPiece[] = selectedParts.flatMap((partId) => result.part_decomposition[partId] || [])

  const handlePieceHover = (pieceId: string | null) => {
    if (!clickedPieceId) {
      setHoveredPieceId(pieceId)
    }
  }

  const handlePieceClick = (pieceId: string | null) => {
    if (pieceId === clickedPieceId) {
      // Clicking the same piece again deselects it
      setClickedPieceId(null)
      setHoveredPieceId(null)
    } else {
      // Clicking a new piece selects it
      setClickedPieceId(pieceId)
      if (pieceId) {
        setHoveredPieceId(pieceId)
      }
    }
  }

  const activeHighlightId = clickedPieceId || hoveredPieceId

  return (
    <AppShell>
      {/* ページの余白（このコンテナ領域）をクリックしたらハイライトをリセット。
          ただし 3D Canvas 上のクリックは除外（3D 側で扱う） */}
      <div
        className="flex flex-col gap-4 p-4"
        onClick={(e) => {
          const target = e.target as HTMLElement
          // 3D Canvas 上のクリックはここでは扱わない
          if (target.closest("canvas")) return
          setClickedPieceId(null)
          setHoveredPieceId(null)
        }}
      >
        <div className="flex gap-4 flex-shrink-0">
          <Card className="flex-1 border-border/50">
            <CardHeader className="p-6 pb-3 gap-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-medium text-muted-foreground uppercase">歩留まり</CardTitle>
                <TrendingUp className="h-8 w-8 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-2 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold">{(result.summary.yield * 100).toFixed(1)}%</div>
            </CardContent>
          </Card>

          <Card className="flex-1 border-border/50">
            <CardHeader className="p-6 pb-3 gap-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-medium text-muted-foreground uppercase">使用ストック数</CardTitle>
                <Package className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-2 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold">{result.stocks.length}</div>
              {/* <p className="text-sm text-muted-foreground mt-1">
                blk:{blkCount} rec:{recCount}
              </p> */}
            </CardContent>
          </Card>

          <Card className="flex-1 border-border/50">
            <CardHeader className="p-6 pb-3 gap-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-medium text-muted-foreground uppercase">総切断ステップ数</CardTitle>
                <Scissors className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-2 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold">{result.summary.cut_steps}</div>
            </CardContent>
          </Card>

          <Card className="flex-1 border-border/50">
            <CardHeader className="p-6 pb-3 gap-0">
              <div className="flex items-center justify-between">
                <CardTitle className="text-xl font-medium text-muted-foreground uppercase">総ピース数</CardTitle>
                <Layers className="h-5 w-5 text-muted-foreground" />
              </div>
            </CardHeader>
            <CardContent className="p-6 pt-2 flex flex-col items-center justify-center text-center">
              <div className="text-3xl font-bold">{result.stocks.reduce((sum, s) => sum + s.pieces.length, 0)}</div>
            </CardContent>
          </Card>
        </div>


        {/* 3Dエリア: 左に「部品選択＋部品分解3D」、右に「ストック材配置3D」を同じ縦幅で表示 */}
        <div className="flex flex-1 gap-4 flex-shrink-0">
          {/* 左カラム: 部品選択 + 部品分解3D */}
          <div className="flex flex-col gap-4 flex-1 min-w-0">
            <Card className="flex-shrink-0">
              <CardHeader className="p-4 pb-3">
                <CardTitle className="text-xl">部品選択（複数選択可能）</CardTitle>
              </CardHeader>
              <CardContent className="p-4 pt-0">
                <div className="flex flex-wrap gap-4">
                  {Object.entries(result.part_id_map).map(([partId, info]) => (
                    <div key={partId} className="flex items-center space-x-2">
                      <Checkbox
                        id={partId}
                        checked={selectedParts.includes(partId)}
                        onCheckedChange={() => togglePart(partId)}
                      />
                      <Label
                        htmlFor={partId}
                        className="ml-2 text-sm font-medium cursor-pointer"
                        style={{ color: getPartPieceColor(partId, partId) }}
                      >
                        {info.orig_part_id} ({partId})
                      </Label>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="flex-1 min-h-0 flex flex-col">
              <CardHeader className="p-4 pb-3 flex-shrink-0">
                <CardTitle className="text-xl">部品分解 3D</CardTitle>
              </CardHeader>
              <CardContent className="flex-1 pl-4 pr-4 pt-0">
                <div className="w-full h-full">
                  <PartBreakdownViewer
                    result={result}
                    selectedParts={selectedParts}
                    onPieceHover={handlePieceHover}
                    onPieceClick={handlePieceClick}
                    hoveredPieceId={activeHighlightId}
                    clickedPieceId={clickedPieceId}
                  />
                </div>
              </CardContent>
            </Card>
          </div>

          {/* 右カラム: ストック材配置3D（左カラムと同じ縦幅で表示） */}
          <Card className="flex-1 min-w-0 flex flex-col">
            <CardHeader className="p-4 pb-3 flex-shrink-0">
              <CardTitle className="text-xl">ストック材配置 3D</CardTitle>
            </CardHeader>
            <CardContent className="flex-1 pl-4 pr-4 pt-0">
              <div className="w-full h-full">
                <StockViewer3D
                  result={result}
                  selectedParts={selectedParts}
                  onPieceHover={handlePieceHover}
                  onPieceClick={handlePieceClick}
                  hoveredPieceId={activeHighlightId}
                  clickedPieceId={clickedPieceId}
                />
              </div>
            </CardContent>
          </Card>
        </div>

        <Card className="flex-shrink-0 gap-0">
          <CardHeader className="p-4 pb-3">
            <CardTitle className="text-xl">構成ピース一覧</CardTitle>
            {/* <CardDescription className="text-sm">
              {selectedParts.length === 0
                ? "部品を選択してください"
                : `選択した部品（${selectedParts.map((id) => result.part_id_map[id].orig_part_id).join(", ")}）を構成するピース`}
            </CardDescription> */}
          </CardHeader>
          <CardContent className="px-4 pt-0 max-h-[300px] overflow-auto">
            {selectedParts.length === 0 ? (
              <div className="flex items-center justify-center h-24 text-sm text-muted-foreground">
                部品を選択してください
              </div>
            ) : (
              <PieceInfoTable
                pieces={selectedPartPieces}
                hoveredPieceId={activeHighlightId}
                onPieceHover={handlePieceHover}
                onPieceClick={handlePieceClick}
                type="part"
              />
            )}
          </CardContent>
        </Card>

        <Card className="flex-shrink-0">
          <CardHeader className="p-4 pb-3">
            <CardTitle className="text-xl">切断手順（カットツリー）</CardTitle>
          </CardHeader>
          <CardContent className="p-4 pt-0">
            <CutTreeViewer result={result} />
          </CardContent>
        </Card>
      </div>
    </AppShell>
  )
}
