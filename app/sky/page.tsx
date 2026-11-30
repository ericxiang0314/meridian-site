import type { Metadata } from "next"
import { Suspense } from "react"
import { FieldModel } from "@/components/FieldModel"

export const metadata: Metadata = {
  title: "Track",
  description: "A live model of a field. Aircraft are where a public receiver last heard them.",
}

export default function SkyPage() {
  return (
    <Suspense fallback={null}>
      <FieldModel />
    </Suspense>
  )
}
