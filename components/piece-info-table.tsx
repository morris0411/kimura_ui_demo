"use client"

import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table"
import type { Piece, PartPiece } from "@/lib/types"

interface PieceInfoTableProps {
  pieces: (Piece | PartPiece)[]
  hoveredPieceId: string | null
  onPieceHover: (pieceId: string | null) => void
  onPieceClick?: (pieceId: string | null) => void
  type: "stock" | "part"
}

export function PieceInfoTable({ pieces, hoveredPieceId, onPieceHover, onPieceClick, type }: PieceInfoTableProps) {
  console.log(`[v0] PieceInfoTable rendering with ${pieces.length} pieces, type: ${type}`)

  if (pieces.length === 0) {
    return (
      <div className="h-full flex flex-col">
        <div className="p-3 border-b bg-muted/30">
          <h3 className="text-xs font-semibold">ピース一覧 (0件)</h3>
        </div>
        <div className="flex-1 flex items-center justify-center p-4">
          <p className="text-xs text-muted-foreground">表示するピースがありません</p>
        </div>
      </div>
    )
  }

  return (
    <div className="h-full flex flex-col bg-background">
      <div className="p-2.5 border-b bg-muted/30 flex-shrink-0">
        <h3 className="text-xs font-semibold">ピース一覧 ({pieces.length}件)</h3>
      </div>
      <div className="flex-1 overflow-auto">
        <Table>
          <TableHeader className="sticky top-0 bg-background z-10">
            <TableRow>
              <TableHead className="text-[15px] h-7 px-2">ピースID</TableHead>
              {type === "stock" ? (
                <>
                  <TableHead className="text-[10px] h-7 px-2">部品ID</TableHead>
                  <TableHead className="text-[10px] h-7 px-2">座標 (X,Y,Z)</TableHead>
                  <TableHead className="text-[10px] h-7 px-2">寸法</TableHead>
                </>
              ) : (
                <>
                  <TableHead className="text-[15px] h-7 px-2">ストックID</TableHead>
                  <TableHead className="text-[15px] h-7 px-2">ローカル座標</TableHead>
                  <TableHead className="text-[15px] h-7 px-2">寸法</TableHead>
                </>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {pieces.map((piece) => {
              const isHovered = piece.piece_id === hoveredPieceId
              const isPiecePart = "part_local_xyz" in piece

              return (
                <TableRow
                  key={piece.piece_id}
                  className={`cursor-pointer transition-colors text-[15px] h-7 ${
                    isHovered ? "bg-amber-500/20 font-medium" : "hover:bg-muted/50"
                  }`}
                  onMouseEnter={() => onPieceHover(piece.piece_id)}
                  onMouseLeave={() => onPieceHover(null)}
                  onClick={(e) => {
                    e.stopPropagation()
                    if (onPieceClick) {
                      onPieceClick(piece.piece_id)
                    }
                  }}
                >
                  <TableCell className="py-0.5 px-2 font-mono">{piece.piece_id.slice(0, 12)}...</TableCell>
                  {type === "stock" && !isPiecePart ? (
                    <>
                      <TableCell className="py-0.5 px-2 whitespace-normal break-all">{(piece as Piece).part_id}</TableCell>
                      <TableCell className="py-0.5 px-2 font-mono">
                        {(piece as Piece).xyz.map((v) => v.toFixed(0)).join(", ")}
                      </TableCell>
                      <TableCell className="py-0.5 px-2 font-mono">
                        {(piece as Piece).whd.w}×{(piece as Piece).whd.h}×{(piece as Piece).whd.d}
                      </TableCell>
                    </>
                  ) : (
                    <>
                      <TableCell className="py-0.5 px-2 whitespace-normal break-all">{(piece as PartPiece).stock_id}</TableCell>
                      <TableCell className="py-0.5 px-2 font-mono">
                        {(piece as PartPiece).part_local_xyz.x.toFixed(0)},{" "}
                        {(piece as PartPiece).part_local_xyz.y.toFixed(0)},{" "}
                        {(piece as PartPiece).part_local_xyz.z.toFixed(0)}
                      </TableCell>
                      <TableCell className="py-0.5 px-2 font-mono">
                        {(piece as PartPiece).orig_whd.w}×{(piece as PartPiece).orig_whd.h}×
                        {(piece as PartPiece).orig_whd.d}
                      </TableCell>
                    </>
                  )}
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      </div>
    </div>
  )
}
