export interface Dimensions {
  w: number
  d: number
  h: number
}

export interface Position {
  x: number
  y: number
  z: number
}

export interface Piece {
  piece_id: string
  whd: Dimensions
  orig_whd: Dimensions
  xyz: [number, number, number]
  part_id: string
  part_local_xyz: Position
}

export interface Stock {
  id: string
  kind: "blk" | "rec"
  dims: Dimensions
  cut_steps: number
  order: number
  pieces: Piece[]
}

export interface Summary {
  yield: number
  cut_steps: number
}

export interface PartInfo {
  orig_part_id: string
  src_path: string
  dims: Dimensions
}

export interface PartPiece {
  piece_id: string
  whd: Dimensions
  orig_whd: Dimensions
  stock_id: string
  split_history: Array<{ axis: string; coord: number }>
  part_local_xyz: Position
}

export interface CutEvent {
  step: number
  axis: "x" | "y" | "z"
  coord: number
}

export interface CutRegion {
  id: string
  parent_id: string | null
  // UI座標系: X=w, Y=h, Z=d（原点: 左下手前）
  xyz: [number, number, number]
  dims: { w: number; h: number; d: number }
  piece_ids: string[]
}

export interface CutOperation {
  step: number
  axis: "x" | "y" | "z"
  coord: number
  target: CutRegion
  children: [CutRegion, CutRegion]
  placed_piece?: { piece_id: string; part_id?: string }
}

export interface CutPlanStock {
  id: string
  dims: Dimensions
  order: number
  cut_sequence?: CutEvent[]
  cut_operations?: CutOperation[]
}

export interface CutPlan {
  stocks: CutPlanStock[]
}

export interface OptimizationResult {
  stocks: Stock[]
  summary: Summary
  piece_to_part: Record<string, string>
  part_id_map: Record<string, PartInfo>
  part_decomposition: Record<string, PartPiece[]>
  cut_plan?: CutPlan
}

export interface ComponentData {
  folder: string
  partId: string
  length: number
  width: number
  height: number
  volume: number
  filePath: string
}
