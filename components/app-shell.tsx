"use client"

import type React from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Home, Upload, BarChart3 } from "lucide-react"
import { cn } from "@/lib/utils"
import { ScaledStage } from "@/components/scaled-stage"

interface AppShellProps {
  children: React.ReactNode
}

const navigationItems = [
  { name: "ダッシュボード", href: "/", icon: Home },
  { name: "入力データ", href: "/input", icon: Upload },
  { name: "結果", href: "/results", icon: BarChart3 },
]

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname()
  const currentPageName =
    navigationItems.find((x) => x.href === pathname)?.name ??
    (pathname === "/run" ? "最適化の実行" : "ページ")

  // 画面サイズが変わっても「配置比率」が変わらないように、基準サイズのステージ上で等倍率スケールする。
  // ここを変更すれば全ページに反映されます。
  const BASE_W = 1920
  const BASE_H = 1080

  return (
    <ScaledStage baseWidth={BASE_W} baseHeight={BASE_H} maxScale={1}>
      <div className="flex h-full min-w-0">
        {/* Sidebar: 画面上端まで */}
        <aside className="w-52 border-r bg-muted/30">
          <nav className="flex flex-col gap-1 p-4">
            {navigationItems.map((item) => {
              const Icon = item.icon
              const isActive = pathname === item.href
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors",
                    isActive
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:bg-accent hover:text-accent-foreground",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.name}
                </Link>
              )
            })}
          </nav>
        </aside>

        {/* Right column: ヘッダーはここに置き、スクロール固定しない（右カラムごとスクロール） */}
        <div className="flex-1 min-w-0 overflow-y-auto">
          <header className="border-b bg-background">
            <div className="h-16 flex items-center px-6">
              <h1 className="text-2xl font-semibold">{currentPageName}</h1>
            </div>
          </header>
          <main className="min-w-0">{children}</main>
        </div>
      </div>
    </ScaledStage>
  )
}
