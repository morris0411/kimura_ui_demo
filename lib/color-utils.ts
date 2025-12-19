export function getPieceColor(pieceId: string): string {
  // シンプルなハッシュから色を決める（現在は未使用だが、将来的な拡張用に残しておく）
  let hash = 0
  for (let i = 0; i < pieceId.length; i++) {
    hash = pieceId.charCodeAt(i) + ((hash << 5) - hash)
    hash = hash & hash // Convert to 32-bit integer
  }

  const hue = Math.abs(hash % 360)
  const saturation = 70
  const lightness = 45

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}

/**
 * Get hover color (yellow highlight)
 */
export function getHoverColor(): string {
  return "#fbbf24"
}

/**
 * Generate distinct colors for each part (component)
 * Different parts get completely different hues for clear distinction
 */
export function getPartColor(partId: string): number {
  // 「見づらい黄色域（おおよそ 45〜70°）」を避けつつ、
  // 部品ごとに十分離れた色相になるような固定パレット
  const distinctHues = [
    0,   // Red
    30,  // Orange
    120, // Green
    180, // Cyan
    210, // Blue
    270, // Violet
    330, // Pink
  ]

  // partId から安定したインデックスを作る
  let hash = 0
  for (let i = 0; i < partId.length; i++) {
    hash = partId.charCodeAt(i) + ((hash << 5) - hash)
    hash = hash & hash
  }

  const index = Math.abs(hash) % distinctHues.length
  return distinctHues[index]
}

/**
 * Generate a consistent base color for a part with distinguishable variations for pieces
 * Different parts get different hues, pieces within same part get lightness variations
 */
export function getPartPieceColor(partId: string, _pieceId: string): string {
  // eslint の unused 警告を避けつつ、仕様通り「部品ごとに同色」を維持
  void _pieceId
  const hue = getPartColor(partId)

  // 各部品ごとに完全に同じ色を使う（ピースごとの差は付けない）
  // 背景が白でも十分なコントラストが出るよう、やや暗め＆高彩度に寄せる
  const saturation = 75
  const lightness = 42

  return `hsl(${hue}, ${saturation}%, ${lightness}%)`
}
