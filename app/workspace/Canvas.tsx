"use client";

import React, { useRef, useState, useEffect, useMemo } from 'react';
import { motion, useMotionValue, useTransform, MotionValue, animate, AnimatePresence, useDragControls } from 'framer-motion';
import { PreviewCard } from './PreviewCard';
import { ZoomIn, ZoomOut, Zap, X } from 'lucide-react';
import type { Edge, Annotation } from './types';

interface CanvasProps {
    generations: {
        id: string;
        code: string;
        timestamp: number;
        status: 'complete' | 'generating';
    }[];
    currentGenerationId: string | null;
    onFocus: (id: string) => void;
    edges?: Edge[];
    onAnnotate?: (parentId: string, annotations: Annotation[]) => void;
    onAutoCapture?: (id: string, blob: Blob) => void;
}

// Layout Constants
// Layout Constants
const CARD_WIDTH = 450;
const CARD_HEIGHT = 350; // Initial folded height
const GAP_X = 100;
const GAP_Y = 100;
const COLS = 3;
const GRID_SIZE = 40;

// --- Sub-component for Reactive Line ---
const ConnectionLine = ({
    edge,
    fromPos,
    toPos,
    onClick,
    isSelected
}: {
    edge: Edge,
    fromPos: { x: MotionValue<number>, y: MotionValue<number> },
    toPos: { x: MotionValue<number>, y: MotionValue<number> },
    onClick: (e: React.MouseEvent) => void,
    isSelected: boolean
}) => {
    // Add 5000 offset for the infinite SVG bounds
    const OFFSET = 5000;

    // Transform exact centers based on motion values
    // We assume folded height for center calculation to keep it simple, or we could try to be fancy.
    // Let's stick to center of the standard card size.
    const x1 = useTransform(fromPos.x, x => x + CARD_WIDTH / 2 + OFFSET);
    const y1 = useTransform(fromPos.y, y => y + CARD_HEIGHT / 2 + OFFSET);
    const x2 = useTransform(toPos.x, x => x + CARD_WIDTH / 2 + OFFSET);
    const y2 = useTransform(toPos.y, y => y + CARD_HEIGHT / 2 + OFFSET);

    // Midpoint for the badge
    const midX = useTransform([x1, x2], (latest: number[]) => (latest[0] + latest[1]) / 2 - 100);
    const midY = useTransform([y1, y2], (latest: number[]) => (latest[0] + latest[1]) / 2 - 15);

    return (
        <g className="pointer-events-auto group" onClick={onClick}>
            {/* Invisible thicker line for hover/click capture */}
            <motion.line
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke="transparent"
                strokeWidth="30"
                className="cursor-pointer"
            />
            {/* The visible line */}
            <motion.line
                x1={x1} y1={y1} x2={x2} y2={y2}
                stroke={isSelected ? "#a855f7" : "#E5E5E5"}
                strokeWidth={isSelected ? "3" : "2"}
                markerEnd="url(#arrowhead)"
                className="group-hover:stroke-purple-500 transition-colors"
                style={{ strokeDasharray: "4 4" }}
            />
            {/* Badge */}
            <motion.foreignObject
                x={midX}
                y={midY}
                width="200"
                height="30"
                className="overflow-visible pointer-events-none"
            >
                <div className="flex justify-center">
                    <div className={`px-3 py-1 rounded-full text-[10px] backdrop-blur-md transition-all border ${isSelected ? 'bg-purple-100 border-purple-500 text-purple-900 opacity-100' : 'bg-white border-gray-200 text-gray-500 shadow-sm opacity-0 group-hover:opacity-100'}`}>
                        {edge.annotations.length} changes requested
                    </div>
                </div>
            </motion.foreignObject>
        </g>
    );
};

// Wrapper to bridge MotionValues to React State for Minimap
const MinimapWrapper = ({ generations, positions, x, y, scale }: any) => {
    const [viewport, setViewport] = useState({ x: x.get(), y: y.get(), scale: scale.get() });
    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
        const update = () => {
            setViewport({ x: x.get(), y: y.get(), scale: scale.get() });
        };
        const u1 = x.on("change", update);
        const u2 = y.on("change", update);
        const u3 = scale.on("change", update);
        return () => { u1(); u2(); u3(); };
    }, [x, y, scale]);

    if (!mounted) return null;

    return <Minimap generations={generations} positions={positions} viewport={viewport} onNavigate={() => { }} />;
};

const Minimap = ({
    generations,
    positions,
    viewport,
    onNavigate
}: {
    generations: any[],
    positions: Map<string, any>,
    viewport: { x: number, y: number, scale: number },
    onNavigate: (x: number, y: number) => void
}) => {
    const MM_WIDTH = 200;
    const MM_HEIGHT = 150;

    // World Scale: Map -5000..5000 to 0..200
    const WORLD_SIZE = 10000;
    const OFFSET = 5000; // Shift so 0 is center

    // Factor to convert World Units to Minimap px
    const RATIO_X = MM_WIDTH / WORLD_SIZE;
    const RATIO_Y = MM_HEIGHT / WORLD_SIZE;

    return (
        <div className="w-[200px] h-[150px] bg-background/90 backdrop-blur border border-border rounded-xl overflow-hidden shadow-lg relative">
            <div className="absolute inset-0 opacity-20" style={{ backgroundImage: 'radial-gradient(hsl(var(--foreground)) 0.5px, transparent 0.5px)', backgroundSize: '10px 10px' }} />

            {/* Cards */}
            {generations.map(gen => {
                const pos = positions.get(gen.id);
                if (!pos) return null;

                // Card pos is top-left.
                const cx = pos.x.get() + OFFSET;
                const cy = pos.y.get() + OFFSET;

                const mx = cx * RATIO_X;
                const my = cy * RATIO_Y;

                return (
                    <div
                        key={gen.id}
                        className={`absolute rounded-full ${gen.status === 'generating' ? 'bg-yellow-500 animate-pulse' : 'bg-primary'}`}
                        style={{
                            left: mx,
                            top: my,
                            width: 4,
                            height: 3
                        }}
                    />
                );
            })}

            {/* Viewport Indicator */}
            <div
                className="absolute border border-foreground/10 bg-foreground/5 rounded-sm pointer-events-none"
                style={{
                    left: (-viewport.x / viewport.scale + OFFSET) * RATIO_X,
                    top: (-viewport.y / viewport.scale + OFFSET) * RATIO_Y,
                    width: Math.max((window.innerWidth / viewport.scale) * RATIO_X, 4),
                    height: Math.max((window.innerHeight / viewport.scale) * RATIO_Y, 3)
                }}
            />
        </div>
    );
};

const MemoizedCanvasCard = React.memo(({
    gen,
    pos,
    isSelected,
    isDragging,
    isActive,
    selectedIds,
    positions,
    setDraggingCardId,
    onFocus,
    onAnnotate,
    onAutoCapture,
    handleCardPointerDown
}: any) => {
    const dragControls = useDragControls();

    return (
        <motion.div
            key={gen.id}
            className="absolute interactive"
            style={{
                x: pos.x,
                y: pos.y,
                width: CARD_WIDTH,
                height: CARD_HEIGHT,
                zIndex: isSelected ? 10 : 1
            }}
            drag
            dragControls={dragControls}
            dragListener={false}
            dragMomentum={false}
            onDragStart={() => setDraggingCardId(gen.id)}
            // Grid Snapping
            dragTransition={{ power: 0 }}
            // Visual feedback
            animate={{
                scale: 1,
                boxShadow: isSelected ? "0 0 0 1px hsl(var(--foreground) / 0.3)" : "none"
            }}
            // Multi-Drag Logic
            onDrag={(e, info) => {
                if (isSelected) {
                    selectedIds.forEach((otherId: string) => {
                        if (otherId !== gen.id) {
                            const otherPos = positions.current.get(otherId);
                            if (otherPos) {
                                otherPos.x.set(otherPos.x.get() + info.delta.x);
                                otherPos.y.set(otherPos.y.get() + info.delta.y);
                            }
                        }
                    });
                }
            }}
            // Manual Snapping on Drag End
            onDragEnd={(e, info) => {
                setDraggingCardId(null);
                const snapToGrid = (val: number) => Math.round(val / GRID_SIZE) * GRID_SIZE;

                // Snap self
                const currentX = pos.x.get();
                const currentY = pos.y.get();
                const snappedX = snapToGrid(currentX);
                const snappedY = snapToGrid(currentY);

                animate(pos.x, snappedX, { type: "spring", stiffness: 300, damping: 30 });
                animate(pos.y, snappedY, { type: "spring", stiffness: 300, damping: 30 });

                // Snap others if selected
                if (isSelected) {
                    selectedIds.forEach((otherId: string) => {
                        if (otherId !== gen.id) {
                            const otherPos = positions.current.get(otherId);
                            if (otherPos) {
                                const ox = otherPos.x.get();
                                const oy = otherPos.y.get();
                                animate(otherPos.x, snapToGrid(ox), { type: "spring", stiffness: 300, damping: 30 });
                                animate(otherPos.y, snapToGrid(oy), { type: "spring", stiffness: 300, damping: 30 });
                            }
                        }
                    });
                }
            }}
            onPointerDown={(e) => handleCardPointerDown(e, gen.id)}
            whileDrag={{ scale: 1.05, zIndex: 100, cursor: 'grabbing' }}
        >
            {/* Spotlight Effect */}
            <AnimatePresence>
                {(isActive || isSelected) && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.8 }}
                        animate={{ opacity: 1, scale: 1.2 }}
                        exit={{ opacity: 0, scale: 0.8 }}
                        className="absolute inset-0 -z-10 bg-[radial-gradient(circle_at_center,hsl(var(--primary)/0.3),transparent_70%)] blur-3xl pointer-events-none"
                    />
                )}
            </AnimatePresence>

            <PreviewCard
                id={gen.id}
                code={gen.code}
                timestamp={gen.timestamp}
                status={gen.status}
                isActive={isActive}
                onClick={() => onFocus(gen.id)}
                onAnnotate={(anns) => onAnnotate?.(gen.id, anns)}
                onAutoCapture={(blob) => onAutoCapture?.(gen.id, blob)}
                isDragging={isDragging}
                dragControls={dragControls}
            />
        </motion.div>
    );
}, (prev, next) => {
    // Custom comparison to prevent re-renders when generations array is recreated
    return (
        prev.gen.id === next.gen.id &&
        prev.gen.code === next.gen.code &&
        prev.gen.status === next.gen.status &&
        prev.isSelected === next.isSelected &&
        prev.isDragging === next.isDragging &&
        prev.isActive === next.isActive &&
        // Only check selectedIds if the card is currently selected or becoming selected
        // If neither, then the specific contents of selectedIds don't matter to this card's render
        ((!prev.isSelected && !next.isSelected) || prev.selectedIds === next.selectedIds)
    );
});

export const Canvas: React.FC<CanvasProps> = ({
    generations,
    currentGenerationId,
    onFocus,
    edges = [],
    onAnnotate,
    onAutoCapture
}) => {
    const parentRef = useRef<HTMLDivElement>(null);

    // Canvas Navigation State
    const x = useMotionValue(-600);
    const y = useMotionValue(-450);
    const scale = useMotionValue(1);
    const scaleDisplay = useTransform(scale, (s) => `${Math.round(s * 100)}% `);

    // Selection State
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());

    // Card Positions Management
    const positions = useRef(new Map<string, { x: MotionValue<number>, y: MotionValue<number> }>());
    const [, setTick] = useState(0);

    // Initialize positions
    const [draggingCardId, setDraggingCardId] = useState<string | null>(null);

    useEffect(() => {
        let changed = false;
        generations.forEach((gen, index) => {
            if (!positions.current.has(gen.id)) {
                const col = index % COLS;
                const row = Math.floor(index / COLS);
                // Snap initial positions to grid too
                const initialX = Math.round((col * (CARD_WIDTH + GAP_X)) / GRID_SIZE) * GRID_SIZE;
                const initialY = Math.round((row * (CARD_HEIGHT + GAP_Y)) / GRID_SIZE) * GRID_SIZE;

                positions.current.set(gen.id, {
                    x: new MotionValue(initialX),
                    y: new MotionValue(initialY)
                });
                changed = true;
            }
        });
        if (changed) setTick(t => t + 1);
    }, [generations]);

    // Handle Selection Logic
    // Handle Selection Logic
    const handleCardPointerDown = React.useCallback((e: React.PointerEvent, id: string) => {
        e.stopPropagation(); // Prevent canvas drag start

        if (e.shiftKey) {
            setSelectedIds(prev => {
                const next = new Set(prev);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                return next;
            });
        } else {
            // If clicking an item that isn't selected, select only it.
            // If it IS selected, keep selection (to allow multi-drag).
            // Note: We need to access selectedIds. In a useCallback, we need it in dependency or use functional update?
            // Functional update of setSelectedIds doesn't let us read current state easily for the condition.
            // Actually, we can just omit the check if we don't mind resetting.
            // But wait, "If it IS selected, keep selection" logic requires knowing if it is selected.
            // We can pass `isSelected` as argument? Or just depend on selectedIds?
            // If we depend on selectedIds, we re-create the function every time selection changes.
            // That invalidates memoization of ALL cards when ONE is selected.
            // BUT: `MemoizedCanvasCard` receives `handleCardPointerDown`. If reference changes, it renders.
            // WE WANT to render if selection changes anyway.
            // Use functional state update with a ref for selectedIds or just accept it re-renders on selection.
            // Re-rendering on selection change is ACCEPTABLE (user interaction).
            // What we want to avoid is re-rendering on STREAMING (text update).
            // Text update does NOT change selectedIds.
            // So `selectedIds` is stable during streaming. `handleCardPointerDown` is stable during streaming.

            // Wait, I need `selectedIds` in scope for `if (!selectedIds.has(id)`.
            // So `[selectedIds]` dependency is required.
            // Does streaming change selectedIds? No. So it IS stable during streaming.
            if (!selectedIds.has(id)) {
                setSelectedIds(new Set([id]));
            }
        }
    }, [selectedIds]);

    // Navigation Logic
    const isDragging = useRef(false);
    const lastPos = useRef({ x: 0, y: 0 });

    useEffect(() => {
        const container = parentRef.current;
        if (!container) return;

        const onWheel = (e: WheelEvent) => {
            e.preventDefault();
            e.stopImmediatePropagation();

            if (e.ctrlKey || e.metaKey) {
                // Zoom
                const rect = container.getBoundingClientRect();
                const mouseX = e.clientX - rect.left;
                const mouseY = e.clientY - rect.top;

                // Determine scale delta
                // Windows/Linux mouse wheel deltaY is usually +/- 100
                // Mac trackpad pinch deltaY is smaller and float
                const delta = -e.deltaY * 0.01;
                const prevScale = scale.get();
                const newScale = Math.min(Math.max(prevScale + delta, 0.1), 5);

                // Calculate new position to pivot around cursor
                // formula: x_new = x_old + (mouse - x_old) * (1 - scale_new / scale_old)
                const ratio = 1 - newScale / prevScale;

                x.set(x.get() + (mouseX - x.get()) * ratio);
                y.set(y.get() + (mouseY - y.get()) * ratio);
                scale.set(newScale);
            } else {
                // Pan
                x.set(x.get() - e.deltaX);
                y.set(y.get() - e.deltaY);
            }
        };

        const preventDefault = (e: Event) => e.preventDefault();

        container.addEventListener('wheel', onWheel, { passive: false });
        container.addEventListener('gesturestart', preventDefault);
        container.addEventListener('gesturechange', preventDefault);
        container.addEventListener('gestureend', preventDefault);

        // Touch Controls for Mobile
        let lastTouchDistance: number | null = null;
        let lastTouchCenter: { x: number; y: number } | null = null;

        const onTouchStart = (e: TouchEvent) => {
            if (e.touches.length === 2) {
                // Two-finger: prepare for pinch zoom
                const touch1 = e.touches[0];
                const touch2 = e.touches[1];
                const dx = touch2.clientX - touch1.clientX;
                const dy = touch2.clientY - touch1.clientY;
                lastTouchDistance = Math.sqrt(dx * dx + dy * dy);
                lastTouchCenter = {
                    x: (touch1.clientX + touch2.clientX) / 2,
                    y: (touch1.clientY + touch2.clientY) / 2
                };
                e.preventDefault();
            }
        };

        const onTouchMove = (e: TouchEvent) => {
            if (e.touches.length === 2 && lastTouchDistance && lastTouchCenter) {
                // Two-finger: pinch zoom
                const touch1 = e.touches[0];
                const touch2 = e.touches[1];
                const dx = touch2.clientX - touch1.clientX;
                const dy = touch2.clientY - touch1.clientY;
                const distance = Math.sqrt(dx * dx + dy * dy);
                const center = {
                    x: (touch1.clientX + touch2.clientX) / 2,
                    y: (touch1.clientY + touch2.clientY) / 2
                };

                // Calculate scale change
                const scaleChange = distance / lastTouchDistance;
                const prevScale = scale.get();
                const newScale = Math.min(Math.max(prevScale * scaleChange, 0.1), 5);

                // Calculate position adjustment to zoom around touch center
                const rect = container.getBoundingClientRect();
                const centerX = center.x - rect.left;
                const centerY = center.y - rect.top;
                const ratio = 1 - newScale / prevScale;

                x.set(x.get() + (centerX - x.get()) * ratio);
                y.set(y.get() + (centerY - y.get()) * ratio);
                scale.set(newScale);

                lastTouchDistance = distance;
                lastTouchCenter = center;
                e.preventDefault();
            }
        };

        const onTouchEnd = (e: TouchEvent) => {
            if (e.touches.length < 2) {
                lastTouchDistance = null;
                lastTouchCenter = null;
            }
        };

        container.addEventListener('touchstart', onTouchStart, { passive: false });
        container.addEventListener('touchmove', onTouchMove, { passive: false });
        container.addEventListener('touchend', onTouchEnd);

        return () => {
            container.removeEventListener('wheel', onWheel);
            container.removeEventListener('gesturestart', preventDefault);
            container.removeEventListener('gesturechange', preventDefault);
            container.removeEventListener('gestureend', preventDefault);
            container.removeEventListener('touchstart', onTouchStart);
            container.removeEventListener('touchmove', onTouchMove);
            container.removeEventListener('touchend', onTouchEnd);
        };
    }, [scale, x, y]);

    const onPointerDown = (e: React.PointerEvent) => {
        const target = e.target as HTMLElement;
        if (target.closest('button') || target.closest('input') || target.closest('a') || target.closest('.interactive')) return;

        isDragging.current = true;
        lastPos.current = { x: e.clientX, y: e.clientY };
        parentRef.current?.setPointerCapture(e.pointerId);

        // Deselect all on background click (unless shift held? usually background click clears)
        if (!e.shiftKey) {
            setSelectedIds(new Set());
            setSelectedEdgeId(null);
        }
    };

    const onPointerMove = (e: React.PointerEvent) => {
        if (!isDragging.current) return;
        const deltaX = e.clientX - lastPos.current.x;
        const deltaY = e.clientY - lastPos.current.y;
        lastPos.current = { x: e.clientX, y: e.clientY };
        x.set(x.get() + deltaX);
        y.set(y.get() + deltaY);
    };

    const onPointerUp = (e: React.PointerEvent) => {
        isDragging.current = false;
        parentRef.current?.releasePointerCapture(e.pointerId);
    };

    const handleZoom = (delta: number) => {
        const s = scale.get();
        scale.set(Math.min(Math.max(s + delta, 0.1), 5));
    };

    // Edge Selection Logic
    const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
    const selectedEdge = edges.find(e => e.id === selectedEdgeId);

    // Context Menu State
    const [contextMenu, setContextMenu] = useState<{ x: number, y: number } | null>(null);

    // Viewport Persistence
    useEffect(() => {
        // Load State on Mount
        const saved = localStorage.getItem('cnvs-ai-canvas-state');
        if (saved) {
            try {
                const { x: sx, y: sy, scale: ss } = JSON.parse(saved);
                if (typeof sx === 'number') x.set(sx);
                if (typeof sy === 'number') y.set(sy);
                if (typeof ss === 'number') scale.set(ss);
            } catch (e) {
                console.error("Failed to load canvas state", e);
            }
        }

        // Save State Listeners (Debounced)
        const save = () => {
            const state = { x: x.get(), y: y.get(), scale: scale.get() };
            localStorage.setItem('cnvs-ai-canvas-state', JSON.stringify(state));
        };
        let timeout: NodeJS.Timeout;
        const debouncedSave = () => {
            clearTimeout(timeout);
            timeout = setTimeout(save, 1000);
        };

        const u1 = x.on('change', debouncedSave);
        const u2 = y.on('change', debouncedSave);
        const u3 = scale.on('change', debouncedSave);

        return () => {
            u1(); u2(); u3();
            clearTimeout(timeout);
        };
    }, []);

    // Close context menu on interaction
    useEffect(() => {
        const close = () => setContextMenu(null);
        window.addEventListener('click', close);
        window.addEventListener('wheel', close);
        return () => {
            window.removeEventListener('click', close);
            window.removeEventListener('wheel', close);
        };
    }, []);

    const handleContextMenu = (e: React.MouseEvent) => {
        e.preventDefault();

        if (!parentRef.current) return;
        const rect = parentRef.current.getBoundingClientRect();

        let menuX = e.clientX - rect.left;
        let menuY = e.clientY - rect.top;

        // Smart Positioning (Relative to Container)
        const MENU_WIDTH = 200;
        const MENU_HEIGHT = 150;
        const CONTAINER_WIDTH = rect.width;
        const CONTAINER_HEIGHT = rect.height;

        if (menuX + MENU_WIDTH > CONTAINER_WIDTH) {
            menuX -= MENU_WIDTH;
        }

        if (menuY + MENU_HEIGHT > CONTAINER_HEIGHT) {
            menuY -= MENU_HEIGHT;
        }

        setContextMenu({ x: menuX, y: menuY });
    };

    const handleResetView = () => {
        const targetId = currentGenerationId || generations[0]?.id;
        if (!targetId) return;

        const pos = positions.current.get(targetId);
        if (pos && parentRef.current) {
            const containerWidth = parentRef.current.clientWidth;
            const containerHeight = parentRef.current.clientHeight;

            // Center the card
            // x + cardX * scale + cardWidth/2 * scale = containerWidth / 2
            // x = containerWidth/2 - (cardX + cardWidth/2) * scale

            const s = 1; // Reset scale to 1 for simplicity, or 0.8
            scale.set(s);

            const targetX = pos.x.get();
            const targetY = pos.y.get();

            x.set(containerWidth / 2 - (targetX + CARD_WIDTH / 2) * s);
            y.set(containerHeight / 2 - (targetY + CARD_HEIGHT / 2) * s);
        } else {
            // Fallback
            x.set(-600);
            y.set(-450);
            scale.set(1);
        }
    };

    const handleSelectAll = () => {
        setSelectedIds(new Set(generations.map(g => g.id)));
    };

    const handleClearSelection = () => {
        setSelectedIds(new Set());
    };

    return (
        <div
            ref={parentRef}
            className="absolute inset-0 bg-background overflow-hidden cursor-grab active:cursor-grabbing touch-none top-layer"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerLeave={onPointerUp}
            onContextMenu={handleContextMenu}
        >
            {/* Dotted Background - Adaptive */}
            <div className="absolute inset-0 pointer-events-none opacity-20"
                style={{
                    backgroundImage: 'radial-gradient(circle, #808080 1.5px, transparent 1.5px)',
                    backgroundSize: '48px 48px'
                }}
            />
            {/* Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,hsl(var(--background)/1)_100%)] pointer-events-none opacity-50" />

            {/* Draggable Area */}
            <motion.div
                className="absolute top-0 left-0 origin-top-left"
                style={{ x, y, scale }}
            >
                {/* SVG Layer */}
                <svg className="absolute -top-[5000px] -left-[5000px] w-[10000px] h-[10000px] overflow-visible pointer-events-none" style={{ zIndex: 0 }}>
                    <defs>
                        <marker id="arrowhead" markerWidth="10" markerHeight="7" refX="9" refY="3.5" orient="auto">
                            <polygon points="0 0, 10 3.5, 0 7" fill="hsl(var(--muted-foreground))" />
                        </marker>
                    </defs>
                    {edges.map(edge => {
                        const fromPos = positions.current.get(edge.fromId);
                        const toPos = positions.current.get(edge.toId);
                        if (!fromPos || !toPos) return null;

                        return (
                            <ConnectionLine
                                key={edge.id}
                                edge={edge}
                                fromPos={fromPos}
                                toPos={toPos}
                                onClick={(e) => {
                                    e.stopPropagation();
                                    setSelectedEdgeId(edge.id);
                                }}
                                isSelected={selectedEdgeId === edge.id}
                            />
                        );
                    })}
                </svg>

                {/* Cards */}
                {generations.map((gen) => {
                    const pos = positions.current.get(gen.id);
                    if (!pos) return null;
                    const isSelected = selectedIds.has(gen.id);

                    return (
                        <MemoizedCanvasCard
                            key={gen.id}
                            gen={gen}
                            pos={pos}
                            isSelected={isSelected}
                            isDragging={draggingCardId === gen.id}
                            isActive={currentGenerationId === gen.id || isSelected}
                            selectedIds={selectedIds}
                            positions={positions}
                            setDraggingCardId={setDraggingCardId}
                            onFocus={onFocus}
                            onAnnotate={onAnnotate}
                            onAutoCapture={onAutoCapture}
                            handleCardPointerDown={handleCardPointerDown}
                        />
                    );
                })}
            </motion.div>

            {/* Context Menu */}
            {
                contextMenu && (
                    <div
                        className="absolute z-50 bg-popover border border-border rounded-lg shadow-xl overflow-hidden min-w-[160px] animate-in fade-in zoom-in-95 duration-100 text-popover-foreground"
                        style={{ left: contextMenu.x, top: contextMenu.y }}
                    >
                        <button onClick={handleResetView} className="w-full text-left px-4 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                            Reset View
                        </button>
                        <div className="h-px bg-border my-1" />
                        <button onClick={handleSelectAll} className="w-full text-left px-4 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                            Select All
                        </button>
                        <button onClick={handleClearSelection} className="w-full text-left px-4 py-2 text-xs text-muted-foreground hover:bg-muted hover:text-foreground transition-colors">
                            Deselect All
                        </button>
                    </div>
                )
            }

            {/* Minimap - Visible on mobile now, shifted up to avoid nav overlap */}
            <div className="absolute bottom-24 left-4 md:bottom-6 md:left-6 z-50">
                {/* 
                   Simplified Minimap Implementation inline for access to hooks if needed, 
                   but we used a sub-component. 
                   We need to ensure it re-renders on motion value changes.
                   Motion values don't trigger React renders automatically unless used in hooks.
               */}
                <MinimapWrapper
                    generations={generations}
                    positions={positions.current}
                    x={x} y={y} scale={scale}
                />
            </div>

            {/* Controls - Shifted up on mobile to prevent clipping */}
            <div className="absolute bottom-24 right-4 md:bottom-6 md:right-6 flex flex-col gap-2 z-50">
                <button onClick={() => handleZoom(0.1)} className="p-3 bg-card border border-border shadow-lg rounded-full hover:bg-muted transition text-foreground"><ZoomIn className="w-5 h-5" /></button>
                <div className="px-3 bg-card border border-border shadow-lg rounded-lg text-xs font-mono py-1 text-center text-muted-foreground"><motion.span>{scaleDisplay}</motion.span></div>
                <button onClick={() => handleZoom(-0.1)} className="p-3 bg-card border border-border shadow-lg rounded-full hover:bg-muted transition text-foreground"><ZoomOut className="w-5 h-5" /></button>
            </div>

            {/* Title / Context */}
            <div className="absolute top-6 left-6 pointer-events-none">
                <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground flex items-center gap-3">
                    Generations
                </h1>
                <p className="text-muted-foreground text-sm mt-1 font-sans">
                    <span className="text-foreground font-medium">{generations.length}</span> timelines active • {edges.length} branches
                </p>
            </div>

            {/* Edge Annotation Popover */}
            {
                selectedEdge && (
                    <div className="absolute top-24 left-6 w-80 bg-black/90 border border-white/10 backdrop-blur-xl rounded-xl p-4 shadow-2xl z-50 animate-in slide-in-from-left-4 fade-in duration-200">
                        <div className="flex items-center justify-between mb-3 border-b border-white/10 pb-2">
                            <span className="text-xs font-mono text-purple-400 uppercase tracking-widest">Variation Request</span>
                            <button onClick={() => setSelectedEdgeId(null)} className="text-white/40 hover:text-white"><X className="w-3 h-3" /></button>
                        </div>
                        <div className="space-y-3 max-h-[60vh] overflow-y-auto custom-scrollbar">
                            {selectedEdge.annotations.map((ann, i) => (
                                <div key={i} className="flex flex-col gap-1">
                                    <div className="text-[10px] bg-white/5 px-2 py-0.5 rounded self-start text-white/50 font-mono border border-white/5">
                                        {ann.tagName}
                                    </div>
                                    <p className="text-sm text-white/80 leading-relaxed pl-2 border-l-2 border-purple-500/30">
                                        {ann.text}
                                    </p>
                                </div>
                            ))}
                        </div>
                    </div>
                )
            }
        </div >
    );
};
