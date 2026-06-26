import React from 'react'

export function CanvasGrid({ opacity = 0.15, className = '' }: { opacity?: number, className?: string }) {
    return (
        <>
            {/* Grid Background */}
            <div
                className={`absolute inset-0 pointer-events-none ${className}`}
                style={{
                    opacity,
                    backgroundImage: 'linear-gradient(var(--grid-color) 1px, transparent 1px), linear-gradient(90deg, var(--grid-color) 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            />
            {/* Vignette */}
            <div
                className="absolute inset-0 pointer-events-none"
                style={{
                    background: 'radial-gradient(circle at center, var(--vignette-start) 0%, var(--vignette-end) 100%)'
                }}
            />
        </>
    )
}
