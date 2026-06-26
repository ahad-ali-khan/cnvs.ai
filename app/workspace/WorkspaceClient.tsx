"use client";

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useSearchParams, useRouter } from "next/navigation";
import { useChat } from "@ai-sdk/react";
import { createClient } from "@/lib/supabase/client";
import { type User as SupabaseUser } from "@supabase/supabase-js";
// Remove Message import as it caused issues, use any for now
import { Maximize2, Loader2, Code as CodeIcon, Pencil, X, Check, MousePointer2, Send, Grid, Copy, Minimize2, Eye, Camera, Download, Terminal, Square, Sun, Moon, PanelLeftClose, PanelLeftOpen, Trash2, ChevronDown, Monitor, Tablet, Smartphone, Paperclip, Image as ImageIcon, Home, Globe, GitFork, Lock, Link as LinkIcon, Settings } from 'lucide-react';
import { Dialog, DialogType } from "@/components/ui/Dialog";
import { useTheme } from "../theme-provider";
import { codeToHtml } from 'shiki';
import { Canvas } from "./Canvas";
import { PreviewCard } from "./PreviewCard";
import { CommandPalette, CommandAction } from "./CommandPalette";
import { getConsoleScript, getMessageCode, getMessageReasoning, getMessageImages, extractTitleFromHtml, getMessageDescription } from "./utils";
import { useToast } from "@/components/ui/use-toast";
import type { Edge, Annotation, ConsoleLog, LogEntry } from "./types";
import { ComponentInspector } from "@/components/ComponentInspector";
import { SettingsDialog } from "@/components/SettingsDialog";
import { GEMINI_HELP_TEXT, readGeminiKey } from "@/lib/gemini";

const compressImage = (base64Str: string, maxWidth = 1200, quality = 0.9): Promise<string> => {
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

            // First compression pass - high quality
            const firstPass = canvas.toDataURL('image/jpeg', quality);

            // Second compression pass - further optimization
            const img2 = new Image();
            img2.src = firstPass;
            img2.onload = () => {
                const canvas2 = document.createElement('canvas');
                canvas2.width = width;
                canvas2.height = height;
                const ctx2 = canvas2.getContext('2d');
                ctx2?.drawImage(img2, 0, 0, width, height);

                // Second pass with slightly lower quality
                const finalImage = canvas2.toDataURL('image/jpeg', 0.85);

                // Compression logging removed for performance

                resolve(finalImage);
            };
        };
    });
};

// Markdown Renderer Component
// Markdown Renderer Component (Simplified: Strips Markdown Chars)
const MarkdownText = ({ content }: { content: string }) => {
    if (!content) return null;
    // Aggressively strip asterisks, hashtags, and underscores to enforce plain text
    const cleanContent = content.replace(/[*#_`]/g, '');
    return <span className="whitespace-pre-wrap opacity-90 leading-relaxed block">{cleanContent}</span>;
};

// Typing Effect Component for Chat (Simplified to prevent render loops)
const TypewriterText = ({ content, isStreaming }: { content: string, isStreaming: boolean }) => {
    // We removed the interval-based typing effect as it was causing "Maximum update depth exceeded" 
    // errors when combined with the rapid streaming updates from useChat.
    return <MarkdownText content={content} />;
};

const CopyButton = ({ text, className = "", position = 'right' }: { text: string, className?: string, position?: 'left' | 'right' }) => {
    const [isCopied, setIsCopied] = useState(false);
    const [isTouchDevice, setIsTouchDevice] = useState(false);

    useEffect(() => {
        const checkTouchDevice = () => {
            setIsTouchDevice(
                'ontouchstart' in window ||
                navigator.maxTouchPoints > 0 ||
                window.matchMedia('(hover: none)').matches
            );
        };
        checkTouchDevice();
    }, []);

    const handleCopy = async () => {
        try {
            // Modern clipboard API
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(text);
                setIsCopied(true);
                setTimeout(() => setIsCopied(false), 2000);
            } else {
                // Fallback for older browsers/mobile
                const textArea = document.createElement('textarea');
                textArea.value = text;
                textArea.style.position = 'fixed';
                textArea.style.left = '-999999px';
                textArea.style.top = '-999999px';
                document.body.appendChild(textArea);
                textArea.focus();
                textArea.select();

                try {
                    document.execCommand('copy');
                    setIsCopied(true);
                    setTimeout(() => setIsCopied(false), 2000);
                } catch (err) {
                    console.error('Fallback copy failed:', err);
                } finally {
                    document.body.removeChild(textArea);
                }
            }
        } catch (err) {
            console.error('Copy failed:', err);
        }
    };

    return (
        <button
            onClick={handleCopy}
            className={`absolute top-1.5 ${position === 'right' ? 'right-1.5' : 'left-1.5'} p-1.5 text-muted-foreground hover:text-foreground transition-all duration-200 ${isTouchDevice ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'} ${className}`}
            title="Copy"
        >
            {isCopied ? <Check className="w-3.5 h-3.5 text-green-500" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
    );
};

// Thumbnail Generation Helper
const generateThumbnail = async (code: string, projectId: string) => {
    try {
        // Thumbnail generation logging removed for performance

        // Create abort controller for timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 30000); // 30 second timeout

        try {
            // 1. Call screenshot API to get thumbnail
            const screenshotRes = await fetch('/api/screenshot', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    html: code,
                    width: 1920,
                    height: 1080,
                    type: 'thumbnail'
                }),
                signal: controller.signal
            });

            clearTimeout(timeoutId);

            if (!screenshotRes.ok) {
                const errorText = await screenshotRes.text();
                console.error('[THUMBNAIL] Screenshot API error:', screenshotRes.status, errorText);
                throw new Error(`Screenshot API failed: ${screenshotRes.status}`);
            }

            const screenshotData = await screenshotRes.json();


            if (!screenshotData.success || !screenshotData.image) {
                throw new Error('Screenshot generation failed: No image data returned');
            }



            // 2. Upload thumbnail
            const uploadRes = await fetch('/api/upload-thumbnail', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    projectId,
                    imageBase64: screenshotData.image
                })
            });

            if (!uploadRes.ok) {
                const errorData = await uploadRes.json();
                console.error('[THUMBNAIL] Upload failed:', uploadRes.status, errorData);
                throw new Error(`Thumbnail upload failed: ${errorData.error || uploadRes.statusText}`);
            }

            const uploadData = await uploadRes.json();


            if (uploadData.success) {

            } else {
                console.warn('[THUMBNAIL] Upload completed but success flag is false');
            }
        } catch (fetchErr: any) {
            clearTimeout(timeoutId);
            if (fetchErr.name === 'AbortError') {
                console.warn('[THUMBNAIL] ⏱️ Timeout: Screenshot took too long (design may have errors)');
            } else {
                throw fetchErr;
            }
        }
    } catch (err: any) {
        // Log error but don't block user flow
        if (err.message?.includes('Failed to fetch')) {
            console.warn('[THUMBNAIL] ⚠️ Skipped: Design may have rendering errors (Lenis, etc.)');
        } else {
            console.error('[THUMBNAIL] ❌ Generation failed:', err.message || err);
        }
    }
};


export default function WorkspaceClient() {
    const searchParams = useSearchParams();
    const initialPrompt = searchParams.get("prompt");
    const { theme, toggleTheme } = useTheme();
    const { toast } = useToast();

    // State & Refs moved up for useChat access
    const supabase = createClient();
    const router = useRouter();
    const [user, setUser] = useState<SupabaseUser | null | undefined>(undefined);
    const [projectId, setProjectId] = useState<string | null>(searchParams.get("project_id"));
    const projectIdRef = useRef(projectId);
    useEffect(() => { projectIdRef.current = projectId; }, [projectId]);

    // Community State
    const [isOwner, setIsOwner] = useState(!searchParams.get("project_id")); // Default true only for new projects
    const [isPublic, setIsPublic] = useState(false);
    const [isStatusMenuOpen, setIsStatusMenuOpen] = useState(false);
    const [projectDetails, setProjectDetails] = useState<any>(null);

    const abortControllerRef = useRef<AbortController | null>(null);
    const [dialogConfig, setDialogConfig] = useState<{
        isOpen: boolean;
        title: string;
        message?: string;
        type?: DialogType;
        confirmLabel?: string;
        cancelLabel?: string;
        onConfirm: (inputValue?: string) => void;
        variant?: 'defaut' | 'danger';
    }>({
        isOpen: false,
        title: '',
        onConfirm: () => { }
    });

    const [isSettingsOpen, setIsSettingsOpen] = useState(false);
    const [geminiKey, setGeminiKey] = useState("");
    const [isGuestPromptOpen, setIsGuestPromptOpen] = useState(false);
    const [guestModeAccepted, setGuestModeAccepted] = useState(false);
    const pendingSubmissionRef = useRef<{ content: any; role: 'user' } | null>(null);
    useEffect(() => {
        setGeminiKey(readGeminiKey());
    }, []);

    useEffect(() => {
        if (typeof window !== 'undefined') {
            setGuestModeAccepted(sessionStorage.getItem('cnvs_guest_mode_accepted') === 'true');
        }

        let isMounted = true;
        const syncUser = async () => {
            const { data: { user } } = await supabase.auth.getUser();
            if (isMounted) {
                setUser(user);
                if (user && !readGeminiKey()) {
                    setIsSettingsOpen(true);
                }
            }
        };

        syncUser();

        const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
            const nextUser = session?.user ?? null;
            setUser(nextUser);

            if (nextUser && !readGeminiKey()) {
                setIsSettingsOpen(true);
            }
        });

        return () => {
            isMounted = false;
            subscription.unsubscribe();
        };
    }, [supabase]);

    // Vercel AI SDK Hook
    const { messages, setMessages, status, stop } = useChat({
        onError: (err: Error) => {
            console.error('useChat Error:', err);
            // Check for Quota/Rate Limit
            if (err.message.includes('Quota exceeded') || err.message.includes('Resource exhausted') || err.message.includes('429') || err.message.includes('Failed after 3 attempts')) {
                toast("High Traffic: We're experiencing high demand on our AI models. Please give it a moment and try again.", "error");
                setLogs(prev => [...prev, { type: 'error', content: `Quota Error: ${err.message}`, timestamp: Date.now() }]);
                return;
            }

            setLogs(prev => [...prev, { type: 'error', content: `Chat Error: ${err.message}`, timestamp: Date.now() }]);

            toast("Failed to generate response. Please try again.", "error");
        },
        onFinish: async (message: any) => {
            // Chat finished logging removed for performance

            // Mark message as having code for preview button (mobile UX)
            const code = getMessageCode(message);
            if (code && code.trim().length > 0) {
                setShowPreviewButton(prev => new Set(prev).add(message.id));
            }

            // Play success sound
            const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3');
            audio.volume = 0.3;
            audio.play().catch(e => console.warn("Audio play failed", e));

            // PERSISTENCE
            await saveTurnToSupabase(message.content, getMessageCode(message), null, (message as any).reasoning);

            // THUMBNAIL GENERATION (Background, non-blocking)
            if (code && code.trim().length > 0 && projectIdRef.current) {
                // Prevent duplicate generation for same message
                if (lastThumbnailGenId.current === message.id) return;
                lastThumbnailGenId.current = message.id;

                // Generate thumbnail in background
                generateThumbnail(code, projectIdRef.current).catch(err => {
                    console.error('[THUMBNAIL] Background generation failed:', err);
                });
            }
        },
    }) as any;

    // Manual Submission State
    const [isManualLoading, setIsManualLoading] = useState(false);

    // Manual Fetch Submission (Bypass broken hook methods)
    // Manual Fetch Submission (Bypass broken hook methods)
    // Unified Persistence Logic
    // Unified Persistence Logic (Saves entire turn: User + Assistant)
    // Unified Persistence Logic (Saves entire turn: User + Assistant)
    const saveTurnToSupabase = async (assistantContent: any, assistantCode: string | null, userContent: any = null, assistantReasoning: string | null = null) => {
        const { data: { user } } = await supabase.auth.getUser();


        if (user) {
            let currentProjectId = projectIdRef.current;
            const htmlTitle = assistantCode ? extractTitleFromHtml(assistantCode) : null;

            // 1. Create/Update Project
            if (!currentProjectId) {
                let title = "New Generation";
                if (htmlTitle) title = htmlTitle;
                else if (initialPrompt) title = initialPrompt.length > 30 ? initialPrompt.substring(0, 30) + "..." : initialPrompt;
                else if (userContent) title = userContent.length > 30 ? userContent.substring(0, 30) + "..." : userContent;



                const { error: profileError } = await (supabase.from('profiles') as any).upsert({ id: user.id }, { onConflict: 'id', ignoreDuplicates: true });
                if (profileError) console.error("Persistence: Profile check failed", profileError);

                const { data: project, error: projError } = await (supabase.from('projects') as any)
                    .insert({ user_id: user.id, title, last_accessed_at: new Date().toISOString() })
                    .select().single();

                if (projError) console.error("Persistence: Project creation failed", projError);

                if (project) {
                    currentProjectId = project.id;
                    // setProjectId halted to prevent race condition with loadProject
                }
            } else {
                await (supabase.from('projects') as any).update({ last_accessed_at: new Date().toISOString() }).eq('id', currentProjectId);
            }

            // 2. Save User Message (if provided)
            if (currentProjectId && userContent) {
                const { error: userMsgError } = await (supabase.from('messages') as any).insert({
                    project_id: currentProjectId,
                    role: 'user',
                    content: userContent
                });
                if (userMsgError) console.error("Persistence: User message save failed", userMsgError);
            }

            // 3. Save Assistant Message & Generation
            if (currentProjectId) {
                // Pack reasoning into content JSON if present
                const contentPayload = assistantReasoning
                    ? { text: assistantContent, reasoning: assistantReasoning }
                    : assistantContent;

                const { data: msg, error: msgError } = await (supabase.from('messages') as any).insert({
                    project_id: currentProjectId,
                    role: 'assistant',
                    content: contentPayload
                }).select().single();

                if (msgError) console.error("Persistence: Assistant message save failed", msgError);

                if (msg && assistantCode) {
                    const { error: genError } = await (supabase.from('generations') as any).insert({
                        project_id: currentProjectId,
                        message_id: msg.id,
                        code: assistantCode,
                        version: 1
                    });
                    if (genError) console.error("Persistence: Generation save failed", genError);
                }
            }

            // Update State & URL ONLY after everything is saved to avoid race condition with loadProject
            if (!projectIdRef.current && currentProjectId) {
                setProjectId(currentProjectId);
                const newUrl = new URL(window.location.href);
                newUrl.searchParams.set('project_id', currentProjectId);
                newUrl.searchParams.delete('prompt');
                window.history.replaceState({}, '', newUrl.toString());
            }
        }
    };

    const performSubmission = async (content: any, role: 'user' = 'user') => {
        if (isManualLoading) return;

        // Setup AbortController
        if (abortControllerRef.current) abortControllerRef.current.abort();
        abortControllerRef.current = new AbortController();

        setIsManualLoading(true);

        // Parse content (could be string or array)
        let textContent = '';
        const attachments: any[] = [];

        if (Array.isArray(content)) {
            content.forEach(c => {
                if (c.type === 'text') textContent += c.text;
                if (c.type === 'image') {
                    attachments.push({
                        url: c.image,
                        name: 'image.png',
                        contentType: 'image/png'
                    });
                }
            });
        } else {
            textContent = typeof content === 'string' ? content : JSON.stringify(content);
        }

        // Standardize to CoreMessage Content Array
        const standardContent: any[] = [{ type: 'text', text: textContent }];

        // Add Images
        attachments.forEach(att => {
            standardContent.push({
                type: 'image',
                image: att.url
            });
        });

        const userMsgId = Date.now().toString();
        const userMsg = {
            id: userMsgId,
            role: role,
            content: standardContent,
            createdAt: new Date()
        };

        const currentGeminiKey = readGeminiKey() || geminiKey;
        if (!currentGeminiKey.trim()) {
            pendingSubmissionRef.current = { content, role };
            setIsSettingsOpen(true);
            toast(GEMINI_HELP_TEXT, "error");
            setIsManualLoading(false);
            abortControllerRef.current = null;
            return;
        }

        setMessages((prev: any[]) => [...prev, userMsg]);

        try {
            const newHistory = [...messages, userMsg];

            const apiMessages = newHistory.map(m => ({
                role: m.role,
                content: m.content
            }));

            const response = await fetch('/api/chat', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({
                    messages: apiMessages,
                    data: {
                        geminiApiKey: currentGeminiKey,
                    }
                }),
                signal: abortControllerRef.current.signal
            });

            if (!response.ok) {
                const errorText = await response.text().catch(() => '');
                let errorData: { error?: string } = {};

                try {
                    errorData = errorText ? JSON.parse(errorText) : {};
                } catch {
                    errorData = {};
                }

                console.error("API Error:", response.status, errorData, errorText);

                const fallback = errorText.trim() || `Request failed with status ${response.status}`;
                throw new Error(errorData.error || fallback);
            }

            if (!response.body) throw new Error("No response body");

            const assistantMsgId = (Date.now() + 1).toString();
            const usedModel = response.headers.get('X-Model-Used') as 'architect' | 'editor' | null;

            setMessages((prev: any[]) => [...prev, {
                id: assistantMsgId,
                role: 'assistant',
                content: '',
                reasoning: '',
                model: usedModel,
                createdAt: new Date()
            }]);

            const reader = response.body.getReader();
            const decoder = new TextDecoder();
            let done = false;
            let accumulatedContent = '';
            let accumulatedReasoning = '';

            while (!done) {
                const { value, done: doneReading } = await reader.read();
                done = doneReading;
                const chunkValue = decoder.decode(value, { stream: true });

                const lines = chunkValue.split('\n');
                for (const line of lines) {
                    if (line.startsWith('data: ')) {
                        const jsonStr = line.substring(6).trim();
                        if (jsonStr === '[DONE]') continue;

                        try {
                            const data = JSON.parse(jsonStr);

                            if (data.type === 'text-delta') {
                                accumulatedContent += data.delta;
                                setMessages((prev: any[]) => prev.map((m: any) =>
                                    m.id === assistantMsgId
                                        ? { ...m, content: accumulatedContent, reasoning: accumulatedReasoning }
                                        : m
                                ));
                            }

                            if (data.type === 'reasoning' || data.type === 'reasoning-delta' || data.type === 'reasoning_delta') {
                                const delta = data.textDelta || data.delta || data.text || '';
                                accumulatedReasoning += delta;
                                setMessages((prev: any[]) => prev.map((m: any) =>
                                    m.id === assistantMsgId
                                        ? { ...m, content: accumulatedContent, reasoning: accumulatedReasoning }
                                        : m
                                ));
                            }

                            if (data.type === 'error') {
                                const rawError = data.error || data.errorText;
                                const errorMessage = rawError
                                    ? (typeof rawError === 'object' ? JSON.stringify(rawError) : String(rawError))
                                    : 'Generation failed (Unknown Error)';

                                console.error("Stream Error:", errorMessage, data);

                                if (errorMessage.includes('Resource exhausted') || errorMessage.includes('429') || errorMessage.includes('Quota exceeded') || errorMessage.includes('Failed after 3 attempts')) {
                                    toast("High Traffic: We're experiencing high demand on our AI models. Please give it a moment and try again.", "error");
                                } else {
                                    toast(`Generation Failed: ${errorMessage.substring(0, 100)}${errorMessage.length > 100 ? '...' : ''}`, "error");
                                }

                                let displayError = `**Error:** ${errorMessage}\n\nPlease try again.`;
                                if (errorMessage.includes('Resource exhausted') || errorMessage.includes('429') || errorMessage.includes('Quota exceeded') || errorMessage.includes('Failed after 3 attempts')) {
                                    displayError = "**High Traffic:** We're experiencing high demand on our AI models. Please give it a moment and try again.";
                                }

                                setMessages((prev: any[]) => prev.map((m: any) =>
                                    m.id === assistantMsgId
                                        ? { ...m, content: displayError }
                                        : m
                                ));
                                return;
                            }

                        } catch (e) {
                        }
                    } else if (line.startsWith('0:')) {
                        try {
                            const text = JSON.parse(line.substring(2));
                            accumulatedContent += text;
                            setMessages((prev: any[]) => prev.map((m: any) =>
                                m.id === assistantMsgId ? { ...m, content: accumulatedContent } : m
                            ));
                        } catch (e) { }
                    }
                }
            }

            await saveTurnToSupabase(accumulatedContent, getMessageCode({ content: accumulatedContent }), standardContent, accumulatedReasoning);

            const code = getMessageCode({ content: accumulatedContent });
            if (code && code.trim().length > 0) {
                setShowPreviewButton(prev => new Set(prev).add(assistantMsgId));
            }

            const audio = new Audio('https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3');
            audio.volume = 0.3;
            audio.play().catch(e => console.warn("Audio play failed", e));

        } catch (error: any) {
            if (error.name === 'AbortError') {
                setLogs(prev => [...prev, { type: 'log', content: 'Generation stopped by user', timestamp: Date.now() }]);
            } else {
                setLogs(prev => [...prev, { type: 'error', content: `Manual Error: ${error}`, timestamp: Date.now() }]);
            }
        } finally {
            setIsManualLoading(false);
            abortControllerRef.current = null;
        }
    };

    const submitMessageManual = async (content: any, role: 'user' = 'user') => {
        if (user === undefined) return; // Wait for auth resolution
        if (!user && !guestModeAccepted) {
            pendingSubmissionRef.current = { content, role };
            setIsGuestPromptOpen(true);
            return;
        }

        await performSubmission(content, role);
    };

    const continueAsGuest = async () => {
        setGuestModeAccepted(true);
        if (typeof window !== 'undefined') {
            sessionStorage.setItem('cnvs_guest_mode_accepted', 'true');
        }

        setIsGuestPromptOpen(false);

        const pending = pendingSubmissionRef.current;
        if (pending) {
            pendingSubmissionRef.current = null;
            await performSubmission(pending.content, pending.role);
        }
    };

    const signInInstead = () => {
        setIsGuestPromptOpen(false);
        const returnUrl = `/workspace${window.location.search || ''}`;
        router.push(`/login?returnUrl=${encodeURIComponent(returnUrl)}`);
    };


    const handleFixErrors = (errorLogs: ConsoleLog[]) => {
        const errors = errorLogs.filter(l => l.level === 'error').map(l => l.message).join('\n');
        const codeContext = generatedCode ? `\n\nCurrent Code:\n\`\`\`html\n${generatedCode}\n\`\`\`` : '';
        const prompt = `Fix the console errors.\n\n<HIDDEN_CONTEXT>\nI encountered the following errors in the console. Please analyse the code and fix them:\n\nErrors:\n${errors}${codeContext}\n</HIDDEN_CONTEXT>`;
        submitMessageManual(prompt);

        // Auto-switch to chat on mobile after autofix
        if (isMobile) {
            handleViewSwitch('chat');
        }
    };

    const isLoading = status === 'streaming' || status === 'submitted' || isManualLoading;

    // State
    const [input, setInput] = useState("");
    const [generationLogs, setGenerationLogs] = useState<Record<string, ConsoleLog[]>>({});
    const [logs, setLogs] = useState<LogEntry[]>([]);
    const [isConsoleOpen, setIsConsoleOpen] = useState(false);
    const [isSidebarOpen, setIsSidebarOpen] = useState(true);
    const [viewport, setViewport] = useState<'desktop' | 'tablet' | 'mobile'>('desktop');
    const [isFullscreen, setIsFullscreen] = useState(false);

    // Mobile Responsive State
    const [activeView, setActiveView] = useState<'chat' | 'preview' | 'canvas'>('chat');
    const [isMobile, setIsMobile] = useState(false);
    const [showPreviewButton, setShowPreviewButton] = useState<Set<string>>(new Set());
    const canManagePublishing = Boolean(user && isOwner);

    // Detect mobile/tablet breakpoint
    useEffect(() => {
        const mediaQuery = window.matchMedia('(max-width: 1023px)');
        const updateMobile = (e: MediaQueryList | MediaQueryListEvent) => {
            setIsMobile(e.matches);
            // On desktop, always show preview/canvas (not chat-only)
            if (!e.matches && activeView === 'chat') {
                // Don't force switch, just let desktop layout show both
            }
        };
        updateMobile(mediaQuery);
        mediaQuery.addEventListener('change', updateMobile);
        return () => mediaQuery.removeEventListener('change', updateMobile);
    }, [activeView]);

    // View switching handler with auto-navigation
    const handleViewSwitch = (view: 'chat' | 'preview' | 'canvas') => {
        setActiveView(view);
        // If switching to preview and there's a focused generation, keep it
        // If switching to canvas, unfocus
        if (view === 'canvas') {
            setFocusedId(null);
        } else if (view === 'preview' && !focusedId && generations.length > 0) {
            setFocusedId(generations[generations.length - 1].id);
        }
    };

    const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
    const [stoppedMessageIds, setStoppedMessageIds] = useState<Set<string>>(new Set());
    const [attachments, setAttachments] = useState<string[]>([]);
    const [expandedImage, setExpandedImage] = useState<string | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Canvas State
    const [focusedId, setFocusedId] = useState<string | null>(null);
    const [edges, setEdges] = useState<Edge[]>([]);
    const pendingParentId = useRef<string | null>(null);
    const pendingAnnotations = useRef<Annotation[]>([]);

    // Derive Generations from Messages
    const generations = useMemo(() => {
        const assistantMessages = messages.filter((m: any) => m.role === 'assistant');
        return assistantMessages
            .map((m: any, i: number) => {
                const code = getMessageCode(m);
                const isIsLast = i === assistantMessages.length - 1;
                const isGenerating = isIsLast && (status === 'streaming' || isManualLoading);

                return {
                    id: m.id,
                    code: code,
                    timestamp: (m as any).createdAt ? new Date((m as any).createdAt).getTime() : Date.now(),
                    status: (isGenerating ? 'generating' : 'complete') as 'generating' | 'complete',
                    logs: [] as ConsoleLog[]
                };
            })
            // Only keep ones with actual code or if it's generating
            .filter((g: any) => g.code.trim().length > 0 || g.status === 'generating');
    }, [messages, status, isManualLoading]);

    // Handle Edge Creation
    // We detect when a new generation appears. If we have a pending parent, we link them.
    useEffect(() => {
        if (generations.length > 0 && pendingParentId.current) {
            const latestGen = generations[generations.length - 1];
            // Check if this generation is already linked (to avoid duplicates)
            const exists = edges.some(e => e.toId === latestGen.id);
            if (!exists) {
                const newEdge: Edge = {
                    id: `edge-${Date.now()}`,
                    fromId: pendingParentId.current,
                    toId: latestGen.id,
                    annotations: [...pendingAnnotations.current]
                };
                setEdges(prev => [...prev, newEdge]);
                // Clear pending state after linking
                pendingParentId.current = null;
                pendingAnnotations.current = [];
            }
        }
    }, [generations.length, edges]);

    // Message Listener for Console Logs
    useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data?.type === 'CONSOLE_LOG') {
                const { generationId, level, message, timestamp } = event.data;
                // We can't directly update `generations` because it's a MEMOIZED value derived from `messages`.
                // We need a separate state for logs mapping?
                // OR we can update `logs` state which is `LogEntry[]`? 
                // Wait, `logs` state currently stores global logs.
                // We want per-generation logs.
                // If `generations` is derived from `messages`, we cannot "set" it.
                // We should maintain `generationLogs` state: Record<string, ConsoleLog[]>.
                setGenerationLogs(prev => ({
                    ...prev,
                    [generationId]: [...(prev[generationId] || []), { level, message, timestamp }]
                }));
            }
        };

        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, []);

    const handleAutoCapture = async (genId: string, blob: Blob) => {
        if (!projectIdRef.current) return;

        // Race Condition Guard: Only update preview if this is the latest generation
        const latestGen = generations[generations.length - 1];
        if (!latestGen || latestGen.id !== genId) {

            return;
        }

        try {
            const { data: { user } } = await supabase.auth.getUser();
            if (!user) return;

            const path = `${user.id}/${projectIdRef.current}_${Date.now()}.png`;

            // 1. Upload
            const { error: uploadError } = await supabase.storage
                .from('project-previews')
                .upload(path, blob, { upsert: true, contentType: 'image/png' });

            if (uploadError) throw uploadError;

            // 2. Get Public URL
            const { data: { publicUrl } } = supabase.storage
                .from('project-previews')
                .getPublicUrl(path);

            // 3. Update Project
            await (supabase.from('projects') as any).update({ preview_url: publicUrl }).eq('id', projectIdRef.current);


        } catch (error) {
            console.error("Auto-capture failed:", error);
        }
    };

    const handleAnnotationSubmit = (parentId: string, annotations: Annotation[]) => {
        if (annotations.length === 0) return;

        pendingParentId.current = parentId;
        pendingAnnotations.current = annotations;

        // Construct Prompt
        const promptLines = ["CONTEXT: User is modifying the previous design based on specific element annotations.", "Changes requested:"];
        annotations.forEach((ann, i) => {
            promptLines.push(`${i + 1}. Element <${ann.tagName}> (selector: "${ann.selector}"): ${ann.text}`);
        });
        promptLines.push("\nIMPORTANT: You must return the COMPLETE updated HTML file. Do not return partial snippets.");

        // Append current code context so the model knows what to edit
        if (generatedCode) {
            promptLines.push(`\n\nCURRENT CODE:\n\`\`\`html\n${generatedCode}\n\`\`\``);
        }

        submitMessageManual(promptLines.join('\n'));

        // Auto-switch to chat on mobile after annotation
        if (isMobile) {
            handleViewSwitch('chat');
        }
    };

    // Derived active code
    const focusedGeneration = generations.find((g: any) => g.id === focusedId);
    const generatedCode = focusedGeneration ? focusedGeneration.code : "";

    // Auto-focus new generations
    const prevGenCount = useRef(0);
    useEffect(() => {
        if (generations.length > prevGenCount.current) {
            // New generation added!
            const latest = generations[generations.length - 1];
            setFocusedId(latest.id);
        }
        prevGenCount.current = generations.length;
    }, [generations.length]);

    // Refs
    const messagesEndRef = useRef<HTMLDivElement>(null);
    const consoleEndRef = useRef<HTMLDivElement>(null);
    const hasSentInitialPrompt = useRef<boolean>(false);

    // State Handlers (Supabase/Router moved up)


    // Load Project Data
    useEffect(() => {
        if (!projectId) return;

        const loadProject = async () => {

            const { data: messagesData, error } = await supabase
                .from('messages')
                .select('*')
                .eq('project_id', projectId)
                .order('created_at', { ascending: true });

            // Fetch Project Details (Owner, Public Status)
            const { data: projectData } = await (supabase.from('projects') as any)
                .select('*')
                .eq('id', projectId)
                .single();

            if (projectData) {
                setProjectDetails(projectData);
                setIsPublic(projectData.is_public);

                const { data: { user } } = await supabase.auth.getUser();
                if (user) {
                    setIsOwner(user.id === projectData.user_id);
                    // Increment View Count if not owner and project is public (only once per load)
                    if (user.id !== projectData.user_id && projectData.is_public) {
                        // Use a unique key to track if we've already incremented for this project
                        const viewKey = `view_counted_${projectId}`;
                        if (!sessionStorage.getItem(viewKey)) {
                            sessionStorage.setItem(viewKey, 'true');
                            await (supabase.rpc as any)('increment_view_count', { project_id: projectId });
                        }
                    }
                } else {
                    setIsOwner(false);
                }
            }

            if (error) {
                console.error("Error loading messages:", error);
                return;
            }

            if (messagesData) {

                // Convert Supabase messages to Vercel SDK format
                const formattedMessages = (messagesData as any[]).map(msg => ({
                    id: msg.id,
                    role: msg.role,
                    content: (msg.content && typeof msg.content === 'object' && !Array.isArray(msg.content) && (msg.content as any).text)
                        ? (msg.content as any).text
                        : msg.content,
                    reasoning: (msg.content && typeof msg.content === 'object' && !Array.isArray(msg.content) && (msg.content as any).reasoning)
                        ? (msg.content as any).reasoning
                        : '',
                    createdAt: new Date(msg.created_at)
                }));
                setMessages(formattedMessages);
            }
        };

        loadProject();

        if (projectId) {
            // Subscribe to realtime updates for view_count and remix_count
            const subscription = supabase
                .channel(`project:${projectId}`)
                .on(
                    'postgres_changes',
                    {
                        event: 'UPDATE',
                        schema: 'public',
                        table: 'projects',
                        filter: `id=eq.${projectId}`
                    },
                    (payload: any) => {
                        // Update projectDetails with new counts
                        if (payload.new) {
                            setProjectDetails((prev: any) => ({
                                ...prev,
                                view_count: payload.new.view_count,
                                remix_count: payload.new.remix_count
                            }));
                        }
                    }
                )
                .subscribe();

            return () => {
                subscription.unsubscribe();
            };
        }
    }, [projectId]);

    // Check and Generate Thumbnail for Existing Projects
    // REMOVED: Redundant and causes excessive generation on load/remount.
    // We rely on useChat's onFinish to generate thumbnails for new content.
    const lastThumbnailGenId = useRef<string | null>(null);


    // Initial Load & Auto-Send
    useEffect(() => {
        if (user === undefined) return; // Wait for auth resolution

        setGeminiKey(readGeminiKey());

        const landingImage = localStorage.getItem('cnt_landing_p_attachment');
        if (landingImage) {
            localStorage.removeItem('cnt_landing_p_attachment');
            // Only set attachment state if we are NOT auto-sending.
            // If auto-sending, the image is passed directly to submitMessageManual below,
            // so we don't want it lingering in the input box.
            if (!initialPrompt) {
                setAttachments([landingImage]);
            }
        }

        // Only auto-send if we haven't already
        if (initialPrompt && messages.length === 0 && !hasSentInitialPrompt.current) {
            hasSentInitialPrompt.current = true;
            if (landingImage) {
                // Multimodal Auto-Send
                void submitMessageManual([
                    { type: 'text', text: initialPrompt },
                    { type: 'image', image: landingImage }
                ]);
            } else {
                // Text Only Auto-Send
                void submitMessageManual(initialPrompt);
            }
        }
    }, [initialPrompt, user, messages.length]);

    // Community Actions
    const handleTogglePublic = async () => {
        if (!projectId || !isOwner) return;

        setDialogConfig({
            isOpen: true,
            title: isPublic ? 'Make Project Private?' : 'Publish Project?',
            message: isPublic
                ? 'This will hide your project from the community. Direct links will no longer work for others.'
                : 'This will make your project visible to the entire community in the Templates section.',
            type: 'confirm',
            confirmLabel: isPublic ? 'Make Private' : 'Publish',
            onConfirm: async () => {
                const newStatus = !isPublic;
                setIsPublic(newStatus); // Optimistic

                const { error } = await (supabase.from('projects') as any).update({ is_public: newStatus }).eq('id', projectId);

                if (error) {
                    console.error("Failed to toggle public status:", error);
                    setIsPublic(!newStatus); // Revert
                    alert("Failed to update project status. Please ensure database migration 0001_community_features.sql has been applied.");
                }
            }
        });
    };

    const handleRemix = async () => {
        if (!projectId || !projectDetails) return;

        const { data: { user } } = await supabase.auth.getUser();
        if (!user) {
            // Redirect to login with return URL
            const returnUrl = encodeURIComponent(window.location.pathname + window.location.search);
            router.push(`/login?returnUrl=${returnUrl}`);
            return;
        }

        // Create Copy
        const { data: newProject, error } = await (supabase.from('projects') as any).insert({
            user_id: user.id,
            title: `${projectDetails.title} (Remix)`,
            forked_from: projectId,
            last_accessed_at: new Date().toISOString(),
            author_email: user.email
        }).select().single();

        if (error) {
            console.error("Remix failed:", error);
            return;
        }

        // Increment Remix Count on Original
        // Note: Actual content copy is skipped for MVP as requested "remixing... makes a copy". 
        // We really should copy the content. Since we have local state, we can use it?
        // But the user might be an observer.
        // Let's copy the messages by reading them from DB (since public).

        // Fetch original messages
        const { data: originalMessages } = await supabase.from('messages').select('*').eq('project_id', projectId);

        if (originalMessages) {
            // Insert messages and capture the new message IDs
            const newMessages = (originalMessages as any[]).map(m => ({
                project_id: newProject.id,
                role: m.role,
                content: m.content,
            }));
            const { data: insertedMessages } = await (supabase.from('messages') as any).insert(newMessages).select();

            // Fetch original generations
            const { data: originalGenerations } = await supabase.from('generations').select('*').eq('project_id', projectId);

            if (originalGenerations && insertedMessages) {
                // Create a mapping of old message IDs to new message IDs
                const messageIdMap = new Map();
                originalMessages.forEach((oldMsg: any, index: number) => {
                    if (insertedMessages[index]) {
                        messageIdMap.set(oldMsg.id, insertedMessages[index].id);
                    }
                });

                // Copy generations with updated message_id references
                const newGenerations = originalGenerations.map((gen: any) => ({
                    project_id: newProject.id,
                    message_id: messageIdMap.get(gen.message_id) || insertedMessages[0]?.id, // Fallback to first message
                    code: gen.code,
                    version: gen.version,
                }));

                await (supabase.from('generations') as any).insert(newGenerations);
            }
        }

        // Copy preview URL from original project
        if (projectDetails.preview_url) {
            await (supabase.from('projects') as any)
                .update({ preview_url: projectDetails.preview_url })
                .eq('id', newProject.id);
        }

        // Increment remix count on original project
        await (supabase.rpc as any)('increment_remix_count', { project_id: projectId });

        // Redirect
        window.location.href = `/workspace?project_id=${newProject.id}`;
    };

    // Navigation Guard (Browser Close / Refresh)

    // Navigation Guard (Browser Close / Refresh)
    useEffect(() => {
        const handleBeforeUnload = (e: BeforeUnloadEvent) => {
            if (status === 'streaming' || isManualLoading) {
                e.preventDefault();
                e.returnValue = ''; // Trigger browser confirmation
            }
        };
        window.addEventListener('beforeunload', handleBeforeUnload);
        return () => window.removeEventListener('beforeunload', handleBeforeUnload);
    }, [status, isManualLoading]);

    // Scroll chat with smart detection
    const [isAtBottom, setIsAtBottom] = useState(true);
    const scrollContainerRef = useRef<HTMLDivElement>(null);

    const handleScroll = () => {
        if (!scrollContainerRef.current) return;
        const { scrollTop, scrollHeight, clientHeight } = scrollContainerRef.current;
        const isBottom = scrollHeight - scrollTop - clientHeight < 50;
        setIsAtBottom(isBottom);
    };

    useEffect(() => {
        if (isAtBottom) {
            messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [messages, isAtBottom]);

    // Keyboard Shortcuts & Actions
    const actions: CommandAction[] = [
        {
            id: 'toggle-sidebar',
            label: isSidebarOpen ? 'Close Sidebar' : 'Open Sidebar',
            icon: isSidebarOpen ? PanelLeftClose : PanelLeftOpen,
            shortcut: 'ESC', // Also works via ESC logic below
            group: 'View',
            action: () => setIsSidebarOpen(!isSidebarOpen)
        },
        {
            id: 'toggle-fullscreen',
            label: isFullscreen ? 'Exit Fullscreen' : 'Enter Fullscreen',
            icon: isFullscreen ? Minimize2 : Maximize2,
            shortcut: 'F',
            group: 'View',
            action: () => setIsFullscreen(!isFullscreen)
        },
        {
            id: 'reset-view',
            label: 'Reset View',
            icon: Grid,
            group: 'View',
            action: () => {
                // This would be handled by Canvas, but for now we can unset focus
                setFocusedId(null);
            }
        },
        {
            id: 'toggle-console',
            label: isConsoleOpen ? 'Close Console' : 'Open Console',
            icon: Terminal,
            group: 'View',
            action: () => setIsConsoleOpen(!isConsoleOpen)
        }
    ];

    // Global Keyboard Listeners
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            // Cmd+K to toggle Palette
            if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
                e.preventDefault();
                setIsCommandPaletteOpen(prev => !prev);
            }

            // Esc to close things
            if (e.key === 'Escape') {
                if (isCommandPaletteOpen) {
                    setIsCommandPaletteOpen(false);
                    return;
                }
                if (isFullscreen) {
                    setIsFullscreen(false);
                    return;
                }
                if (isSidebarOpen && !focusedId) {
                    // Only close sidebar if we are in canvas mode? 
                    // Actually standard behavior is usually just close modal/popups. 
                    // Let's stick to palette/fullscreen for now.
                }
            }

            // F for Fullscreen
            if (e.key === 'f' && !['INPUT', 'TEXTAREA'].includes((e.target as HTMLElement).tagName)) {
                if (focusedId) { // Only toggle if focused
                    e.preventDefault();
                    setIsFullscreen(prev => !prev);
                }
            }

            // Cmd+Enter to Submit
            if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
                const form = document.querySelector('form');
                if (form) form.requestSubmit();
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [isCommandPaletteOpen, isFullscreen, focusedId, isSidebarOpen]);

    // Stop Handler
    const handleStop = (e: React.MouseEvent) => {
        e.preventDefault();
        e.stopPropagation();
        stop();

        // Mark the current last message as stopped
        const lastMsg = messages[messages.length - 1];
        if (lastMsg && lastMsg.role === 'assistant') {
            setStoppedMessageIds(prev => new Set(prev).add(lastMsg.id));
        }
    };

    // Scroll console
    useEffect(() => {
        if (isConsoleOpen) {
            consoleEndRef.current?.scrollIntoView({ behavior: "smooth" });
        }
    }, [logs, isConsoleOpen]);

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

                // 2. Auto-Compress (Always convert to JPG and resize if large)
                try {
                    let finalImage = await compressImage(base64);

                    // 3. Limit to Single Attachment
                    setAttachments([finalImage]);
                } catch (err) {
                    setAttachments([base64]); // Fallback
                }
            };
            reader.readAsDataURL(file);
            // Reset input so same file can be selected again if needed
            e.target.value = '';
        }
    };

    const removeAttachment = (index: number) => {
        setAttachments(prev => prev.filter((_, i) => i !== index));
    };

    const handleFormSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        if (!isOwner) return;
        if (!input.trim() && attachments.length === 0) return;

        if (attachments.length > 0) {
            // Multimodal Request
            submitMessageManual([
                { type: 'text', text: input },
                ...attachments.map(a => ({ type: 'image', image: a }))
            ]);
        } else {
            // Text Only
            submitMessageManual(input);
        }

        setInput("");
        setAttachments([]);
    };

    return (
        <div className="flex h-screen bg-[#e5e5e5] dark:bg-[#09090b] text-[#262626] dark:text-gray-300 font-mono overflow-hidden relative selection:bg-purple-500/30">
            {/* Grid Background (Light Mode) */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.10] block dark:hidden"
                style={{
                    backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            />
            {/* Grid Background (Dark Mode) */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.05] hidden dark:block"
                style={{
                    backgroundImage: 'linear-gradient(#fff 1px, transparent 1px), linear-gradient(90deg, #fff 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            />
            {/* Vignette */}
            <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,transparent_0%,#e5e5e5_100%)] dark:bg-[radial-gradient(circle_at_center,transparent_0%,#09090b_100%)] pointer-events-none opacity-60" />

            <CommandPalette
                isOpen={isCommandPaletteOpen}
                onClose={() => setIsCommandPaletteOpen(false)}
                actions={actions}
            />

            {/* Mobile Navigation Bar (Top) */}
            {isMobile && (
                <div className={`fixed top-0 left-0 right-0 z-50 h-14 border-b flex items-center justify-between gap-2 px-4 backdrop-blur-md ${theme === 'dark' ? 'bg-black/80 border-white/10' : 'bg-white/80 border-gray-200'}`}>
                    {/* View Tabs (Icon Only) */}
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => handleViewSwitch('chat')}
                            className={`p-2 rounded-lg transition-all ${activeView === 'chat'
                                ? theme === 'dark'
                                    ? 'bg-white/10 text-white border border-white/20'
                                    : 'bg-gray-100 text-black border border-gray-300'
                                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                }`}
                            title="Chat"
                        >
                            <Send className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => handleViewSwitch('preview')}
                            className={`p-2 rounded-lg transition-all ${activeView === 'preview'
                                ? theme === 'dark'
                                    ? 'bg-white/10 text-white border border-white/20'
                                    : 'bg-gray-100 text-black border border-gray-300'
                                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                }`}
                            title="Preview"
                        >
                            <Eye className="w-4 h-4" />
                        </button>
                        <button
                            onClick={() => handleViewSwitch('canvas')}
                            className={`p-2 rounded-lg transition-all ${activeView === 'canvas'
                                ? theme === 'dark'
                                    ? 'bg-white/10 text-white border border-white/20'
                                    : 'bg-gray-100 text-black border border-gray-300'
                                : 'text-gray-500 hover:text-gray-700 dark:hover:text-gray-300'
                                }`}
                            title="Canvas"
                        >
                            <Grid className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => setIsSettingsOpen(true)}
                            className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                            title="Settings"
                        >
                            <Settings className="w-4 h-4" />
                        </button>
                        {/* Viewport buttons when in preview mode */}
                        {activeView === 'preview' && (
                            <div className="flex bg-muted rounded-lg p-0.5 border border-border">
                                <button
                                    onClick={() => setViewport('mobile')}
                                    className={`p-1.5 rounded transition-colors ${viewport === 'mobile' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                    title="Mobile View"
                                >
                                    <Smartphone className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => setViewport('tablet')}
                                    className={`p-1.5 rounded transition-colors ${viewport === 'tablet' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                    title="Tablet View"
                                >
                                    <Tablet className="w-3.5 h-3.5" />
                                </button>
                                <button
                                    onClick={() => setViewport('desktop')}
                                    className={`p-1.5 rounded transition-colors ${viewport === 'desktop' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                    title="Desktop View"
                                >
                                    <Monitor className="w-3.5 h-3.5" />
                                </button>
                            </div>
                        )}

                        {/* Public/Private Status Toggle - Same as workspace header */}
                        {canManagePublishing ? (
                            <div className="relative">
                                <button
                                    onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)}
                                    className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400 hover:text-white' : 'hover:bg-gray-100 text-gray-600 hover:text-black'} ${isPublic ? 'text-green-500' : ''}`}
                                    title={isPublic ? "Public" : "Private"}
                                >
                                    {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                                </button>

                                {/* Status Menu Dropdown */}
                                {isStatusMenuOpen && (
                                    <>
                                        <div className="fixed inset-0 z-40" onClick={() => setIsStatusMenuOpen(false)} />
                                        <div className={`absolute right-0 top-full mt-2 w-48 z-50 rounded-lg shadow-lg border overflow-hidden ${theme === 'dark' ? 'bg-[#1a1a1a] border-white/10' : 'bg-white border-gray-200'}`}>
                                            <button
                                                onClick={async () => {
                                                    await handleTogglePublic();
                                                    setIsStatusMenuOpen(false);
                                                }}
                                                className="w-full px-4 py-2 text-[10px] uppercase tracking-wider font-bold flex items-center gap-2 hover:bg-foreground/5 transition-colors text-left text-foreground/70"
                                            >
                                                {isPublic ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                                                Make {isPublic ? "Private" : "Public"}
                                            </button>
                                            {isPublic && (
                                                <button
                                                    onClick={() => {
                                                        // Fallback for mobile devices where navigator.clipboard might not be available
                                                        const copyToClipboard = (text: string) => {
                                                            if (navigator.clipboard && navigator.clipboard.writeText) {
                                                                navigator.clipboard.writeText(text);
                                                            } else {
                                                                // Fallback for older browsers/mobile
                                                                const textarea = document.createElement('textarea');
                                                                textarea.value = text;
                                                                textarea.style.position = 'fixed';
                                                                textarea.style.opacity = '0';
                                                                document.body.appendChild(textarea);
                                                                textarea.select();
                                                                try {
                                                                    document.execCommand('copy');
                                                                } catch (err) {
                                                                    console.error('Failed to copy:', err);
                                                                }
                                                                document.body.removeChild(textarea);
                                                            }
                                                        };

                                                        copyToClipboard(window.location.href);
                                                        setIsStatusMenuOpen(false);
                                                        toast("Template URL has been copied to clipboard.", "success");
                                                    }}
                                                    className="px-4 py-2 text-[10px] uppercase tracking-wider font-bold flex items-center gap-2 hover:bg-foreground/5 transition-colors text-left text-foreground/70"
                                                >
                                                    <LinkIcon className="w-3 h-3" />
                                                    Copy Template URL
                                                </button>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div
                                className={`p-2 rounded-lg transition-colors text-blue-500 opacity-70 cursor-help`}
                                title="Read Only Mode"
                            >
                                <Lock className="w-4 h-4" />
                            </div>
                        )}
                        {/* Mobile Additional Actions (Compact Group) */}
                        {isMobile && (
                            <div className="flex items-center gap-0.5 border-l pl-1 ml-1 border-border/50">
                                {/* Home button */}
                                <Link
                                    href="/"
                                    className={`p-1.5 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                                    title="Home"
                                >
                                    <Home className="w-4 h-4" />
                                </Link>

                                {/* Theme toggle */}
                                <button
                                    onClick={toggleTheme}
                                    className={`p-1.5 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                                    title="Toggle Theme"
                                >
                                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                                </button>
                            </div>
                        )}
                        {!isMobile && (
                            <>
                                <Link
                                    href="/"
                                    className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                                    title="Home"
                                >
                                    <Home className="w-4 h-4" />
                                </Link>
                                <button
                                    onClick={toggleTheme}
                                    className={`p-2 rounded-lg transition-colors ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400' : 'hover:bg-gray-100 text-gray-600'}`}
                                    title="Toggle Theme"
                                >
                                    {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                                </button>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Sidebar (Collapsible) - Show on desktop normally, show on mobile only when chat view is active */}
            <div className={`${isMobile ? (activeView === 'chat' ? 'w-full pt-14' : 'hidden') : (isSidebarOpen && !isFullscreen ? 'w-[500px] opacity-100' : 'w-0 opacity-0')} flex flex-col transition-all duration-300 ease-in-out relative z-10 border-r ${theme === 'dark' ? 'border-white/10 bg-black/50' : 'border-[#e5e5e5] bg-white'} backdrop-blur-sm`}>
                <div className={`p-4 flex items-center justify-between shrink-0 border-b ${theme === 'dark' ? 'border-white/10' : 'border-[#e5e5e5]'} ${isMobile ? 'hidden' : ''}`}>
                    <div className="flex flex-col">
                        <h2 className={`text-2xl font-vt323 font-normal tracking-widest ${theme === 'dark' ? 'text-white' : 'text-[#262626]'} uppercase flex items-center gap-3 select-none`}>
                            <img src="/logomark.svg" alt="Logo" className="h-[1.3em] w-auto invert dark:invert-0" />
                            CNVS AI
                        </h2>
                        {/* Publish / Status */}

                    </div>
                    <div className="flex gap-2 items-center">
                        <button
                            onClick={() => setIsSettingsOpen(true)}
                            className={`p-2 rounded-none transition-colors border border-transparent ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400 hover:text-white hover:border-white/20' : 'hover:bg-gray-100 text-[#525252] hover:text-black hover:border-gray-200'}`}
                            title="Settings"
                        >
                            <Settings className="w-4 h-4" />
                        </button>
                        {canManagePublishing ? (
                            <div className="relative">
                                <button
                                    onClick={() => setIsStatusMenuOpen(!isStatusMenuOpen)}
                                    className={`p-2 rounded-none transition-colors border border-transparent ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400 hover:text-white hover:border-white/20' : 'hover:bg-gray-100 text-[#525252] hover:text-black hover:border-gray-200'} ${isPublic ? 'text-green-500' : ''}`}
                                    title="Project Status Settings"
                                >
                                    {isPublic ? <Globe className="w-4 h-4" /> : <Lock className="w-4 h-4" />}
                                </button>
                                {isStatusMenuOpen && (
                                    <>
                                        <div className="fixed inset-0 z-40" onClick={() => setIsStatusMenuOpen(false)} />
                                        <div className={`absolute top-full right-0 mt-2 w-48 py-1 rounded-md shadow-xl border z-50 flex flex-col ${theme === 'dark' ? 'bg-[#1a1a1a] border-white/10' : 'bg-white border-gray-200'}`}>
                                            <button
                                                onClick={() => {
                                                    handleTogglePublic();
                                                    setIsStatusMenuOpen(false);
                                                }}
                                                className={`px-4 py-2 text-[10px] uppercase tracking-wider font-bold flex items-center gap-2 hover:bg-foreground/5 transition-colors text-left ${isPublic ? 'text-red-500' : 'text-green-500'}`}
                                            >
                                                {isPublic ? <Lock className="w-3 h-3" /> : <Globe className="w-3 h-3" />}
                                                {isPublic ? 'Make Private' : 'Publish Project'}
                                            </button>
                                            {isPublic && (
                                                <button
                                                    onClick={() => {
                                                        navigator.clipboard.writeText(window.location.href);
                                                        setIsStatusMenuOpen(false);
                                                        toast("Template URL has been copied to clipboard.", "success");
                                                    }}
                                                    className="px-4 py-2 text-[10px] uppercase tracking-wider font-bold flex items-center gap-2 hover:bg-foreground/5 transition-colors text-left text-foreground/70"
                                                >
                                                    <LinkIcon className="w-3 h-3" />
                                                    Copy Template URL
                                                </button>
                                            )}
                                        </div>
                                    </>
                                )}
                            </div>
                        ) : (
                            <div
                                className={`p-2 rounded-none transition-colors border border-transparent text-blue-500 opacity-70 cursor-help`}
                                title="Read Only Mode"
                            >
                                <Eye className="w-4 h-4" />
                            </div>
                        )}
                        <button
                            onClick={() => {
                                if (isLoading) {
                                    setDialogConfig({
                                        isOpen: true,
                                        title: 'Stop Generation?',
                                        message: 'Generation is in progress. Are you sure you want to stop and leave?',
                                        type: 'confirm',
                                        confirmLabel: 'Stop & Leave',
                                        variant: 'danger',
                                        onConfirm: () => {
                                            // Handle Abort
                                            if (abortControllerRef.current) abortControllerRef.current.abort();
                                            stop(); // Stop useChat if active
                                            router.push('/');
                                        }
                                    });
                                } else {
                                    router.push('/');
                                }
                            }}
                            className={`p-2 rounded-none transition-colors border border-transparent ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400 hover:text-white hover:border-white/20' : 'hover:bg-gray-100 text-[#525252] hover:text-black hover:border-gray-200'}`}
                            title="Back to Home"
                        >
                            <Home className="w-4 h-4" />
                        </button>
                        <button
                            onClick={toggleTheme}
                            className={`p-2 rounded-none transition-colors border border-transparent ${theme === 'dark' ? 'hover:bg-white/5 text-gray-400 hover:text-white hover:border-white/20' : 'hover:bg-gray-100 text-[#525252] hover:text-black hover:border-gray-200'}`}
                            title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                        >
                            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                        </button>

                    </div>
                </div>

                {/* Expanded Image Modal */}
                {expandedImage && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4" onClick={() => setExpandedImage(null)}>
                        <div className="relative max-w-4xl max-h-[90vh] w-full flex items-center justify-center">
                            <img
                                src={expandedImage}
                                alt="Expanded Attachment"
                                className="max-w-full max-h-[90vh] object-contain rounded-md shadow-2xl bg-[#262626]"
                                onClick={(e) => e.stopPropagation()}
                            />
                            <button
                                onClick={() => setExpandedImage(null)}
                                className="absolute -top-4 -right-4 bg-white text-black p-2 rounded-full hover:bg-gray-200 transition-colors shadow-lg"
                            >
                                <X className="w-5 h-5" />
                            </button>
                        </div>
                    </div>
                )}

                {/* Messages */}
                <div
                    ref={scrollContainerRef}
                    onScroll={handleScroll}
                    className="flex-1 overflow-y-auto px-6 py-6 space-y-8 pb-40 custom-scrollbar"
                    style={{
                        contain: 'layout style paint',
                        willChange: 'scroll-position',
                        transform: 'translateZ(0)'
                    }}
                >
                    {messages.map((msg: any) => (
                        <div key={msg.id || msg.createdAt} className={`flex flex-col gap-1 ${msg.role === 'user' ? 'items-end' : 'items-start'} `}>
                            {/* Header / Timestamp */}
                            <div className="flex items-center gap-2 text-[10px] uppercase tracking-wider text-[#a3a3a3] font-bold px-2">
                                <span>{msg.role === 'user' ? 'USER' : 'SYSTEM'}</span>
                                <span className="w-1 h-3 bg-[#a3a3a3]/30" />
                                <span>{(msg as any).createdAt ? new Date((msg as any).createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '00:00'}</span>
                            </div>

                            {/* Message Bubble */}
                            <div className={`flex flex-col gap-2 max-w-[85%] ${msg.role === 'user' ? 'items-end' : 'items-start'}`}>

                                {/* Attached Images */}
                                {getMessageImages(msg).length > 0 && (
                                    <div className="flex flex-wrap gap-2 justify-end mb-1">
                                        {getMessageImages(msg).map((img, imgIdx) => (
                                            <div
                                                key={imgIdx}
                                                className="relative cursor-pointer hover:opacity-90 transition-opacity border border-gray-200 dark:border-white/10 rounded overflow-hidden"
                                                onClick={() => setExpandedImage(img)}
                                            >
                                                <img
                                                    src={img}
                                                    alt={`Attachment ${imgIdx + 1}`}
                                                    className="h-24 w-24 object-cover"
                                                />
                                            </div>
                                        ))}
                                    </div>
                                )}

                                {/* Text Content & Thinking */}
                                {(getMessageDescription(msg) || getMessageReasoning(msg) || (msg.role === 'user' && !getMessageImages(msg).length)) && (
                                    <div className={`
                                        group relative px-5 py-3.5 text-[0.9375rem] leading-relaxed shadow-sm flex flex-col gap-2
                                        ${msg.role === 'user'
                                            ? 'bg-[#262626] text-white rounded-2xl rounded-tr-sm font-sans tracking-wide'
                                            : `${theme === 'dark' ? 'bg-[#1a1a1a] text-gray-200 border border-white/10' : 'bg-white text-gray-800 border border-gray-100'} rounded-2xl rounded-tl-sm font-mono shadow-sm`
                                        }
                                    `}>
                                        {/* Thinking / Reasoning Block */}
                                        {getMessageReasoning(msg) && (
                                            <details className="group/thinking mb-2 text-xs">
                                                <summary className="cursor-pointer select-none text-gray-500 hover:text-gray-400 dark:text-gray-500 dark:hover:text-gray-400 font-medium uppercase tracking-wider flex items-center gap-2">
                                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                                                    Thinking Process
                                                </summary>
                                                <div className="mt-3 pl-3 border-l-2 border-white/5 text-gray-400 italic">
                                                    <MarkdownText content={getMessageReasoning(msg)} />
                                                </div>
                                            </details>
                                        )}

                                        {/* Main Content */}
                                        {getMessageDescription(msg) && (
                                            msg.role === 'user' && getMessageDescription(msg).startsWith('CONTEXT: User is modifying') ? (
                                                <div className="flex flex-col gap-1">
                                                    <div className="font-bold text-xs uppercase opacity-70 mb-1 border-b border-white/10 pb-1">Requested Changes</div>
                                                    {getMessageDescription(msg).split('\n')
                                                        .filter(line => /^\d+\./.test(line))
                                                        .map((line, i) => (
                                                            <div key={i} className="text-sm font-medium">{line}</div>
                                                        ))
                                                    }
                                                </div>
                                            ) : (
                                                <MarkdownText content={getMessageDescription(msg)} />
                                            )
                                        )}

                                        {msg.role === 'user' ? (
                                            <CopyButton
                                                text={getMessageDescription(msg)}
                                                className="!absolute !left-0 !top-full mt-1 p-1.5 rounded-md text-gray-600 hover:text-black hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
                                                position="left"
                                            />
                                        ) : (
                                            <CopyButton
                                                text={getMessageDescription(msg)}
                                                className="!absolute !right-0 !top-full mt-1 p-1.5 rounded-md text-gray-600 hover:text-black hover:bg-gray-100 dark:text-gray-400 dark:hover:text-white dark:hover:bg-white/10 transition-colors"
                                                position="right"
                                            />
                                        )}
                                    </div>
                                )}

                                {/* Preview Design Button (Mobile Only, for assistant messages with code) */}
                                {isMobile && msg.role === 'assistant' && getMessageCode(msg) && (
                                    <button
                                        onClick={() => {
                                            // Focus the generation and switch to preview
                                            setFocusedId(msg.id);
                                            handleViewSwitch('preview');
                                        }}
                                        className={`mt-2 px-4 py-2 rounded-lg font-medium text-sm transition-all flex items-center gap-2 ${theme === 'dark' ? 'bg-purple-600 hover:bg-purple-700 text-white' : 'bg-purple-500 hover:bg-purple-600 text-white'} shadow-md`}
                                    >
                                        <Eye className="w-4 h-4" />
                                        Preview Design
                                    </button>
                                )}

                                {/* Model Attribution */}
                                {msg.role === 'assistant' && !getMessageReasoning(msg) && (
                                    <div className="mt-2 flex items-center justify-end">
                                        <span className={`text-[10px] uppercase tracking-widest font-bold opacity-50 ${getMessageCode(msg) ? 'text-foreground' : 'text-muted-foreground'}`}>
                                            Generated with Gemini
                                        </span>
                                    </div>
                                )}
                            </div>
                        </div>
                    ))}
                    {isLoading && (
                        <div className="flex items-center gap-3 text-xs text-[#a3a3a3] uppercase tracking-widest">
                            <span>System Active</span>
                            <div className="flex gap-1">
                                <div className="w-1.5 h-1.5 bg-[#a3a3a3] rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                                <div className="w-1.5 h-1.5 bg-[#a3a3a3] rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                                <div className="w-1.5 h-1.5 bg-[#a3a3a3] rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                            </div>
                        </div>
                    )}
                    <div ref={messagesEndRef} />
                </div>

                {/* Input Area */}
                <div className={`absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t to-transparent z-20 ${theme === 'dark' ? 'from-black via-black' : 'from-white via-white'}`}>
                    {!isOwner ? (
                        <div className="flex flex-col items-center justify-center p-4 pb-8 gap-4 backdrop-blur-sm">
                            <div className="text-[10px] font-bold uppercase tracking-widest text-[#a3a3a3]">
                                Read Only Mode
                            </div>
                            <button
                                onClick={handleRemix}
                                className="px-8 py-3 bg-foreground text-background font-vt323 text-xl uppercase tracking-wider rounded transition-all hover:scale-105 hover:shadow-xl flex items-center gap-3 border border-foreground/10"
                            >
                                <GitFork className="w-5 h-5" />
                                Remix to Start Editing
                            </button>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {!geminiKey.trim() && (
                                <div className={`flex items-center justify-between gap-3 border ${theme === 'dark' ? 'border-white/10 bg-white/5 text-white/70' : 'border-black/10 bg-black/5 text-black/70'} px-4 py-3 text-xs font-mono`}>
                                    <span>{GEMINI_HELP_TEXT}</span>
                                    <button
                                        type="button"
                                        onClick={() => setIsSettingsOpen(true)}
                                        className="shrink-0 border border-current px-3 py-1 uppercase tracking-wider text-[10px]"
                                    >
                                        Open settings
                                    </button>
                                </div>
                            )}
                            <form onSubmit={handleFormSubmit} className="relative group">
                            {/* Image Preview Area */}
                            {attachments.length > 0 && (
                                <div className="absolute -top-24 left-0 right-0 flex gap-2 overflow-x-auto px-4 py-2 pb-4">
                                    {attachments.map((img, i) => (
                                        <div key={i} className="relative group/img shrink-0">
                                            <img src={img} alt="attachment" className="h-20 w-auto rounded-lg border border-white/20 shadow-lg object-cover" />
                                            <button
                                                type="button"
                                                onClick={() => removeAttachment(i)}
                                                className="absolute -top-2 -right-2 p-1 bg-red-500 text-white rounded-full opacity-0 group-hover/img:opacity-100 transition-opacity shadow-md hover:bg-red-600"
                                            >
                                                <X className="w-3 h-3" />
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}

                            {/* Input Field */}
                            <div className={`relative border-b-2 transition-colors duration-300 backdrop-blur-sm ${theme === 'dark' ? 'border-[#a3a3a3] group-focus-within:border-white bg-black/20' : 'border-[#e5e5e5] group-focus-within:border-black bg-white/50'} ${!isOwner ? 'opacity-50 pointer-events-none' : ''}`}>
                                <textarea
                                    value={input}
                                    onChange={(e) => setInput(e.target.value)}
                                    onKeyDown={(e) => {
                                        if (e.key === 'Enter' && !e.shiftKey) {
                                            e.preventDefault();
                                            handleFormSubmit(e);
                                        }
                                    }}
                                    placeholder="ENTER INSTRUCTION..."
                                    className="w-full bg-transparent px-4 py-6 pr-24 pl-12 text-2xl font-vt323 text-[#171717] dark:text-[#e5e5e5] placeholder:text-[#a3a3a3] focus:outline-none resize-none h-[80px] tracking-wide"
                                />

                                {/* Attachment Button */}
                                <div className="absolute left-3 bottom-0 top-0 flex items-center">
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
                                        className={`p-2 rounded-full transition-colors ${theme === 'dark' ? 'text-[#a3a3a3] hover:text-white hover:bg-white/10' : 'text-[#a3a3a3] hover:text-black hover:bg-black/5'}`}
                                        title="Attach Image"
                                    >
                                        <Paperclip className="w-5 h-5" />
                                    </button>
                                </div>

                                {/* Stop/Send Button */}
                                <div className="absolute right-3 bottom-0 top-0 flex items-center">
                                    <button
                                        type={isLoading ? "button" : "submit"}
                                        onClick={isLoading ? handleStop : undefined}
                                        className={`w-12 h-12 rounded-full flex items-center justify-center transition-all shadow-sm ${isLoading ? 'bg-red-500 hover:bg-red-600 text-white shadow-red-500/20' : 'bg-[#171717] text-white hover:bg-black hover:scale-105'} `}
                                    >
                                        {isLoading ? <Square className="w-4 h-4 fill-current" /> : <Send className="w-5 h-5 ml-0.5" />}
                                    </button>
                                </div>
                            </div>
                            {/* Status Line */}
                            <div className="absolute -bottom-7 left-0 text-[10px] text-[#a3a3a3] tracking-widest uppercase flex justify-between w-full items-end pb-1">
                                <div className="flex items-end gap-4">
                                    <span>Input Mode: Active</span>
                                </div>
                                <span>{input.length} Chars</span>
                            </div>
                        </form>
                        </div>
                    )}
                </div>
            </div>

            {/* Main Area - Responsive based on activeView */}
            <div className={`flex-1 flex flex-col relative overflow-hidden bg-transparent ${isMobile ? 'pt-14' : ''}`}>
                {/* Floating Sidebar Toggle (if closed) - Desktop only */}
                {!isMobile && !isSidebarOpen && !isFullscreen && (
                    <button
                        onClick={() => setIsSidebarOpen(true)}
                        className="absolute top-6 left-6 z-50 p-2 bg-[#e5e5e5] border border-[#a3a3a3]/30 text-[#525252] hover:text-black hover:border-black/50 transition-all shadow-sm hover:shadow-md"
                    >
                        <PanelLeftOpen className="w-4 h-4" />
                    </button>
                )}

                {/* Fullscreen Exit Button (Canvas Mode) */}
                {isFullscreen && !focusedGeneration && (
                    <button
                        onClick={() => setIsFullscreen(false)}
                        className="absolute top-4 right-4 z-50 p-2 bg-[#e5e5e5] border border-[#a3a3a3]/30 text-[#525252] hover:text-black hover:border-black/50 transition-all shadow-sm flex items-center gap-2 font-mono text-xs uppercase tracking-wider"
                    >
                        <Minimize2 className="w-3 h-3" />
                        <span>Exit Fullscreen</span>
                    </button>
                )}

                {/* Mobile: Show based on activeView, Desktop: Show preview/canvas normally */}
                {/* CANVAS VIEW - Always rendered, persistent */}
                <div className={`flex-1 flex flex-col relative overflow-hidden bg-transparent ${((isMobile && activeView === 'canvas') || (!isMobile && !focusedGeneration)) ? '' : 'hidden'}`}>
                    <Canvas
                        generations={generations}
                        currentGenerationId={generations.length > 0 ? generations[generations.length - 1].id : null}
                        onFocus={(id) => {
                            setFocusedId(id);
                            if (isMobile) setActiveView('preview');
                        }}
                        edges={edges}
                        onAnnotate={handleAnnotationSubmit}
                        onAutoCapture={handleAutoCapture}
                    />
                </div>

                {/* FOCUSED VIEW (Original Design/Code UI) - Always rendered if data exists, persistent */}
                {(() => {
                    const previewGen = focusedGeneration || (generations.length > 0 ? generations[generations.length - 1] : null);
                    if (!previewGen) return null; // Can't render preview without data

                    const showPreview = (isMobile && activeView === 'preview') || (!isMobile && !!focusedGeneration);

                    return (
                        <div className={`flex-1 flex flex-col h-full ${showPreview ? '' : 'hidden'} ${isMobile ? '' : 'm-4 rounded-xl border shadow-2xl'} overflow-hidden relative ${theme === 'dark' ? 'bg-[#09090b] border-white/10' : 'bg-[#f5f5f5] border-[#d4d4d4]'}`}>
                            {/* Background Grid for Focused View Context */}
                            <div className="absolute inset-0 pointer-events-none opacity-[0.05]"
                                style={{
                                    backgroundImage: `linear-gradient(${theme === 'dark' ? '#fff' : '#000'} 1px, transparent 1px), linear-gradient(90deg, ${theme === 'dark' ? '#fff' : '#000'} 1px, transparent 1px)`,
                                    backgroundSize: '20px 20px'
                                }}
                            />

                            <div className="flex-1 relative overflow-hidden z-10 w-full h-full">
                                <PreviewCard
                                    id={previewGen.id}
                                    code={previewGen.code}
                                    timestamp={previewGen.timestamp}
                                    status={previewGen.status}
                                    isActive={true}
                                    onClick={() => setFocusedId(null)}
                                    scale={1}
                                    onAnnotate={(annotations) => handleAnnotationSubmit(previewGen.id, annotations)}
                                    variant="fullscreen"
                                    isFullscreen={isFullscreen}
                                    onToggleFullscreen={() => setIsFullscreen(!isFullscreen)}
                                    logs={generationLogs[previewGen.id] || []}
                                    onFix={handleFixErrors}
                                    viewport={viewport}
                                    onViewportChange={setViewport}
                                    onAutoCapture={(blob) => handleAutoCapture(previewGen.id, blob)}
                                    isMobile={isMobile}
                                />
                            </div>

                            {/* Console */}
                            <div className={`border-t border-[#d4d4d4] bg-[#fafafa] transition-all duration-300 ${isConsoleOpen && !isFullscreen ? 'h-[200px]' : (isFullscreen ? 'h-0 border-none' : 'h-[32px]')} shrink-0 z-50 overflow-hidden flex flex-col`}>
                                {!isFullscreen && (
                                    <div
                                        className="flex items-center justify-between px-4 h-[32px] bg-[#f5f5f5] cursor-pointer hover:bg-[#e5e5e5] shrink-0 border-b border-[#e5e5e5]"
                                        onClick={() => setIsConsoleOpen(!isConsoleOpen)}
                                    >
                                        <div className="flex items-center gap-2 text-[10px] font-mono text-[#525252] uppercase tracking-wider relative">
                                            <Terminal className="w-3 h-3" />
                                            <span>System Console ({generationLogs[previewGen.id]?.filter(l => l.level === 'error').length || 0})</span>
                                            {generationLogs[previewGen.id]?.some(l => l.level === 'error') && (
                                                <div className="w-1.5 h-1.5 bg-red-500 rounded-full animate-pulse ml-1" />
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <button
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    setGenerationLogs(prev => ({
                                                        ...prev,
                                                        [previewGen.id]: []
                                                    }));
                                                }}
                                                className="p-1 hover:text-black text-[#a3a3a3]"
                                            >
                                                <Trash2 className="w-3 h-3" />
                                            </button>
                                        </div>
                                    </div>
                                )}

                                {isConsoleOpen && (
                                    <div className="flex-1 overflow-y-auto p-4 font-mono text-xs space-y-1 min-h-0 bg-[#ffffff]">
                                        {(!generationLogs[previewGen.id] || generationLogs[previewGen.id].length === 0) ? (
                                            <div className="text-[#a3a3a3] italic">No active logs.</div>
                                        ) : (
                                            generationLogs[previewGen.id].map((log, i) => (
                                                <div key={i} className={`flex gap-2 ${log.level === 'error' ? 'text-red-600' : log.level === 'warn' ? 'text-yellow-600' : 'text-[#404040]'} `}>
                                                    <span className="opacity-40 select-none">[{new Date(log.timestamp).toLocaleTimeString()}]</span>
                                                    <pre className="whitespace-pre-wrap font-mono">{log.message}</pre>
                                                </div>
                                            ))
                                        )}
                                    </div>
                                )}

                                {/* Console Actions (Bottom Bar of Console) */}
                                {isConsoleOpen && generationLogs[previewGen.id]?.some(l => l.level === 'error') && (
                                    <div className="p-2 border-t border-[#e5e5e5] bg-[#fafafa] flex justify-end shrink-0">
                                        <button
                                            onClick={() => handleFixErrors(generationLogs[previewGen.id])}
                                            className="bg-red-50 border border-red-200 hover:bg-red-100 text-red-600 rounded-none px-3 py-1 text-[10px] font-bold uppercase tracking-wider flex items-center justify-center gap-2 transition-colors"
                                        >
                                            <div className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" />
                                            Auto-Fix Errors
                                        </button>
                                    </div>
                                )}
                            </div>
                            <div ref={consoleEndRef} />
                        </div>
                    );
                })()}
            </div>
            {/* Dialog Container */}
            <Dialog
                isOpen={dialogConfig.isOpen}
                onClose={() => setDialogConfig(prev => ({ ...prev, isOpen: false }))}
                title={dialogConfig.title}
                message={dialogConfig.message}
                type={dialogConfig.type}
                confirmLabel={dialogConfig.confirmLabel}
                cancelLabel={dialogConfig.cancelLabel}
                onConfirm={dialogConfig.onConfirm}
                variant={dialogConfig.variant}
            />

            <Dialog
                isOpen={isGuestPromptOpen}
                onClose={() => setIsGuestPromptOpen(false)}
                title="Continue without signing in?"
                message="Use your own Gemini key and keep going, or sign in first."
                type="custom"
            >
                <div className="flex flex-col gap-3">
                    <button
                        type="button"
                        onClick={() => void continueAsGuest()}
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

            <SettingsDialog
                isOpen={isSettingsOpen}
                onClose={() => setIsSettingsOpen(false)}
                onSaved={(key) => {
                    setGeminiKey(key);
                    const pending = pendingSubmissionRef.current;
                    if (pending) {
                        pendingSubmissionRef.current = null;
                        void performSubmission(pending.content, pending.role);
                    }
                }}
            />

            {/* Component Inspector */}
            <ComponentInspector />
        </div >
    );
}
