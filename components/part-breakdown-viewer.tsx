"use client"

import { useMemo } from "react"
import { Canvas } from "@react-three/fiber"
import { OrbitControls, Box, Edges } from "@react-three/drei"
import type { OptimizationResult, PartPiece } from "@/lib/types"
import { getPartPieceColor, getHoverColor } from "@/lib/color-utils"

interface PartBreakdownViewerProps {
  result: OptimizationResult
  selectedParts: string[]
  onPieceHover?: (pieceId: string | null) => void
  onPieceClick?: (pieceId: string | null) => void
  hoveredPieceId?: string | null
  clickedPieceId?: string | null // Added clickedPieceId prop
}

function PartPieceBox({
  piece,
  partId,
  offsetX,
  onHover,
  onClick,
  isHovered,
  isClicked, // Added isClicked prop
}: {
  piece: PartPiece
  partId: string
  offsetX: number
  onHover: (pieceId: string | null) => void
  onClick: (pieceId: string | null) => void
  isHovered: boolean
  isClicked: boolean // Added isClicked prop
}) {
  const { w, h, d } = piece.orig_whd
  const pos = piece.part_local_xyz

  const displayPos = [pos.x + w / 2 + offsetX, pos.z + d / 2, pos.y + h / 2]

  const baseColor = getPartPieceColor(partId, piece.piece_id)
  const displayColor = isClicked || isHovered ? getHoverColor() : baseColor

  return (
    <group position={displayPos as [number, number, number]}>
      <Box
        args={[w, d, h]}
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

function PartScene({
  selectedParts,
  result,
  onPieceHover,
  onPieceClick,
  hoveredPieceId,
  clickedPieceId, // Added clickedPieceId
  partOffsets,
}: {
  selectedParts: string[]
  result: OptimizationResult
  onPieceHover: (pieceId: string | null) => void
  onPieceClick: (pieceId: string | null) => void
  hoveredPieceId: string | null
  clickedPieceId: string | null // Added clickedPieceId
  partOffsets: Map<string, number>
}) {
  const allPieces = selectedParts.flatMap((partId) => {
    const pieces = result.part_decomposition[partId] || []
    return pieces.map((piece) => ({ piece, partId }))
  })

  return (
    <>
      {allPieces.map(({ piece, partId }) => (
        <PartPieceBox
          key={piece.piece_id}
          piece={piece}
          partId={partId}
          offsetX={partOffsets.get(partId) || 0}
          onHover={onPieceHover}
          onClick={onPieceClick}
          isHovered={piece.piece_id === hoveredPieceId}
          isClicked={piece.piece_id === clickedPieceId} // Pass isClicked
        />
      ))}
    </>
  )
}

export function PartBreakdownViewer({
  result,
  selectedParts,
  onPieceHover,
  onPieceClick,
  hoveredPieceId,
  clickedPieceId, // Added clickedPieceId prop
}: PartBreakdownViewerProps) {
  const VIEW_ASPECT_RATIO = "2.6 / 1"

  const { partOffsets, allPieces, cameraSettings } = useMemo(() => {
    const offsets = new Map<string, number>()
    const pieces = selectedParts.flatMap((partId) => result.part_decomposition[partId] || [])

    if (pieces.length === 0) {
      return {
        partOffsets: offsets,
        allPieces: pieces,
        cameraSettings: {
          position: [1500, 1500, 1500] as [number, number, number],
          target: [0, 0, 0] as [number, number, number],
        },
      }
    }

    // Calculate bounding box for each part
    const partBounds = new Map<string, { minX: number; maxX: number; width: number }>()
    selectedParts.forEach((partId) => {
      const partPieces = result.part_decomposition[partId] || []
      if (partPieces.length === 0) return

      let minX = Number.POSITIVE_INFINITY
      let maxX = Number.NEGATIVE_INFINITY

      partPieces.forEach((piece) => {
        const { w } = piece.orig_whd
        const pos = piece.part_local_xyz
        minX = Math.min(minX, pos.x)
        maxX = Math.max(maxX, pos.x + w)
      })

      partBounds.set(partId, { minX, maxX, width: maxX - minX })
    })

    const maxWidth = Math.max(...Array.from(partBounds.values()).map((b) => b.width))
    const spacing = maxWidth * 0.75

    // Calculate offsets for horizontal arrangement centered around origin
    let currentOffset = 0
    if (selectedParts.length > 1) {
      const totalWidth = selectedParts.reduce((sum, partId) => {
        const bounds = partBounds.get(partId)
        return sum + (bounds ? bounds.width : 0)
      }, 0)
      const totalSpacing = spacing * (selectedParts.length - 1)
      currentOffset = -(totalWidth + totalSpacing) / 2
    }

    selectedParts.forEach((partId) => {
      const bounds = partBounds.get(partId)
      if (!bounds) return

      // Center each part within its space
      offsets.set(partId, currentOffset - bounds.minX + bounds.width / 2)
      currentOffset += bounds.width + spacing
    })

    // Calculate camera settings based on all pieces with offsets
    let minX = Number.POSITIVE_INFINITY,
      minY = Number.POSITIVE_INFINITY,
      minZ = Number.POSITIVE_INFINITY
    let maxX = Number.NEGATIVE_INFINITY,
      maxY = Number.NEGATIVE_INFINITY,
      maxZ = Number.NEGATIVE_INFINITY

    selectedParts.forEach((partId) => {
      const partPieces = result.part_decomposition[partId] || []
      const offsetX = offsets.get(partId) || 0

      partPieces.forEach((piece) => {
        const { w, h, d } = piece.orig_whd
        const pos = piece.part_local_xyz

        minX = Math.min(minX, pos.x + offsetX)
        maxX = Math.max(maxX, pos.x + w + offsetX)
        minY = Math.min(minY, pos.y)
        maxY = Math.max(maxY, pos.y + h)
        minZ = Math.min(minZ, pos.z)
        maxZ = Math.max(maxZ, pos.z + d)
      })
    })

    const centerX = (minX + maxX) / 2
    const centerY = (minY + maxY) / 2
    const centerZ = (minZ + maxZ) / 2

    const sizeX = maxX - minX
    const sizeY = maxY - minY
    const sizeZ = maxZ - minZ
    const maxSize = Math.max(sizeX, sizeY, sizeZ)

    const distance = maxSize * 1.2
    const cameraPos: [number, number, number] = [
      centerX + distance * 0.7,
      centerZ + distance * 0.7,
      centerY + distance * 0.7,
    ]
    const target: [number, number, number] = [centerX, centerZ, centerY]

    return {
      partOffsets: offsets,
      allPieces: pieces,
      cameraSettings: { position: cameraPos, target },
    }
  }, [selectedParts, result])

  if (selectedParts.length === 0 || allPieces.length === 0) {
    // 通常表示（Canvas）と同じ縦幅にするため、空状態も同じアスペクト比に揃える
    return (
      <div className="w-full" style={{ aspectRatio: VIEW_ASPECT_RATIO }}>
        <div className="w-full h-full flex items-center justify-center bg-muted/30 rounded-lg">
          <p className="text-muted-foreground">部品を選択してください</p>
        </div>
      </div>
    )
  }

  return (
    // 親要素の横幅に合わせて高さも同じになるよう、一定のアスペクト比のボックスに Canvas をフィットさせる
    <div className="w-full" style={{ aspectRatio: VIEW_ASPECT_RATIO }}>
      <Canvas
        camera={{ position: cameraSettings.position, fov: 50, near: 1, far: 100000 }}
        className="w-full h-full"
        // ScaledStage の transform: scale 下でも親要素サイズ(=offsetWidth/Height)を正として測る
        resize={{ offsetSize: true }}
        // 何も選択されていない場所（背景）をクリックしたときだけ選択解除する
        onPointerMissed={() => {
          if (onPieceClick) onPieceClick(null)
        }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[10, 10, 5]} intensity={1.5} />
        <directionalLight position={[-10, -10, -5]} intensity={0.5} />
        <PartScene
          selectedParts={selectedParts}
          result={result}
          onPieceHover={onPieceHover || (() => {})}
          onPieceClick={onPieceClick || (() => {})}
          hoveredPieceId={hoveredPieceId || null}
          clickedPieceId={clickedPieceId || null} // Pass clickedPieceId
          partOffsets={partOffsets}
        />
        <OrbitControls makeDefault target={cameraSettings.target} />
      </Canvas>
    </div>
  )
}
