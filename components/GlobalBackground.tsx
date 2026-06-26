"use client"

import { usePathname } from "next/navigation"
import { CanvasGrid } from "./CanvasGrid"

export function GlobalBackground() {
    const pathname = usePathname()

    // Don't show grid on workspace
    if (pathname === '/workspace') return null

    return (
        <div className="fixed inset-0 z-[-1] bg-background pointer-events-none">
            <CanvasGrid opacity={1} />
        </div>
    )
}
