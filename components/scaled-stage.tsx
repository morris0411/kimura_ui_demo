"use client"

import type React from "react"
import { useEffect, useMemo, useState } from "react"

type ScaledStageProps = {
  children: React.ReactNode
  /** ステージ（設計）サイズ。ここを基準に等倍率スケールする */
  baseWidth: number
  baseHeight: number
  /** 画面が大きい場合に拡大するか（通常は 1 で拡大しない） */
  maxScale?: number
  className?: string
}

export function ScaledStage({ children, baseWidth, baseHeight, maxScale = 1, className }: ScaledStageProps) {
  const [viewport, setViewport] = useState<{ w: number; h: number }>({ w: 0, h: 0 })

  useEffect(() => {
    const update = () => setViewport({ w: window.innerWidth, h: window.innerHeight })
    update()
    window.addEventListener("resize", update, { passive: true })
    return () => window.removeEventListener("resize", update)
  }, [])

  const scale = useMemo(() => {
    const { w, h } = viewport
    if (w <= 0 || h <= 0) return 1
    const s = Math.min(w / baseWidth, h / baseHeight)
    // 画面に「全体が収まる」ことを優先して、等倍率で縮小/拡大する。
    // maxScale は拡大上限（通常 1 で拡大しない）
    return Math.max(0.05, Math.min(maxScale, s))
  }, [baseHeight, baseWidth, maxScale, viewport])

  const shouldCenter = true

  return (
    <div className="fixed inset-0 overflow-hidden bg-background">
      {/* scaled size wrapper（layout上もスケール後サイズになる） */}
      <div
        className={className}
        style={{
          position: "absolute",
          left: shouldCenter ? "50%" : 0,
          top: shouldCenter ? "50%" : 0,
          width: baseWidth * scale,
          height: baseHeight * scale,
          transform: shouldCenter ? "translate(-50%, -50%)" : "none",
        }}
      >
        {/* actual stage（中身はtransformで等倍率スケール） */}
        <div
          style={{
            width: baseWidth,
            height: baseHeight,
            transform: `scale(${scale})`,
            transformOrigin: "top left",
          }}
        >
          {children}
        </div>
      </div>
    </div>
  )
}


