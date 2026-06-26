"use client";

import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Search,
    Monitor,
    PanelLeftClose,
    PanelLeftOpen,
    Terminal,
    RotateCcw,
    Copy,
    Download,
    Eye,
    Code,
    Maximize2,
    Minimize2
} from 'lucide-react';

export type CommandAction = {
    id: string;
    label: string;
    icon: React.ElementType;
    shortcut?: string;
    action: () => void;
    group: "General" | "View" | "Active Card";
};

interface CommandPaletteProps {
    isOpen: boolean;
    onClose: () => void;
    actions: CommandAction[];
}

export const CommandPalette = ({ isOpen, onClose, actions }: CommandPaletteProps) => {
    const [query, setQuery] = useState("");
    const [selectedIndex, setSelectedIndex] = useState(0);
    const inputRef = useRef<HTMLInputElement>(null);

    // Filter actions
    const filteredActions = actions.filter(action =>
        action.label.toLowerCase().includes(query.toLowerCase())
    );

    // Reset selection when query opens or changes
    useEffect(() => {
        setSelectedIndex(0);
    }, [query, isOpen]);

    // Focus input when opened
    useEffect(() => {
        if (isOpen) {
            setTimeout(() => inputRef.current?.focus(), 50);
        } else {
            setQuery("");
        }
    }, [isOpen]);

    // Keyboard navigation
    useEffect(() => {
        if (!isOpen) return;

        const handleKeyDown = (e: KeyboardEvent) => {
            if (e.key === 'ArrowDown') {
                e.preventDefault();
                setSelectedIndex(prev => (prev + 1) % filteredActions.length);
            } else if (e.key === 'ArrowUp') {
                e.preventDefault();
                setSelectedIndex(prev => (prev - 1 + filteredActions.length) % filteredActions.length);
            } else if (e.key === 'Enter') {
                e.preventDefault();
                if (filteredActions[selectedIndex]) {
                    filteredActions[selectedIndex].action();
                    onClose();
                }
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isOpen, filteredActions, selectedIndex, onClose]);

    return (
        <AnimatePresence>
            {isOpen && (
                <>
                    {/* Backdrop */}
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={onClose}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-[100]"
                    />

                    {/* Modal */}
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95, y: -20 }}
                        animate={{ opacity: 1, scale: 1, y: 0 }}
                        exit={{ opacity: 0, scale: 0.95, y: -20 }}
                        transition={{ duration: 0.1 }}
                        className="fixed top-[20%] left-1/2 -translate-x-1/2 w-[600px] max-w-[90vw] bg-white border border-gray-100 rounded-xl shadow-2xl z-[101] overflow-hidden flex flex-col"
                    >
                        {/* Search Input */}
                        <div className="flex items-center px-4 py-3 border-b border-gray-100">
                            <Search className="w-5 h-5 text-gray-400 mr-3" />
                            <input
                                ref={inputRef}
                                type="text"
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Type a command or search..."
                                className="flex-1 bg-transparent text-black placeholder:text-gray-300 focus:outline-none text-lg"
                            />
                            <div className="flex gap-1">
                                <span className="px-1.5 py-0.5 rounded bg-gray-100 text-[10px] text-gray-500 font-mono">ESC</span>
                            </div>
                        </div>

                        {/* Results */}
                        <div className="max-h-[300px] overflow-y-auto py-2">
                            {filteredActions.length === 0 ? (
                                <div className="px-4 py-8 text-center text-white/30 text-sm">
                                    No results found.
                                </div>
                            ) : (
                                <div className="space-y-1 px-2">
                                    {filteredActions.map((action, index) => (
                                        <button
                                            key={action.id}
                                            onClick={() => {
                                                action.action();
                                                onClose();
                                            }}
                                            onMouseEnter={() => setSelectedIndex(index)}
                                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-colors ${index === selectedIndex ? 'bg-gray-100 text-black' : 'text-gray-600 hover:bg-gray-50'
                                                }`}
                                        >
                                            <div className="flex items-center gap-3">
                                                <action.icon className={`w-4 h-4 ${index === selectedIndex ? 'text-black' : 'text-gray-400'}`} />
                                                <span>{action.label}</span>
                                            </div>
                                            {action.shortcut && (
                                                <span className="text-[10px] font-mono opacity-50 bg-white/5 px-1.5 py-0.5 rounded">
                                                    {action.shortcut}
                                                </span>
                                            )}
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* Footer */}
                        <div className="px-4 py-2 border-t border-gray-100 bg-gray-50 flex items-center justify-between text-[10px] text-gray-400">
                            <div>Results: {filteredActions.length}</div>
                            <div className="flex gap-3">
                                <span className="flex items-center gap-1">
                                    <span className="bg-gray-200 px-1 rounded">↑↓</span> navigate
                                </span>
                                <span className="flex items-center gap-1">
                                    <span className="bg-gray-200 px-1 rounded">↵</span> select
                                </span>
                            </div>
                        </div>
                    </motion.div>
                </>
            )}
        </AnimatePresence>
    );
};
