'use client'

import { useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import { CanvasGrid } from '@/components/CanvasGrid'
import { Loader2, AlertCircle, ArrowLeft } from 'lucide-react'
import Link from 'next/link'

export function SignupForm({ returnUrl = '/' }: { returnUrl?: string }) {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [loading, setLoading] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const router = useRouter()
    const supabase = createClient()

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault()
        setLoading(true)
        setError(null)

        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                emailRedirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(returnUrl)}`,
            },
        })

        if (error) {
            setError(error.message)
            setLoading(false)
        } else {
            // Show success message or redirect if email confirmation is disabled
            // For now, assuming standard flow
            setError("Account created. Please check your email to verify.")
            setLoading(false)
        }
    }

    const handleGoogleLogin = async () => {
        setLoading(true)
        const { error } = await supabase.auth.signInWithOAuth({
            provider: 'google',
            options: {
                redirectTo: `${location.origin}/auth/callback?next=${encodeURIComponent(returnUrl)}`,
            },
        })
        if (error) {
            setError(error.message)
            setLoading(false)
        }
    }

    return (
        <div className="min-h-screen bg-[#e5e5e5] dark:bg-[#0a0a0a] text-[#171717] dark:text-[#e5e5e5] font-mono flex items-center justify-center relative overflow-hidden">
            <CanvasGrid />

            <div className="w-full max-w-md p-8 relative z-10">
                <Link href="/" className="inline-flex items-center gap-2 mb-8 text-sm opacity-50 hover:opacity-100 transition-opacity">
                    <ArrowLeft className="w-4 h-4" />
                    BACK TO HOME
                </Link>

                <div className="mb-8">
                    <h1 className="text-4xl font-vt323 mb-2">SIGNUP</h1>
                    <p className="opacity-60 text-sm">CREATE NEW CNVS AI IDENTITY</p>
                </div>

                {error && (
                    <div className={`mb-6 p-4 border text-xs flex items-center gap-2 ${error.includes('Account created') ? 'bg-green-500/10 border-green-500/20 text-green-600 dark:text-green-400' : 'bg-red-500/10 border-red-500/20 text-red-600 dark:text-red-400'}`}>
                        <AlertCircle className="w-4 h-4" />
                        {error}
                    </div>
                )}

                <form onSubmit={handleSignup} className="space-y-4">
                    <div>
                        <label className="block text-xs uppercase tracking-widest opacity-50 mb-2">Email Address</label>
                        <input
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            className="w-full bg-transparent border border-black/10 dark:border-white/10 p-3 focus:outline-none focus:border-black dark:focus:border-white transition-colors"
                            placeholder="USER@EXAMPLE.COM"
                        />
                    </div>
                    <div>
                        <label className="block text-xs uppercase tracking-widest opacity-50 mb-2">Password</label>
                        <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            className="w-full bg-transparent border border-black/10 dark:border-white/10 p-3 focus:outline-none focus:border-black dark:focus:border-white transition-colors"
                            placeholder="••••••••"
                        />
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#171717] text-white py-3 font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity flex items-center justify-center gap-2"
                    >
                        {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'INITIALIZE'}
                    </button>
                </form>

                <div className="my-8 flex items-center gap-4 opacity-30">
                    <div className="h-px bg-current flex-1" />
                    <span className="text-xs">OR</span>
                    <div className="h-px bg-current flex-1" />
                </div>

                <button
                    onClick={handleGoogleLogin}
                    disabled={loading}
                    className="w-full bg-transparent border border-black/10 dark:border-white/10 py-3 uppercase tracking-wider hover:bg-black/5 dark:hover:bg-white/5 transition-colors flex items-center justify-center gap-2"
                >
                    CONTINUE WITH GOOGLE
                </button>

                <div className="mt-8 text-center text-xs opacity-50">
                    ALREADY INITIALIZED? <Link href="/login" className="underline hover:opacity-100">LOGIN</Link>
                </div>
            </div>
        </div>
    )
}
