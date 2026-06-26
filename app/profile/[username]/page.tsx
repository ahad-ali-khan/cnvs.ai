import { createClient } from "@/lib/supabase/server";
import { notFound } from "next/navigation";
import { ProjectCard } from "@/components/ProjectCard";
import { User, MapPin, Calendar, Globe, Eye, GitFork } from "lucide-react";

export default async function ProfilePage(props: { params: Promise<{ username: string }> }) {
    const supabase = await createClient();
    const params = await props.params;
    const { username } = params;

    // 1. Fetch Profile
    const { data: profile } = await supabase
        .from("profiles")
        .select("*")
        .eq("username", username)
        .single() as any;

    if (!profile) {
        notFound();
    }

    // 2. Fetch Public Projects
    const { data: projects } = await (supabase.from("projects") as any)
        .select("*, generations(id, code, created_at), profiles(username)")
        .eq("user_id", profile.id)
        .eq("is_public", true)
        .order("last_accessed_at", { ascending: false });

    // Calculate total views and remixes
    const totalViews = projects?.reduce((sum: number, p: any) => sum + (p.view_count || 0), 0) || 0;
    const totalRemixes = projects?.reduce((sum: number, p: any) => sum + (p.remix_count || 0), 0) || 0;

    return (
        <div className="min-h-screen pt-24 px-6 md:px-12 relative overflow-hidden font-mono">
            <div className="relative z-10 max-w-6xl mx-auto">
                {/* Profile Header */}
                <div className="flex flex-col md:flex-row items-start md:items-center gap-6 mb-16 pb-8 border-b border-foreground/10">
                    <div className="w-20 h-20 rounded-full bg-foreground/5 flex items-center justify-center border border-foreground/10 text-foreground/20">
                        {/* Avatar Placeholder or Image */}
                        <User className="w-8 h-8" />
                    </div>
                    <div>
                        <h1 className="text-4xl font-vt323 uppercase text-foreground dark:text-zinc-100 mb-2">{username}</h1>
                        <div className="flex flex-wrap gap-4 text-xs font-mono opacity-50 uppercase tracking-widest text-foreground dark:text-zinc-400">
                            <div className="flex items-center gap-2">
                                <Globe className="w-3 h-3" />
                                <span>{projects?.length || 0} Public Projects</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Calendar className="w-3 h-3" />
                                <span>Member since {new Date(profile.created_at).getFullYear()}</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Eye className="w-3 h-3" />
                                <span>{totalViews.toLocaleString()} Views</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <GitFork className="w-3 h-3" />
                                <span>{totalRemixes.toLocaleString()} Remixes</span>
                            </div>
                        </div>
                    </div>
                </div>

                {/* Projects Grid */}
                <div>
                    <h2 className="text-xl font-vt323 uppercase text-foreground dark:text-zinc-100 mb-6 flex items-center gap-3">
                        <Globe className="w-5 h-5 text-green-500" />
                        Public Collection
                    </h2>

                    {projects && projects.length > 0 ? (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                            {projects.map((project: any) => (
                                <ProjectCard key={project.id} project={project} />
                            ))}
                        </div>
                    ) : (
                        <div className="text-center py-20 opacity-40 font-vt323 text-xl uppercase">
                            No public projects yet.
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
