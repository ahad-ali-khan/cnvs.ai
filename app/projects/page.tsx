import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Plus } from "lucide-react";
import { ProjectFilters } from "./ProjectFilters";
import { ProjectCard } from "@/components/ProjectCard";

export default async function ProjectsPage(props: { searchParams: Promise<{ [key: string]: string | string[] | undefined }> }) {
    const searchParams = await props.searchParams;
    const supabase = await createClient();
    const { data: { user } } = await supabase.auth.getUser();

    if (!user) {
        redirect("/login");
    }

    // Default filters
    const showPublic = searchParams["public"] !== "false";
    const showPrivate = searchParams["private"] !== "false";
    const sortOrder = searchParams["sort"] === "oldest" ? true : false; // false = descending (newest)

    let query = supabase.from("projects")
        .select("*, generations(id, code, created_at)")
        .eq('user_id', user.id); // Only show user's own projects

    // Apply Visibility Filter
    if (showPublic && showPrivate) {
        // Show all: No filter needed
    } else if (showPublic) {
        query = query.eq('is_public', true);
    } else if (showPrivate) {
        query = query.eq('is_public', false);
    } else {
        // Show none
        query = query.eq('id', '00000000-0000-0000-0000-000000000000'); // Impossible ID
    }

    // Apply Sort
    const { data: projects } = await query.order("last_accessed_at", { ascending: sortOrder });

    return (
        <div className="min-h-screen pt-24 px-6 md:px-12 relative overflow-hidden font-mono">

            <div className="relative z-10 max-w-6xl mx-auto">
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-4xl font-vt323 uppercase text-foreground dark:text-zinc-100">Projects</h1>
                        <p className="opacity-50 text-xs tracking-widest mt-1 text-foreground dark:text-zinc-400">MANAGE YOUR GENERATIONS</p>
                    </div>

                    <Link
                        href="/"
                        className="flex items-center gap-2 bg-foreground text-background px-4 py-2 rounded-full text-xs font-bold uppercase hover:opacity-90 transition-opacity"
                    >
                        <Plus className="w-4 h-4" />
                        <span>New Project</span>
                    </Link>
                </div>

                <ProjectFilters />

                {projects && projects.length > 0 ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                        {projects.map((project: any) => (
                            <ProjectCard key={project.id} project={project} currentUserId={user?.id} />
                        ))}
                    </div>
                ) : (
                    <div className="flex flex-col items-center justify-center py-32 border border-dashed border-foreground/10 rounded-xl">
                        <p className="opacity-50 mb-6 font-vt323 text-2xl text-foreground dark:text-zinc-400">NO PROJECTS FOUND</p>
                        <Link
                            href="/"
                            className="text-xs font-bold tracking-widest uppercase border-b border-foreground/20 pb-0.5 hover:border-foreground transition-colors text-foreground dark:text-zinc-300"
                        >
                            Create your first project
                        </Link>
                    </div>
                )}
            </div>
        </div>
    );
}
