"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { Search, ArrowDownUp } from "lucide-react";
import { useState, useEffect } from "react";

export function TemplateFilters() {
    const router = useRouter();
    const searchParams = useSearchParams();

    // Search State
    const [search, setSearch] = useState(searchParams.get("q") || "");
    const [sort, setSort] = useState(searchParams.get("sort") || "popular");

    // Debounce Search
    useEffect(() => {
        const timer = setTimeout(() => {
            const params = new URLSearchParams(searchParams.toString());
            if (search) {
                params.set("q", search);
            } else {
                params.delete("q");
            }
            // Reset to page 1? (If we had pagination, which we don't yet)
            router.replace(`?${params.toString()}`);
        }, 500);

        return () => clearTimeout(timer);
    }, [search, router, searchParams]);

    // Handle Sort
    const handleSort = (value: string) => {
        setSort(value);
        const params = new URLSearchParams(searchParams.toString());
        params.set("sort", value);
        router.replace(`?${params.toString()}`);
    };

    return (
        <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-8">
            {/* Search Bar */}
            <div className="relative w-full md:w-96 group">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-foreground/30 group-focus-within:text-foreground transition-colors" />
                <input
                    type="text"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Search templates..."
                    className="w-full bg-background/50 border border-foreground/10 rounded-full py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-foreground/30 transition-all placeholder:text-foreground/40 font-mono text-foreground"
                />
            </div>

            {/* Sort Dropdown */}
            <div className="flex items-center gap-3 text-xs font-mono uppercase tracking-wider">
                <span className="opacity-50 font-bold flex items-center gap-2 text-foreground">
                    <ArrowDownUp className="w-3 h-3" />
                    Sort By:
                </span>
                <select
                    value={sort}
                    onChange={(e) => handleSort(e.target.value)}
                    className="bg-transparent border-b border-foreground/20 focus:border-foreground outline-none py-1 pr-2 cursor-pointer hover:opacity-80 transition-opacity text-foreground"
                >
                    <option value="popular" className="bg-background text-foreground">Most Popular</option>
                    <option value="viewed" className="bg-background text-foreground">Most Viewed</option>
                    <option value="remixed" className="bg-background text-foreground">Most Remixed</option>
                    <option value="newest" className="bg-background text-foreground">Newest</option>
                    <option value="oldest" className="bg-background text-foreground">Oldest</option>
                </select>
            </div>
        </div>
    );
}
