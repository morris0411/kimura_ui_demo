"use client"

import { Canvas } from "@react-three/fiber"
import { Box, Edges, GizmoHelper, GizmoViewport, Grid, Html, Line, OrbitControls } from "@react-three/drei"
import type { Dimensions, CutOperation, CutRegion } from "@/lib/types"

const AXIS_COLORS = {
  x: "#fca5a5", // red-300 (lighter)
  y: "#86efac", // green-300 (lighter)
  z: "#93c5fd", // blue-300 (lighter)
} as const

const COLORS = {
  selected: "#d62728", // red
  next: "#2ca02c", // green
  later: "#1f77b4", // blue
  done: "#fbbf24", // yellow
  waste: "#374151", // dark gray
  defaultFill: "#ffffff",
  defaultEdge: "#111827",
  targetEdge: "#8c1c13",
} as const

// 3Dは色の識別性を優先して、面の主張を強める
const OPACITY = {
  stockFill: 0.06,
  leafFill: 0.10,
  selectedFill: 0.48,
  focusChildFill: 0.55,
  targetFill: 0.04,
  cutPlane: 0.34,
} as const

const PLANE_STYLE = {
  lineColor: "#6b7280", // gray (赤は使わない)
  lineWidth: 1.5,
  hatchColor: "#6b7280",
  hatchOpacity: 0.85,
  hatchSpacing: 80, // mm
} as const

const TARGET_OUTLINE = {
  color: COLORS.targetEdge, // ここだけ赤
  lineWidth: 3.5,
} as const

function axisLabel(axis: "x" | "y" | "z") {
  return axis.toUpperCase()
}

function MiniAxes({ stockDims }: { stockDims: Dimensions }) {
  const { w, h, d } = stockDims
  const len = Math.max(160, Math.min(420, Math.round(Math.min(w, h, d) * 0.35)))
  const alpha = 0.8

  return (
    <group>
      <Line points={[[0, 0, 0], [len, 0, 0]]} color={AXIS_COLORS.x} lineWidth={2} transparent opacity={alpha} />
      <Line points={[[0, 0, 0], [0, len, 0]]} color={AXIS_COLORS.y} lineWidth={2} transparent opacity={alpha} />
      <Line points={[[0, 0, 0], [0, 0, len]]} color={AXIS_COLORS.z} lineWidth={2} transparent opacity={alpha} />
    </group>
  )
}

function OriginAxisArrows({ stockDims }: { stockDims: Dimensions }) {
  const { w, h, d } = stockDims

  // 各辺より長く伸ばす
  const maxDim = Math.max(w, h, d)
  const pad = Math.max(250, maxDim * 0.25)

  // カメラを遠ざけても見えるように太さ/先端を大きめにする（ワールド単位）
  const shaftR = Math.max(10, Math.min(40, maxDim * 0.01))
  const headR = shaftR * 2.4
  const headLen = Math.max(60, shaftR * 6)
  const alpha = 0.85

  const Arrow = ({
    axis,
    length,
    color,
  }: {
    axis: "x" | "y" | "z"
    length: number
    color: string
  }) => {
    const shaftLen = Math.max(1, length - headLen)

    // cylinder/cone は Y 方向が長さ方向
    const rot: [number, number, number] =
      axis === "x" ? [0, 0, -Math.PI / 2] : axis === "y" ? [0, 0, 0] : [Math.PI / 2, 0, 0]

    const shaftPos: [number, number, number] =
      axis === "x" ? [shaftLen / 2, 0, 0] : axis === "y" ? [0, shaftLen / 2, 0] : [0, 0, shaftLen / 2]

    const headPos: [number, number, number] =
      axis === "x" ? [shaftLen + headLen / 2, 0, 0] : axis === "y" ? [0, shaftLen + headLen / 2, 0] : [0, 0, shaftLen + headLen / 2]

    return (
      <group>
        <mesh position={shaftPos} rotation={rot}>
          <cylinderGeometry args={[shaftR, shaftR, shaftLen, 16]} />
          <meshBasicMaterial color={color} transparent opacity={alpha} toneMapped={false} />
        </mesh>
        <mesh position={headPos} rotation={rot}>
          <coneGeometry args={[headR, headLen, 18]} />
          <meshBasicMaterial color={color} transparent opacity={alpha} toneMapped={false} />
        </mesh>
      </group>
    )
  }

  return (
    <group position={[0, 0, 0]}>
      <Arrow axis="x" length={w + pad} color={AXIS_COLORS.x} />
      <Arrow axis="y" length={h + pad} color={AXIS_COLORS.y} />
      <Arrow axis="z" length={d + pad} color={AXIS_COLORS.z} />
    </group>
  )
}

function StockWireframe({ dims }: { dims: Dimensions }) {
  const { w, h, d } = dims
  return (
    <Box args={[w, h, d]} position={[w / 2, h / 2, d / 2]}>
      <meshBasicMaterial color="#ffffff" transparent opacity={OPACITY.stockFill} depthWrite={false} />
      <Edges color="#333333" />
    </Box>
  )
}

function AxisRuler({
  stockDims,
  axis,
  coord,
}: {
  stockDims: Dimensions
  axis: "x" | "y" | "z"
  coord: number
}) {
  const { w, h, d } = stockDims
  const tickEvery = 100 // mm
  const tickLen = Math.max(20, Math.min(60, Math.round(Math.min(w, h, d) * 0.08)))

  const clamped = axis === "x" ? Math.max(0, Math.min(w, coord)) : axis === "y" ? Math.max(0, Math.min(h, coord)) : Math.max(0, Math.min(d, coord))

  // 角(0,0,0) 付近に置く。少しだけ外側に出して見やすくする。
  const eps = 2

  if (axis === "x") {
    const yBase = 0
    const zBase = -eps
    const points: [number, number, number][] = [
      [0, yBase, zBase],
      [w, yBase, zBase],
    ]

    const ticks: [number, number, number][] = []
    for (let x = 0; x <= w + 1e-6; x += tickEvery) {
      ticks.push([x, yBase, zBase], [x, yBase + tickLen, zBase])
    }

    const marker: [number, number, number][] = [
      [clamped, yBase, zBase],
      [clamped, yBase + tickLen * 1.6, zBase],
    ]

    return (
      <group>
        <Line points={points} color="#111827" lineWidth={1.5} />
        <Line points={ticks} segments color="#9ca3af" lineWidth={1} />
        <Line points={marker} color="#111827" lineWidth={3} />
        <Html position={[clamped, yBase + tickLen * 1.9, zBase]} center style={{ pointerEvents: "none" }}>
          <div className="px-2 py-0.5 rounded-md border bg-background/60 text-xs font-medium tabular-nums text-foreground/80">
            {axisLabel(axis)}={Math.round(coord)}mm
          </div>
        </Html>
      </group>
    )
  }

  if (axis === "y") {
    const xBase = 0
    const zBase = -eps
    const points: [number, number, number][] = [
      [xBase, 0, zBase],
      [xBase, h, zBase],
    ]

    const ticks: [number, number, number][] = []
    for (let y = 0; y <= h + 1e-6; y += tickEvery) {
      ticks.push([xBase, y, zBase], [xBase + tickLen, y, zBase])
    }

    const marker: [number, number, number][] = [
      [xBase, clamped, zBase],
      [xBase + tickLen * 1.6, clamped, zBase],
    ]

    return (
      <group>
        <Line points={points} color="#111827" lineWidth={1.5} />
        <Line points={ticks} segments color="#9ca3af" lineWidth={1} />
        <Line points={marker} color="#111827" lineWidth={3} />
        <Html position={[xBase + tickLen * 2.0, clamped, zBase]} center style={{ pointerEvents: "none" }}>
          <div className="px-2 py-0.5 rounded-md border bg-background/60 text-xs font-medium tabular-nums text-foreground/80">
            {axisLabel(axis)}={Math.round(coord)}mm
          </div>
        </Html>
      </group>
    )
  }

  // z
  {
    const xBase = 0
    const yBase = 0
    const points: [number, number, number][] = [
      [xBase, yBase, 0],
      [xBase, yBase, d],
    ]

    const ticks: [number, number, number][] = []
    for (let z = 0; z <= d + 1e-6; z += tickEvery) {
      ticks.push([xBase, yBase, z], [xBase + tickLen, yBase, z])
    }

    const marker: [number, number, number][] = [
      [xBase, yBase, clamped],
      [xBase + tickLen * 1.6, yBase, clamped],
    ]

    return (
      <group>
        <Line points={points} color="#111827" lineWidth={1.5} />
        <Line points={ticks} segments color="#9ca3af" lineWidth={1} />
        <Line points={marker} color="#111827" lineWidth={3} />
        <Html position={[xBase + tickLen * 2.0, yBase, clamped]} center style={{ pointerEvents: "none" }}>
          <div className="px-2 py-0.5 rounded-md border bg-background/60 text-xs font-medium tabular-nums text-foreground/80">
            {axisLabel(axis)}={Math.round(coord)}mm
          </div>
        </Html>
      </group>
    )
  }
}

function RegionOutline({
  region,
  color,
  lineWidth,
}: {
  region: CutRegion
  color: string
  lineWidth: number
}) {
  const { w, h, d } = region.dims
  const [x, y, z] = region.xyz

  const x0 = x
  const x1 = x + w
  const y0 = y
  const y1 = y + h
  const z0 = z
  const z1 = z + d

  const segments: [number, number, number][] = [
    // bottom rectangle (y0)
    [x0, y0, z0],
    [x1, y0, z0],
    [x1, y0, z0],
    [x1, y0, z1],
    [x1, y0, z1],
    [x0, y0, z1],
    [x0, y0, z1],
    [x0, y0, z0],

    // top rectangle (y1)
    [x0, y1, z0],
    [x1, y1, z0],
    [x1, y1, z0],
    [x1, y1, z1],
    [x1, y1, z1],
    [x0, y1, z1],
    [x0, y1, z1],
    [x0, y1, z0],

    // verticals
    [x0, y0, z0],
    [x0, y1, z0],
    [x1, y0, z0],
    [x1, y1, z0],
    [x1, y0, z1],
    [x1, y1, z1],
    [x0, y0, z1],
    [x0, y1, z1],
  ]

  return <Line points={segments} segments color={color} lineWidth={lineWidth} />
}

function hatchSegmentsForRect(umin: number, umax: number, vmin: number, vmax: number, spacing: number): Array<[number, number, number, number]> {
  const segs: Array<[number, number, number, number]> = []

  // 45° lines: v - u = c
  const cMin = vmin - umax
  const cMax = vmax - umin

  for (let c = cMin; c <= cMax + 1e-6; c += spacing) {
    const pts: Array<[number, number]> = []

    // u = umin  => v = umin + c
    {
      const u = umin
      const v = u + c
      if (vmin - 1e-6 <= v && v <= vmax + 1e-6) pts.push([u, v])
    }
    // u = umax  => v = umax + c
    {
      const u = umax
      const v = u + c
      if (vmin - 1e-6 <= v && v <= vmax + 1e-6) pts.push([u, v])
    }
    // v = vmin => u = vmin - c
    {
      const v = vmin
      const u = v - c
      if (umin - 1e-6 <= u && u <= umax + 1e-6) pts.push([u, v])
    }
    // v = vmax => u = vmax - c
    {
      const v = vmax
      const u = v - c
      if (umin - 1e-6 <= u && u <= umax + 1e-6) pts.push([u, v])
    }

    if (pts.length >= 2) {
      const [p0, p1] = pts
      segs.push([p0[0], p0[1], p1[0], p1[1]])
    }
  }

  return segs
}

function RegionBox({
  region,
  color,
  opacity,
  edgeColor = COLORS.defaultEdge,
}: {
  region: CutRegion
  color: string
  opacity: number
  edgeColor?: string
}) {
  const { w, h, d } = region.dims
  const [x, y, z] = region.xyz
  return (
    <group position={[x + w / 2, y + h / 2, z + d / 2]}>
      <Box args={[w, h, d]}>
        {/*
          色が視点で変わる主因は「透明ブレンド」と「ライトによる陰影」。
          - meshBasicMaterial: 陰影を受けず、指定色を維持
          - 透明は必要最小限（不透明なら transparent=false & depthWrite=true）
        */}
        <meshBasicMaterial
          color={color}
          transparent={opacity < 1}
          opacity={opacity}
          depthWrite={opacity >= 1}
          toneMapped={false}
        />
        <Edges color={edgeColor} />
      </Box>
    </group>
  )
}

function CutPlaneWire({
  targetRegion,
  axis,
  coord,
}: {
  targetRegion: CutRegion
  axis: "x" | "y" | "z"
  coord: number
}) {
  // 「これから切るリージョン」から大きくはみ出るサイズにする
  const { w: tw, h: th, d: td } = targetRegion.dims
  const [tx, ty, tz] = targetRegion.xyz
  const pad = Math.max(120, Math.max(tw, th, td) * 0.3)

  if (axis === "x") {
    const y0 = ty - pad
    const y1 = ty + th + pad
    const z0 = tz - pad
    const z1 = tz + td + pad
    const x = coord

    const outline: [number, number, number][] = [
      [x, y0, z0],
      [x, y1, z0],
      [x, y1, z1],
      [x, y0, z1],
      [x, y0, z0],
    ]
    const hatch = hatchSegmentsForRect(y0, y1, z0, z1, PLANE_STYLE.hatchSpacing).flatMap(([u0, v0, u1, v1]) => [
      [x, u0, v0] as [number, number, number],
      [x, u1, v1] as [number, number, number],
    ])

    return (
      <group>
        <Line points={outline} color={PLANE_STYLE.lineColor} lineWidth={PLANE_STYLE.lineWidth} />
        <Line
          points={hatch}
          segments
          color={PLANE_STYLE.hatchColor}
          transparent
          opacity={PLANE_STYLE.hatchOpacity}
          lineWidth={1}
        />
      </group>
    )
  }
  if (axis === "y") {
    const x0 = tx - pad
    const x1 = tx + tw + pad
    const z0 = tz - pad
    const z1 = tz + td + pad
    const y = coord

    const outline: [number, number, number][] = [
      [x0, y, z0],
      [x1, y, z0],
      [x1, y, z1],
      [x0, y, z1],
      [x0, y, z0],
    ]
    const hatch = hatchSegmentsForRect(x0, x1, z0, z1, PLANE_STYLE.hatchSpacing).flatMap(([u0, v0, u1, v1]) => [
      [u0, y, v0] as [number, number, number],
      [u1, y, v1] as [number, number, number],
    ])

    return (
      <group>
        <Line points={outline} color={PLANE_STYLE.lineColor} lineWidth={PLANE_STYLE.lineWidth} />
        <Line
          points={hatch}
          segments
          color={PLANE_STYLE.hatchColor}
          transparent
          opacity={PLANE_STYLE.hatchOpacity}
          lineWidth={1}
        />
      </group>
    )
  }

  const x0 = tx - pad
  const x1 = tx + tw + pad
  const y0 = ty - pad
  const y1 = ty + th + pad
  const z = coord

  const outline: [number, number, number][] = [
    [x0, y0, z],
    [x1, y0, z],
    [x1, y1, z],
    [x0, y1, z],
    [x0, y0, z],
  ]
  const hatch = hatchSegmentsForRect(x0, x1, y0, y1, PLANE_STYLE.hatchSpacing).flatMap(([u0, v0, u1, v1]) => [
    [u0, v0, z] as [number, number, number],
    [u1, v1, z] as [number, number, number],
  ])

  return (
    <group>
      <Line points={outline} color={PLANE_STYLE.lineColor} lineWidth={PLANE_STYLE.lineWidth} />
      <Line
        points={hatch}
        segments
        color={PLANE_STYLE.hatchColor}
        transparent
        opacity={PLANE_STYLE.hatchOpacity}
        lineWidth={1}
      />
    </group>
  )
}

export function CutTreeViewer3D({
  stockDims,
  op,
  leafRegions,
  selectedRegion,
  focusChildren,
  nodeFillById,
}: {
  stockDims: Dimensions
  op: CutOperation
  leafRegions: CutRegion[]
  selectedRegion: CutRegion | null
  focusChildren: CutRegion[]
  // 塗り色（ツリーと3Dで共通）
  nodeFillById: Record<string, string>
}) {
  const { w, h, d } = stockDims
  const center: [number, number, number] = [w / 2, h / 2, d / 2]
  const fov = 50

  // cut plane のはみ出し分も含めて「画面内に収まる」距離を確保する
  const padForView = (() => {
    const t = op.target
    if (!t) return 0
    const { w: tw, h: th, d: td } = t.dims
    return Math.max(120, Math.max(tw, th, td) * 0.3)
  })()

  const viewW = w + padForView * 2
  const viewH = h + padForView * 2
  const viewD = d + padForView * 2
  const radius = 0.5 * Math.sqrt(viewW * viewW + viewH * viewH + viewD * viewD)
  const halfFovRad = (fov * Math.PI) / 360
  const desiredDist = (radius / Math.sin(halfFovRad)) * 1.15
  const dir = 1 / Math.sqrt(3)
  const cameraPos: [number, number, number] = [center[0] + desiredDist * dir, center[1] + desiredDist * dir, center[2] + desiredDist * dir]

  return (
    <div className="w-full h-full relative">
      {/* 画面固定HUD：どの軸の何mmで切るか */}
      <div className="pointer-events-none absolute left-2 top-2 z-10 rounded-md border bg-background/55 px-3 py-2 text-sm text-foreground/85">
        <div className="text-xs text-muted-foreground/80">切断条件</div>
        <div className="font-semibold tabular-nums">
          {axisLabel(op.axis)} = {Math.round(op.coord)} mm
        </div>
      </div>

      <Canvas
        className="w-full h-full"
        // ScaledStage の transform: scale 下でも親要素サイズ(=offsetWidth/Height)を正として測る
        // → div(100%×100%) と canvas が同じ見た目サイズになる
        resize={{ offsetSize: true }}
        camera={{ position: cameraPos, fov, near: 1, far: Math.max(200000, desiredDist * 20) }}
      >
        <ambientLight intensity={1.2} />
        <directionalLight position={[10, 10, 5]} intensity={1.5} />
        <directionalLight position={[-10, -10, -5]} intensity={0.5} />

        {/* stock outline (always visible) */}
        <StockWireframe dims={stockDims} />

        {/* XYZ axes (lighter) */}
        <MiniAxes stockDims={stockDims} />

        {/* origin -> +XYZ arrows (longer than stock edges) */}
        <OriginAxisArrows stockDims={stockDims} />

        {/* axis ruler + marker for current cut */}
        <AxisRuler stockDims={stockDims} axis={op.axis} coord={op.coord} />

        {/* leaf regions: 面は描かず枠線のみ（色混ざり防止） */}
        {leafRegions.map((r) => (
          <RegionBox key={r.id} region={r} color={COLORS.defaultFill} opacity={0} edgeColor="#9ca3af" />
        ))}

        {/* selected root: 透過塗りは子の色を汚すので、枠線だけ表示 */}
        {selectedRegion && <RegionOutline region={selectedRegion} color={COLORS.selected} lineWidth={2.0} />}

        {/* focus children: どの方向から見ても色が変わらないよう不透明＆フラットカラー */}
        {focusChildren.map((r) => {
          const fill = nodeFillById[r.id] ?? COLORS.defaultFill
          return <RegionBox key={`focus_${r.id}`} region={r} color={fill} opacity={1} edgeColor={COLORS.defaultEdge} />
        })}

        {/* current step target: 辺だけ赤＆太線（塗りは無し） */}
        {op.target && <RegionOutline region={op.target} color={TARGET_OUTLINE.color} lineWidth={TARGET_OUTLINE.lineWidth} />}

        {/* cut plane */}
        {op.target && <CutPlaneWire targetRegion={op.target} axis={op.axis} coord={op.coord} />}

        <Grid
          args={[Math.max(w, d) * 3, Math.max(w, d) * 3]}
          cellSize={100}
          cellThickness={0.5}
          cellColor="#d1d5db"
          sectionSize={500}
          sectionThickness={1}
          sectionColor="#9ca3af"
          followCamera={false}
          infiniteGrid
        />
        <OrbitControls makeDefault target={center} />

        {/* corner gizmo for XYZ */}
        <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
          <GizmoViewport axisColors={[AXIS_COLORS.x, AXIS_COLORS.y, AXIS_COLORS.z]} labelColor="#374151" />
        </GizmoHelper>
      </Canvas>
    </div>
  )
}

