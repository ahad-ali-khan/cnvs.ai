"use client"

import { PreviewCard } from "@/app/workspace/PreviewCard"
import Link from "next/link"
import { Dialog, DialogType } from "@/components/ui/Dialog"
import { Trash2, Pencil, Calendar, Globe, Eye, GitFork } from "lucide-react"
import { useState, useEffect, memo } from "react"
import { createClient } from "@/lib/supabase/client"
import { useRouter } from "next/navigation"

interface Project {
    id: string
    title: string
    last_accessed_at: string
    is_public: boolean
    remix_count: number
    view_count: number
    author_email?: string
    user_id: string
    generations: { id: string, code: string, created_at: string }[]
    profiles?: { username: string }
    preview_url?: string
}

const ProjectCard = memo(function ProjectCard({ project, currentUserId }: { project: Project; currentUserId?: string }) {
    const supabase = createClient()
    const router = useRouter()
    const [isDeleting, setIsDeleting] = useState(false)
    const [isTouchDevice, setIsTouchDevice] = useState(false)
    const [dialogConfig, setDialogConfig] = useState<{
        isOpen: boolean;
        title: string;
        message?: string;
        type?: DialogType;
        confirmLabel?: string;
        cancelLabel?: string;
        onConfirm: (inputValue?: string) => void;
        defaultValue?: string;
        placeholder?: string;
        variant?: 'defaut' | 'danger';
    }>({
        isOpen: false,
        title: '',
        onConfirm: () => { }
    });

    // Detect touch device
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

    // Get latest generation (sort copy to avoid mutability issues)
    const latestGen = project.generations && project.generations.length > 0
        ? [...project.generations].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())[0]
        : null;

    const handleDelete = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()

        setDialogConfig({
            isOpen: true,
            title: 'Delete Project?',
            message: 'Are you sure you want to delete this project? This action cannot be undone.',
            type: 'confirm',
            confirmLabel: 'Delete',
            variant: 'danger',
            onConfirm: async () => {
                setIsDeleting(true)
                await supabase.from('projects').delete().eq('id', project.id)
                router.refresh()
            }
        });
    }

    const handleRename = async (e: React.MouseEvent) => {
        e.preventDefault()
        e.stopPropagation()

        setDialogConfig({
            isOpen: true,
            title: 'Rename Project',
            type: 'prompt',
            confirmLabel: 'Save',
            defaultValue: project.title,
            placeholder: 'Enter new project title',
            onConfirm: async (newTitle) => {
                if (newTitle && newTitle !== project.title) {
                    await (supabase.from('projects') as any).update({ title: newTitle }).eq('id', project.id)
                    router.refresh()
                }
            }
        });
    }

    if (isDeleting) return null

    return (
        <>
            <Link
                href={`/workspace?project_id=${project.id}`}
                className="group relative border border-foreground/10 bg-background/50 hover:bg-background/80 backdrop-blur-sm rounded-xl transition-all hover:border-foreground/30 hover:shadow-xl flex flex-col overflow-hidden h-[280px]"
            >
                {/* Preview Section */}
                <div className="flex-1 bg-zinc-100 dark:bg-zinc-900 relative overflow-hidden group-hover:opacity-90 transition-opacity">
                    {project.preview_url ? (
                        <img
                            src={project.preview_url}
                            alt={project.title}
                            className="absolute inset-0 w-full h-full object-cover object-top"
                            loading="lazy"
                            onError={(e) => {
                                // If image fails to load, hide it and show fallback
                                e.currentTarget.style.display = 'none';
                            }}
                        />
                    ) : latestGen ? (
                        <div className="absolute inset-0 flex items-center justify-center bg-gradient-to-br from-zinc-200 to-zinc-300 dark:from-zinc-800 dark:to-zinc-900">
                            <div className="text-center p-6">
                                <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-zinc-300 dark:bg-zinc-700 flex items-center justify-center">
                                    <Globe className="w-8 h-8 text-zinc-600 dark:text-zinc-400" />
                                </div>
                                <p className="font-vt323 text-xl text-zinc-700 dark:text-zinc-300 mb-2">TEMPLATE PREVIEW</p>
                                <p className="text-xs text-zinc-600 dark:text-zinc-400 max-w-[200px]">Click to view full template</p>
                            </div>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-full bg-zinc-100 dark:bg-zinc-900">
                            <span className="font-vt323 text-2xl uppercase text-zinc-400 dark:text-zinc-600">No Preview</span>
                        </div>
                    )}

                    {/* Overlay Gradient */}
                    <div className="absolute inset-0 bg-gradient-to-t from-background/80 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>

                {/* Footer Section */}
                <div className="p-4 border-t border-foreground/5 relative bg-background/40 backdrop-blur-md">
                    <div className="flex items-start justify-between">
                        <div className="w-full">
                            <div className="flex items-center gap-2">
                                <h3 className="text-lg font-vt323 truncate pr-2 group-hover:text-purple-500 transition-colors text-foreground dark:text-zinc-100">{project.title}</h3>
                                {project.is_public && (
                                    <div className="flex items-center gap-1 bg-green-500/10 px-1.5 py-0.5 rounded text-[9px] text-green-500 uppercase tracking-widest border border-green-500/20" title="Public Project">
                                        <Globe className="w-3 h-3" />
                                        <span className="hidden sm:inline">Public</span>
                                    </div>
                                )}
                            </div>
                            <div className="flex items-center gap-2 opacity-40 text-[10px] uppercase tracking-wider text-foreground dark:text-zinc-400 mt-1">
                                <Calendar className="w-3 h-3" />
                                <span suppressHydrationWarning>{new Date(project.last_accessed_at).toLocaleDateString()}</span>

                                {project.is_public && (
                                    <>
                                        <span className="mx-1">•</span>
                                        {project.user_id === currentUserId ? (
                                            <span>YOU</span>
                                        ) : (
                                            <span
                                                onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    window.location.href = `/profile/${project.profiles?.username || '#'}`;
                                                }}
                                                className="hover:text-purple-500 hover:underline transition-colors z-20 relative cursor-pointer"
                                            >
                                                {project.profiles?.username || project.author_email?.split('@')[0] || 'Unknown'}
                                            </span>
                                        )}
                                        <span className="mx-1">•</span>
                                        <Eye className="w-3 h-3" />
                                        <span>{project.view_count || 0}</span>
                                        <span className="mx-1">•</span>
                                        <GitFork className="w-3 h-3" />
                                        <span>{project.remix_count || 0}</span>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>

                    {/* Menu Button - Always visible on touch devices, hover on desktop */}
                    {currentUserId === project.user_id && (
                        <div className={`absolute bottom-4 right-4 transition-opacity flex gap-2 ${isTouchDevice ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}>
                            <button
                                onClick={handleRename}
                                className="p-2 hover:bg-foreground/10 rounded-full text-foreground hover:text-foreground transition-colors bg-background shadow-sm border border-foreground/20"
                                title="Rename"
                            >
                                <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                                onClick={handleDelete}
                                className="p-2 hover:bg-red-500/10 rounded-full text-foreground hover:text-red-500 transition-colors bg-background shadow-sm border border-foreground/20"
                                title="Delete"
                            >
                                <Trash2 className="w-3.5 h-3.5" />
                            </button>
                        </div>
                    )}
                </div>

                {/* Corner Accent */}
                <div className="absolute top-2 right-2 w-2 h-2 border-t border-r border-foreground/30 opacity-0 group-hover:opacity-100 transition-opacity" />
            </Link>

            <Dialog
                isOpen={dialogConfig.isOpen}
                onClose={() => setDialogConfig(prev => ({ ...prev, isOpen: false }))}
                title={dialogConfig.title}
                message={dialogConfig.message}
                type={dialogConfig.type}
                confirmLabel={dialogConfig.confirmLabel}
                cancelLabel={dialogConfig.cancelLabel}
                onConfirm={dialogConfig.onConfirm}
                defaultValue={dialogConfig.defaultValue}
                placeholder={dialogConfig.placeholder}
                variant={dialogConfig.variant}
            />
        </>
    )
})

export { ProjectCard }
