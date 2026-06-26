import { createClient } from "@/lib/supabase/server";
import { ProjectCard } from "@/components/ProjectCard"; // Make sure to export ProjectCard properly or move if needed. ProjectCard is client interactive but we display it here.
import { Globe } from "lucide-react";
import { TemplateFilters } from "./TemplateFilters";

export default async function TemplatesPage(props: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
    const searchParams = await props.searchParams;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    const search = typeof searchParams.q === 'string' ? searchParams.q : null;
    const sort = typeof searchParams.sort === 'string' ? searchParams.sort : 'popular';

    let query = supabase.from("projects")
        .select("*, generations(*), profiles(*)")
        .eq('is_public', true);

    // Apply Search
    if (search) {
        // Search only on title for now - searching across foreign tables with OR is complex
        query = query.ilike('title', `%${search}%`);
    }

    // Apply Sort
    switch (sort) {
        case 'viewed':
            query = query.order("view_count", { ascending: false });
            break;
        case 'remixed':
            query = query.order("remix_count", { ascending: false });
            break;
        case 'oldest':
            query = query.order("created_at", { ascending: true });
            break;
        case 'newest':
            query = query.order("created_at", { ascending: false });
            break;
        case 'popular':
        default:
            // Default popular = most viewed (or we could combine metrics, but simple for now)
            query = query.order("view_count", { ascending: false });
            break;
    }

    const { data: projects, error } = await query;
    if (error) {
        console.error("Error fetching templates:", error);
    }

    return (
        <div className="min-h-screen pt-24 px-6 md:px-12 relative overflow-hidden font-mono">
            {/* Background Grid */}
            <div
                className="absolute inset-0 pointer-events-none opacity-[0.05]"
                style={{
                    backgroundImage: 'linear-gradient(#000 1px, transparent 1px), linear-gradient(90deg, #000 1px, transparent 1px)',
                    backgroundSize: '40px 40px'
                }}
            />

            <div className="relative z-10 max-w-6xl mx-auto">
                <div className="mb-12">
                    <h1 className="text-4xl font-vt323 uppercase text-foreground dark:text-zinc-100 flex items-center gap-3">
                        <Globe className="w-8 h-8 opacity-50" />
                        Community Templates
                    </h1>
                    <p className="opacity-50 text-xs tracking-widest mt-1 text-foreground dark:text-zinc-400">DISCOVER AND REMIX PROJECTS FROM THE COMMUNITY</p>
                </div>

                <TemplateFilters />

                {projects && projects.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {projects.map((project: any) => (
                            <ProjectCard key={project.id} project={project} currentUserId={user?.id} />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 border border-dashed border-foreground/10 rounded-xl bg-background/50">
                        <p className="opacity-50 mb-2 font-vt323 text-2xl text-foreground dark:text-zinc-400">NO TEMPLATES FOUND</p>
                        <p className="text-xs opacity-40">Be the first to publish a project!</p>
                    </div>
                )}
            </div>
        </div>
    );
}
