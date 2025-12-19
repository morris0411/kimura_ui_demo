import { NextResponse } from "next/server"
import { readFile } from "fs/promises"
import { join } from "path"

export async function POST() {
  // Simulate processing time
  await new Promise((resolve) => setTimeout(resolve, 1000))

  try {
    const filePath = join(process.cwd(), "public", "data", "lns_result.json")
    const fileContent = await readFile(filePath, "utf-8")
    const result = JSON.parse(fileContent)

    return NextResponse.json(result)
  } catch (error) {
    console.error("Error loading result:", error)
    return NextResponse.json({ error: "Failed to load optimization result" }, { status: 500 })
  }
}
