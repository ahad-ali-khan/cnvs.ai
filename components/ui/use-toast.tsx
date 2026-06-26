"use client"

import React, { createContext, useContext, useState, useCallback, ReactNode } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { X, AlertCircle, CheckCircle } from "lucide-react"

type ToastType = "success" | "error" | "info"

interface Toast {
    id: string
    message: string
    type: ToastType
}

interface ToastContextType {
    toast: (message: string, type?: ToastType) => void
}

const ToastContext = createContext<ToastContextType | undefined>(undefined)

export function ToastProvider({ children }: { children: ReactNode }) {
    const [toasts, setToasts] = useState<Toast[]>([])

    const toast = useCallback((message: string, type: ToastType = "info") => {
        const id = Math.random().toString(36).substring(2, 9)
        setToasts((prev) => [...prev, { id, message, type }])

        // Auto dismiss
        setTimeout(() => {
            setToasts((prev) => prev.filter((t) => t.id !== id))
        }, 4000)
    }, [])

    const removeToast = (id: string) => {
        setToasts((prev) => prev.filter((t) => t.id !== id))
    }

    return (
        <ToastContext.Provider value={{ toast }}>
            {children}
            <div className="fixed bottom-8 right-8 z-[100] flex flex-col gap-3 pointer-events-none">
                <AnimatePresence>
                    {toasts.map((t) => (
                        <motion.div
                            key={t.id}
                            initial={{ opacity: 0, x: 20, scale: 0.95 }}
                            animate={{ opacity: 1, x: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 20, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className="pointer-events-auto min-w-[300px] max-w-sm bg-[#fafafa] dark:bg-[#171717] border border-black/10 dark:border-white/10 p-4 shadow-2xl flex items-start gap-4 backdrop-blur-md text-[#171717] dark:text-[#e5e5e5]"
                        >
                            <div className={`mt-0.5 ${t.type === 'error' ? 'text-red-500 dark:text-red-400' : 'text-[#171717] dark:text-[#e5e5e5]'}`}>
                                {t.type === 'error' ? <AlertCircle className="w-5 h-5" /> : <CheckCircle className="w-5 h-5" />}
                            </div>
                            <div className="flex-1 pt-0.5">
                                <p className="font-vt323 text-lg uppercase tracking-wider leading-none mb-1">
                                    {t.type === 'error' ? 'System_Alert' : 'Notification'}
                                </p>
                                <p className="font-mono text-xs opacity-90 leading-relaxed uppercase">
                                    {t.message}
                                </p>
                            </div>
                            <button
                                onClick={() => removeToast(t.id)}
                                className="opacity-50 hover:opacity-100 transition-opacity"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            {/* Decorative Corner */}
                            <div className="absolute top-0 right-0 w-2 h-2 border-t border-r border-current opacity-50" />
                            <div className="absolute bottom-0 left-0 w-2 h-2 border-b border-l border-current opacity-50" />
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </ToastContext.Provider>
    )
}

export const useToast = () => {
    const context = useContext(ToastContext)
    if (!context) {
        throw new Error("useToast must be used within a ToastProvider")
    }
    return context
}
