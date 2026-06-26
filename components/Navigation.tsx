"use client"

import React, { useState, useEffect } from "react"
import Link from "next/link"
import { usePathname } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { Menu, X, User, LogOut, ChevronDown, Sun, Moon } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { type User as SupabaseUser } from "@supabase/supabase-js"
import { useTheme } from "@/app/theme-provider"
import { SettingsDialog } from "./SettingsDialog"
import { Settings } from "lucide-react"

export function Navigation() {
  const pathname = usePathname()
  const [isOpen, setIsOpen] = useState(false)
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)
  const [user, setUser] = useState<SupabaseUser | null>(null)
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const supabase = createClient()
  const { toggleTheme } = useTheme()

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser()
      setUser(user)
    }
    checkUser()

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      setUser(session?.user ?? null)
    })

    return () => {
      subscription.unsubscribe()
    }
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    window.location.reload()
  }

  // Hide on workspace
  if (pathname === '/workspace') return null

  const links = [
    { href: "/", label: "Home" },
    { href: "/projects", label: "Projects" },
    { href: "/templates", label: "Templates" },
  ]

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-[50] px-6 py-4 flex items-center justify-between bg-transparent backdrop-blur-[2px]">
        {/* Logo */}
        <Link href="/" className="flex items-center gap-2 select-none group">
          <img src="/logomark.svg" alt="Logo" className="h-[1.3em] w-auto invert dark:invert-0" />
          <span className="text-2xl font-vt323 tracking-wider text-foreground mix-blend-difference">
            CNVS AI
          </span>
        </Link>

        {/* Desktop Menu */}
        <div className="hidden md:flex items-center gap-8">
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={`text-xs font-bold tracking-[0.15em] uppercase hover:opacity-100 transition-opacity text-foreground ${pathname === link.href ? 'opacity-100 underline underline-offset-4' : 'opacity-70'}`}
            >
              {link.label}
            </Link>
          ))}
        </div>

        {/* Desktop Auth/Controls */}
        <div className="hidden md:flex items-center gap-4">
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full border border-foreground/10 flex items-center justify-center hover:bg-foreground/5 transition-colors text-foreground relative overflow-hidden"
            title="Toggle Theme"
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </button>

          {!user && (
            <Link href="/login" className="text-xs font-bold uppercase tracking-wider border border-foreground/20 text-foreground px-4 py-2 rounded-full hover:bg-foreground hover:text-background transition-all">
              Login / Signup
            </Link>
          )}

          {user && (
            <div className="relative group">
              <button
                className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-foreground dark:text-zinc-100 hover:opacity-80 transition-opacity py-2"
                onClick={() => setIsDropdownOpen(!isDropdownOpen)}
              >
                {user.email?.split('@')[0]}
                <ChevronDown className="w-3 h-3 opacity-50" />
              </button>

              {/* Dropdown - Hover or Click */}
              <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-zinc-950 border border-zinc-200 dark:border-zinc-800 shadow-xl rounded-lg overflow-hidden invisible group-hover:visible opacity-0 group-hover:opacity-100 transition-all duration-200 transform origin-top-right z-50 p-1">

                {/* Email Header */}
                <div className="px-3 py-2 border-b border-foreground/5 mb-1">
                  <p className="text-[10px] font-mono text-zinc-500 dark:text-zinc-400 truncate">{user.email}</p>
                </div>

                {/* Settings */}
                <button
                  onClick={() => { setIsDropdownOpen(false); setIsSettingsOpen(true); }}
                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-xs hover:bg-foreground/5 rounded-md transition-colors text-foreground/70"
                >
                  <Settings className="w-3 h-3" />
                  <span>Settings</span>
                </button>

                {/* Logout */}
                <button
                  onClick={handleLogout}
                  className="w-full text-left px-3 py-2 flex items-center gap-2 text-xs text-red-500 hover:bg-red-500/10 rounded-md transition-colors"
                >
                  <LogOut className="w-3 h-3" />
                  <span>Logout</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Mobile Controls */}
        <div className="md:hidden flex items-center gap-4 z-[60]">
          <button
            onClick={toggleTheme}
            className="w-8 h-8 rounded-full border border-foreground/10 flex items-center justify-center hover:bg-foreground/5 transition-colors text-foreground relative overflow-hidden"
            title="Toggle Theme"
          >
            <Sun className="h-4 w-4 rotate-0 scale-100 transition-all dark:-rotate-90 dark:scale-0" />
            <Moon className="absolute h-4 w-4 rotate-90 scale-0 transition-all dark:rotate-0 dark:scale-100" />
          </button>

          <button
            className="text-foreground"
            onClick={() => setIsOpen(!isOpen)}
          >
            {isOpen ? <X /> : <Menu />}
          </button>
        </div>
      </nav>

      {/* Mobile Menu Overlay */}
      <AnimatePresence>
        {isOpen && (
          <motion.div
            initial={{ opacity: 0, y: -20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -20 }}
            className="fixed inset-0 z-[55] bg-background dark:bg-zinc-950 dark:text-white flex flex-col items-center justify-center gap-8 p-8 md:hidden"
          >
            {/* Close Button */}
            <button
              className="absolute top-6 right-6 p-2 text-foreground dark:text-white hover:opacity-70 transition-opacity"
              onClick={() => setIsOpen(false)}
            >
              <X className="w-8 h-8" />
            </button>

            {links.map((link) => (
              <Link
                key={link.href}
                href={link.href}
                className="text-2xl font-vt323 tracking-widest uppercase"
                onClick={() => setIsOpen(false)}
              >
                {link.label}
              </Link>
            ))}

            <div className="w-12 h-[1px] bg-foreground/10 dark:bg-white/10 my-4" />

            {!user ? (
              <Link href="/login" onClick={() => setIsOpen(false)} className="text-xl font-vt323 uppercase text-foreground">
                Login / Signup
              </Link>
            ) : (
              <div className="flex flex-col items-center gap-4">
                <p className="font-mono text-xs opacity-50">{user.email}</p>
                <button onClick={handleLogout} className="text-red-500 text-lg uppercase tracking-widest">
                  Logout
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      <SettingsDialog isOpen={isSettingsOpen} onClose={() => setIsSettingsOpen(false)} />
    </>
  )
}
