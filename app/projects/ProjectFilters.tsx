"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Check, ArrowDownUp } from "lucide-react";

export function ProjectFilters() {
    const router = useRouter();
    const searchParams = useSearchParams();

    // Get current values or defaults
    const showPublic = searchParams.get("public") !== "false";
    const showPrivate = searchParams.get("private") !== "false";
    const sortOrder = searchParams.get("sort") || "newest";

    const updateParams = (key: string, value: string) => {
        const params = new URLSearchParams(searchParams.toString());
        params.set(key, value);
        router.replace(`?${params.toString()}`);
    };

    return (
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 py-4 mb-8 border-b border-foreground/5 text-xs font-mono uppercase tracking-wider">
            {/* Filters */}
            <div className="flex items-center gap-6">
                <span className="opacity-50 font-bold text-foreground">Filter By:</span>

                <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity select-none group">
                    <div className={`w-4 h-4 border border-foreground/30 rounded-sm flex items-center justify-center transition-colors ${showPublic ? 'bg-foreground text-background' : 'bg-transparent'}`}>
                        {showPublic && <Check className="w-3 h-3" />}
                    </div>
                    <input
                        type="checkbox"
                        className="hidden"
                        checked={showPublic}
                        onChange={(e) => updateParams("public", e.target.checked.toString())}
                    />
                    <span className={`text-foreground ${showPublic ? 'opacity-100' : 'opacity-50'}`}>Public Projects</span>
                </label>

                <label className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity select-none group">
                    <div className={`w-4 h-4 border border-foreground/30 rounded-sm flex items-center justify-center transition-colors ${showPrivate ? 'bg-foreground text-background' : 'bg-transparent'}`}>
                        {showPrivate && <Check className="w-3 h-3" />}
                    </div>
                    <input
                        type="checkbox"
                        className="hidden"
                        checked={showPrivate}
                        onChange={(e) => updateParams("private", e.target.checked.toString())}
                    />
                    <span className={`text-foreground ${showPrivate ? 'opacity-100' : 'opacity-50'}`}>Private Projects</span>
                </label>
            </div>

            {/* Sort */}
            <div className="flex items-center gap-3">
                <span className="opacity-50 font-bold flex items-center gap-2 text-foreground">
                    <ArrowDownUp className="w-3 h-3" />
                    Sort:
                </span>
                <select
                    value={sortOrder}
                    onChange={(e) => updateParams("sort", e.target.value)}
                    className="bg-transparent border-b border-foreground/20 focus:border-foreground outline-none py-1 pr-2 cursor-pointer hover:opacity-80 transition-opacity text-foreground"
                >
                    <option value="newest" className="bg-background text-foreground">Newest First</option>
                    <option value="oldest" className="bg-background text-foreground">Oldest First</option>
                </select>
            </div>
        </div>
    );
}
