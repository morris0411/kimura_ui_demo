import type React from "react"
import type { Metadata } from "next"
import { Geist, Geist_Mono } from "next/font/google"
import { Analytics } from "@vercel/analytics/next"
import "./globals.css"

const _geist = Geist({ subsets: ["latin"] })
const _geistMono = Geist_Mono({ subsets: ["latin"] })

export const metadata: Metadata = {
  title: "材料取り最適化ビューア",
  description: "材料取り最適化ソルバーの結果を可視化するUIです",
  generator: "v0.app",
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="ja">
      <body className={`${_geist.className} ${_geistMono.className} antialiased h-screen overflow-hidden`}>
        {children}
        <Analytics />
      </body>
    </html>
  )
}
