import { Suspense } from "react"
import { FieldModel } from "@/components/FieldModel"

export default function Home() {
  return (
    <Suspense fallback={null}>
      <FieldModel />
    </Suspense>
  )
}
