"use client"
import { Canvas } from "@react-three/fiber"
import { OrbitControls, Grid, Box, Text, Edges } from "@react-three/drei"
import type { OptimizationResult, Stock, Piece } from "@/lib/types"
import { getPartPieceColor, getHoverColor } from "@/lib/color-utils"

interface StockViewer3DProps {
  result: OptimizationResult
  selectedParts: string[]
  onPieceHover?: (pieceId: string | null) => void
  onPieceClick?: (pieceId: string | null) => void
  hoveredPieceId?: string | null
  clickedPieceId?: string | null // Added clickedPieceId prop
}

function StockBox({ stock }: { stock: Stock }) {
  const { w, d, h } = stock.dims
  return (
    <Box args={[w, h, d]} position={[w / 2, h / 2, d / 2]}>
      <meshBasicMaterial color="#f5f5f5" transparent opacity={0.1} />
      <Edges color="#888888" />
    </Box>
  )
}

function PieceBox({
  piece,
  onHover,
  onClick,
  isHovered,
  isClicked, // Added isClicked prop
}: {
  piece: Piece
  onHover: (pieceId: string | null) => void
  onClick: (pieceId: string | null) => void
  isHovered: boolean
  isClicked: boolean // Added isClicked prop
}) {
  const { w, h, d } = piece.whd
  const [x, y, z] = piece.xyz

  const baseColor = getPartPieceColor(piece.part_id, piece.piece_id)
  const displayColor = isClicked || isHovered ? getHoverColor() : baseColor

  return (
    <group position={[x + w / 2, y + h / 2, z + d / 2]}>
      <Box
        args={[w, h, d]}
        onPointerOver={(e) => {
          e.stopPropagation()
          onHover(piece.piece_id)
        }}
        onPointerOut={(e) => {
          e.stopPropagation()
          onHover(null)
        }}
        onClick={(e) => {
          e.stopPropagation()
          onClick(piece.piece_id)
        }}
      >
        <meshPhongMaterial color={displayColor} transparent={false} shininess={30} specular="#222222" />
        <Edges color="#000000" linewidth={1} />
      </Box>
    </group>
  )
}

function StockScene({
  stocks,
  selectedParts,
  onPieceHover,
  onPieceClick,
  hoveredPieceId,
  clickedPieceId,
}: {
  stocks: Stock[]
  selectedParts: string[]
  onPieceHover: (pieceId: string | null) => void
  onPieceClick: (pieceId: string | null) => void
  hoveredPieceId: string | null
  clickedPieceId: string | null
}) {
  let offsetX = 0

  return (
    <>
      {stocks.map((stock) => {
        const filteredPieces =
          selectedParts.length === 0 ? stock.pieces : stock.pieces.filter((p) => selectedParts.includes(p.part_id))

        const scene = (
          <group key={stock.id} position={[offsetX, 0, 0]}>
            <StockBox stock={stock} />
            {filteredPieces.map((piece) => (
              <PieceBox
                key={piece.piece_id}
                piece={piece}
                onHover={onPieceHover}
                onClick={onPieceClick}
                isHovered={piece.piece_id === hoveredPieceId}
                isClicked={piece.piece_id === clickedPieceId}
              />
            ))}
            <Text
              position={[stock.dims.w / 2, -50, stock.dims.d]}
              fontSize={100}
              color="#333333"
              anchorX="center"
              anchorY="top"
            >
              {stock.id}
            </Text>
          </group>
        )

        offsetX += stock.dims.w + 300
        return scene
      })}
    </>
  )
}

export function StockViewer3D({
  result,
  selectedParts,
  onPieceHover,
  onPieceClick,
  hoveredPieceId,
  clickedPieceId, // Added clickedPieceId prop
}: StockViewer3DProps) {
  const stocks = result.stocks

  if (stocks.length === 0) {
    // 親要素の横幅に合わせて高さも同じになるよう、アスペクト比 1:1 のボックスを使う
    return (
      <div className="w-full" style={{ aspectRatio: "1 / 1" }}>
        <div className="w-full h-full flex items-center justify-center bg-muted/30 rounded-lg">
          <p className="text-muted-foreground">表示するデータがありません</p>
        </div>
      </div>
    )
  }

  let totalWidth = 0
  let maxHeight = 0
  let maxDepth = 0

  stocks.forEach((stock, index) => {
    totalWidth += stock.dims.w
    if (index < stocks.length - 1) totalWidth += 300 // spacing
    maxHeight = Math.max(maxHeight, stock.dims.h)
    maxDepth = Math.max(maxDepth, stock.dims.d)
  })

  const centerX = totalWidth / 2
  const centerZ = maxDepth / 2
  // シーン全体をどの程度の距離から見るか（値を小さくすると「ズームイン」されて大きく見える）
  const distance = Math.max(totalWidth, maxHeight, maxDepth) * 1.8

  return (
    // 親要素の横幅に合わせて高さも同じになるよう、アスペクト比 1:1 のボックスに Canvas をフィットさせる
    <div className="w-full" style={{ aspectRatio: "1.3 / 1" }}>
      <Canvas
        className="w-full h-full"
        // ScaledStage の transform: scale 下でも親要素サイズ(=offsetWidth/Height)を正として測る
        resize={{ offsetSize: true }}
        camera={{
          position: [centerX + distance * 0.7, distance * 0.8, centerZ + distance * 0.7],
          fov: 50,
          near: 1,
          far: 100000,
        }}
        // 何も選択されていない場所（背景）をクリックしたときだけ選択解除する
        onPointerMissed={() => {
          if (onPieceClick) onPieceClick(null)
        }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[10, 10, 5]} intensity={1.5} />
        <directionalLight position={[-10, -10, -5]} intensity={0.5} />
        <StockScene
          stocks={stocks}
          selectedParts={selectedParts}
          onPieceHover={onPieceHover || (() => {})}
          onPieceClick={onPieceClick || (() => {})}
          hoveredPieceId={hoveredPieceId || null}
          clickedPieceId={clickedPieceId || null} // Pass clickedPieceId
        />
        <Grid
          args={[10000, 10000]}
          cellSize={100}
          cellThickness={0.5}
          cellColor="#d1d5db"
          sectionSize={500}
          sectionThickness={1}
          sectionColor="#9ca3af"
          followCamera={false}
          infiniteGrid
        />
        <OrbitControls makeDefault target={[centerX, maxHeight / 2, centerZ]} />
      </Canvas>
    </div>
  )
}
