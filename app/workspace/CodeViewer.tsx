"use client";

import React, { useEffect, useState } from 'react';
import { createHighlighter } from 'shiki';
import { useTheme } from '../theme-provider';

interface CodeViewerProps {
    code: string;
    language?: string;
}

// Singleton highlighter promise to prevent multiple creations
let highlighterPromise: Promise<any> | null = null;

const getHighlighter = () => {
    if (!highlighterPromise) {
        highlighterPromise = createHighlighter({
            themes: ['github-light', 'github-dark'],
            langs: ['tsx', 'jsx', 'typescript', 'javascript', 'html', 'css'],
        });
    }
    return highlighterPromise;
};

export const CodeViewer: React.FC<CodeViewerProps> = ({ code, language = 'tsx' }) => {
    const { theme } = useTheme();
    const [html, setHtml] = useState<string>('');
    const [isLoading, setIsLoading] = useState(true);

    useEffect(() => {
        let mounted = true;

        const load = async () => {
            setIsLoading(true);
            try {
                const highlighter = await getHighlighter();
                if (!mounted) return;

                const themeName = theme === 'dark' ? 'github-dark' : 'github-light';
                const highlighted = highlighter.codeToHtml(code, {
                    lang: language,
                    theme: themeName
                });

                setHtml(highlighted);
            } catch (e) {
                console.error("Highlight error:", e);
                // Fallback to plain text
                setHtml(`<pre class="text-xs font-mono p-4">${code}</pre>`);
            } finally {
                if (mounted) setIsLoading(false);
            }
        };

        load();

        return () => { mounted = false; };
    }, [code, theme, language]);

    if (isLoading) {
        return (
            <div className="p-4 space-y-2 animate-pulse">
                <div className="h-4 bg-muted w-3/4 rounded" />
                <div className="h-4 bg-muted w-1/2 rounded" />
                <div className="h-4 bg-muted w-5/6 rounded" />
            </div>
        );
    }

    return (
        <div
            className="w-full h-full overflow-auto custom-scrollbar text-sm [&_pre]:whitespace-pre-wrap [&_pre]:break-words [&_code]:whitespace-pre-wrap [&_code]:break-words"
            dangerouslySetInnerHTML={{ __html: html }}
        />
    );
};
