"use client";

import { useRef, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Zap, Paperclip, X, Moon, Sun } from "lucide-react";
import { motion } from "framer-motion";
import { type User as SupabaseUser } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { CanvasGrid } from "@/components/CanvasGrid";
import { useTheme } from "@/app/theme-provider";
import { Dialog } from "@/components/ui/Dialog";

export default function Home() {
  const [prompt, setPrompt] = useState("");
  const [attachment, setAttachment] = useState<string | null>(null);
  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [isGuestPromptOpen, setIsGuestPromptOpen] = useState(false);
  const { toggleTheme, theme } = useTheme();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const pendingPromptRef = useRef("");
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    const checkUser = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      setUser(user);
    };
    checkUser();
  }, []);

  /* Helper to compress image if too large */
  const compressImage = (base64Str: string, maxWidth = 800, quality = 0.6): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image();
      img.src = base64Str;
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let width = img.width;
        let height = img.height;

        if (width > maxWidth) {
          height = Math.round((height * maxWidth) / width);
          width = maxWidth;
        }

        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx?.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
    });
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];

      // 1. Check Max Size (2MB)
      if (file.size > 2 * 1024 * 1024) {
        alert("Image must be smaller than 2MB.");
        e.target.value = '';
        return;
      }

      const reader = new FileReader();
      reader.onload = async (e) => {
        const base64 = e.target?.result as string;
        try {
          const compressed = await compressImage(base64);
          setAttachment(compressed);
        } catch (err) {
          setAttachment(base64);
        }
      };
      reader.readAsDataURL(file);
      e.target.value = '';
    }
  };

  const removeAttachment = () => {
    setAttachment(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim() && !attachment) return;

    pendingPromptRef.current = prompt;
    // 1. Handle Attachment Storage (Local Handoff)
    if (attachment) {
      try {
        localStorage.setItem('cnt_landing_p_attachment', attachment);
      } catch (err) {
        console.warn("Image too large, compressing...", err);
        try {
          const compressed = await compressImage(attachment);
          localStorage.setItem('cnt_landing_p_attachment', compressed);
        } catch (e2) {
          alert("Image is too large to transfer. Please upload it directly in the workspace.");
          return;
        }
      }
    }

    if (!user) {
      setIsGuestPromptOpen(true);
      return;
    }

    router.push(`/workspace?prompt=${encodeURIComponent(prompt)}`);
  };

  const continueAsGuest = () => {
    setIsGuestPromptOpen(false);
    router.push(`/workspace?prompt=${encodeURIComponent(pendingPromptRef.current)}`);
  };

  const signInInstead = () => {
    setIsGuestPromptOpen(false);
    const nextUrl = `/workspace?prompt=${encodeURIComponent(pendingPromptRef.current)}`;
    router.push(`/login?returnUrl=${encodeURIComponent(nextUrl)}`);
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center relative overflow-hidden font-mono selection:bg-purple-500/30">



      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ duration: 0.5, ease: "circOut" }}
        className="w-full max-w-5xl px-8 relative z-10"
      >
        <div className="flex flex-col items-center mb-8 md:mb-16 gap-2">
          <h1 className="text-6xl md:text-9xl font-vt323 text-foreground tracking-wider select-none text-center leading-none">CNVS AI</h1>
          <p className="text-[10px] md:text-sm font-mono text-foreground/60 uppercase tracking-[0.2em] md:tracking-[0.3em] text-center">Reject generic, reject slop</p>
        </div>

        <form onSubmit={handleSubmit} className="w-full flex flex-col gap-2">

          {/* Label */}
          <div className="flex items-center gap-2 mb-2 ml-1">
            <span className="text-foreground/60 text-xs font-bold tracking-[0.2em] uppercase font-mono">Input Command</span>
          </div>

          {/* Input Field */}
          <div className="relative group">
            {/* Image Preview (Small, inside input) */}
            {attachment && (
              <div className="absolute left-4 top-1/2 -translate-y-1/2 z-20 group/preview">
                <img src={attachment} alt="attachment" className="h-10 w-10 rounded object-cover border border-[#a3a3a3]" />
                <button
                  type="button"
                  onClick={removeAttachment}
                  className="absolute -top-2 -right-2 bg-red-500 text-white rounded-full p-0.5 opacity-0 group-hover/preview:opacity-100 transition-opacity"
                >
                  <X className="w-3 h-3" />
                </button>
              </div>
            )}

            <input
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              placeholder="Describe your vision..."
              className={`w-full bg-transparent text-3xl md:text-7xl font-vt323 text-foreground placeholder:text-foreground/30 focus:outline-none py-4 pr-32 md:pr-60 tracking-tight ${attachment ? 'pl-20' : ''}`}
              autoFocus
              spellCheck={false}
            />

            {/* Execute & Attach Buttons - Floating Right */}
            <div className="absolute right-0 top-1/2 -translate-y-1/2 flex items-center gap-2 md:gap-4">
              {/* Paperclip */}
              <input
                type="file"
                ref={fileInputRef}
                className="hidden"
                accept="image/*"
                onChange={handleFileSelect}
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="p-2 text-foreground/40 hover:text-foreground transition-colors"
                title="Attach Reference Image"
              >
                <Paperclip className="w-6 h-6" />
              </button>

              <button
                type="submit"
                disabled={!prompt.trim() && !attachment}
                className="flex items-center gap-3 bg-foreground text-background border border-foreground/10 px-4 md:px-6 py-2 rounded-full transition-all duration-200 shadow-sm hover:shadow-md disabled:opacity-50 disabled:cursor-not-allowed group/btn"
              >
                <span className="hidden md:inline text-xs font-bold tracking-wider uppercase">Execute</span>
                <Zap className="w-4 h-4 fill-background group-hover/btn:scale-110 transition-transform" />
              </button>
            </div>
          </div>

          {/* Underline */}
          <div className="w-full h-[2px] bg-foreground/20 mt-2 origin-left scale-x-100 transition-transform duration-500 ease-out" />


        </form>
      </motion.div>

      <Dialog
        isOpen={isGuestPromptOpen}
        onClose={() => setIsGuestPromptOpen(false)}
        title="Continue without signing in?"
        message="You can keep going with your own Gemini key, or sign in and use the workspace normally."
        type="custom"
      >
        <div className="flex flex-col gap-3">
          <button
            type="button"
            onClick={continueAsGuest}
            className="w-full border border-foreground/15 bg-foreground text-background px-4 py-3 text-xs font-bold uppercase tracking-wider"
          >
            Continue anyway
          </button>
          <button
            type="button"
            onClick={signInInstead}
            className="w-full border border-foreground/15 px-4 py-3 text-xs font-bold uppercase tracking-wider"
          >
            Sign in
          </button>
        </div>
      </Dialog>

      {/* Corner Decoration */}
      <div className="absolute bottom-0 right-0 p-0 pointer-events-none">
        <div className="w-32 h-32 bg-foreground rounded-tl-full" />
      </div>
    </div >
  );
}
