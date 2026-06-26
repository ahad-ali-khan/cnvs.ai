"use client"

import { useState, useEffect, useCallback } from "react"
import { Dialog } from "@/components/ui/Dialog"
import { createClient } from "@/lib/supabase/client"
import { GEMINI_HELP_TEXT, readGeminiKey, saveGeminiKey } from "@/lib/gemini"
import { KeyRound, User, Loader2, Check, X } from "lucide-react"
import { type User as SupabaseUser } from "@supabase/supabase-js"

interface SettingsDialogProps {
    isOpen: boolean
    onClose: () => void
    onSaved?: (key: string) => void
}

export function SettingsDialog({ isOpen, onClose, onSaved }: SettingsDialogProps) {
    const supabase = createClient()
    const [username, setUsername] = useState("")
    const [geminiKey, setGeminiKey] = useState("")
    const [user, setUser] = useState<SupabaseUser | null>(null)
    const [loading, setLoading] = useState(false)
    const [status, setStatus] = useState<'idle' | 'success' | 'error'>('idle')
    const [errorMessage, setErrorMessage] = useState("")

    const loadProfile = useCallback(async () => {
        const { data: { user } } = await supabase.auth.getUser()
        setUser(user)

        if (user) {
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            const { data: profile } = await (supabase.from('profiles') as any).select('username').eq('id', user.id).single()
            if (profile?.username) {
                setUsername(profile.username)
            }
        } else {
            setUsername("")
        }
    }, [supabase])

    useEffect(() => {
        if (isOpen) {
            loadProfile()
            setGeminiKey(readGeminiKey())
        }
    }, [isOpen, loadProfile])

    const handleSave = async () => {
        setLoading(true)
        setStatus('idle')
        setErrorMessage("")

        try {
            const { data: { user } } = await supabase.auth.getUser()

            if (user && username.trim()) {
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const { error } = await (supabase
                    .from('profiles') as any)
                    .update({ username: username.trim() })
                    .eq('id', user.id)

                if (error) {
                    if (error.code === '23505') {
                        throw new Error("Username already taken")
                    }
                    throw error
                }
            }

            saveGeminiKey(geminiKey)
            onSaved?.(geminiKey.trim())

            setStatus('success')
            setTimeout(() => {
                setStatus('idle')
                onClose()
            }, 1000)

        } catch (error: unknown) {
            setStatus('error')
            setErrorMessage(error instanceof Error ? error.message : String(error))
        } finally {
            setLoading(false)
        }
    }

    return (
        <Dialog
            isOpen={isOpen}
            onClose={onClose}
            title="Settings"
            type="custom"
        >
            <div className="p-1 space-y-4">
                {user && (
                    <div className="space-y-2">
                        <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                            <User className="w-3 h-3" />
                            Username
                        </label>
                        <div className="relative">
                            <input
                                value={username}
                                onChange={(e) => setUsername(e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ''))}
                                placeholder="username"
                                className="w-full bg-background text-foreground border border-foreground/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-foreground/30 transition-colors"
                            />
                            <div className="absolute right-3 top-2.5 text-xs opacity-30 pointer-events-none">
                                @{username}
                            </div>
                        </div>
                        <p className="text-[10px] text-muted-foreground opacity-60">
                            Only lowercase letters, numbers, and underscores.
                        </p>
                    </div>
                )}

                <div className="space-y-2">
                    <label className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                        <KeyRound className="w-3 h-3" />
                        Gemini API Key
                    </label>
                    <input
                        value={geminiKey}
                        onChange={(e) => setGeminiKey(e.target.value.trim())}
                        placeholder="AIza..."
                        className="w-full bg-background text-foreground border border-foreground/10 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:border-foreground/30 transition-colors"
                        spellCheck={false}
                        autoCapitalize="none"
                        autoCorrect="off"
                    />
                    <p className="text-[10px] text-muted-foreground opacity-60">
                        {GEMINI_HELP_TEXT}
                    </p>
                </div>

                {errorMessage && (
                    <div className="text-xs text-red-500 flex items-center gap-1 bg-red-500/10 p-2 rounded">
                        <X className="w-3 h-3" />
                        {errorMessage}
                    </div>
                )}

                <div className="flex justify-end gap-2 pt-2">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-xs font-bold uppercase tracking-wider hover:bg-foreground/5 rounded transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        disabled={loading}
                        className={`px-4 py-2 text-xs font-bold uppercase tracking-wider bg-foreground text-background rounded transition-all flex items-center gap-2 ${status === 'success' ? 'bg-green-500' : ''}`}
                    >
                        {loading ? <Loader2 className="w-3 h-3 animate-spin" /> :
                            status === 'success' ? <Check className="w-3 h-3" /> : null}
                        {status === 'success' ? 'Saved' : 'Save Changes'}
                    </button>
                </div>
            </div>
        </Dialog>
    )
}
