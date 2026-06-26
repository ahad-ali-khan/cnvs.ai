"use client";

import React, { useState, useEffect } from 'react';
import { X, Copy, Check, Eye, Code, Grid3x3, Image } from 'lucide-react';
import { CodeViewer } from '@/app/workspace/CodeViewer';

interface ElementData {
    tagName: string;
    code: string;
    css?: string;
    hierarchy: Array<{ tag: string; code: string; css?: string }>;
}

export const ComponentInspector = () => {
    const [data, setData] = useState<ElementData | null>(null);
    const [activeIndex, setActiveIndex] = useState(0);
    const [isMobile, setIsMobile] = useState(false);
    const [isCopied, setIsCopied] = useState(false);
    const [viewMode, setViewMode] = useState<'preview' | 'code'>('preview');
    const [codeStyle, setCodeStyle] = useState<'tailwind' | 'css'>('tailwind');
    const [showOriginalBg, setShowOriginalBg] = useState(false);

    // Detect mobile
    useEffect(() => {
        const mediaQuery = window.matchMedia("(max-width: 768px)");
        const updateMobile = (e: MediaQueryList | MediaQueryListEvent) => {
            setIsMobile(e.matches);
        };
        updateMobile(mediaQuery);
        mediaQuery.addEventListener('change', updateMobile);
        return () => mediaQuery.removeEventListener('change', updateMobile);
    }, []);

    // Listen for element selection
    useEffect(() => {
        const handler = (e: MessageEvent) => {
            if (e.data.type === 'ELEMENT_SELECTED') {
                setData(e.data.payload);
                setActiveIndex(0); // Reset to target
                setIsCopied(false);
                setViewMode('preview'); // Default to preview
            }
        };
        window.addEventListener('message', handler);
        return () => window.removeEventListener('message', handler);
    }, []);

    const handleCopy = async () => {
        if (!data) return;
        // Use the generated code based on current view settings
        const currentItem = data.hierarchy[activeIndex];
        const codeToCopy = wrapInComponent(currentItem.code, currentItem.tag, currentItem.css, codeStyle);

        try {
            await navigator.clipboard.writeText(codeToCopy);
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        } catch (err) {
            console.error('Copy failed:', err);
        }
    };

    const handleClose = () => {
        setData(null);
        setActiveIndex(0);
    };

    if (!data) return null;

    const currentItem = data.hierarchy[activeIndex];

    // Add a helpful note about interactive props
    const getExtractionNote = () => {
        return `// NOTE: This component was extracted from the DOM.
// - Interactive logic (useState, useEffect, onClick) is not preserved.
// - All CSS/Tailwind styles are preserved.
// - Use 'data-component' attributes in your prompt to help identify component boundaries.
`;
    };



    // Extract just the JSX for preview (strip React component wrapper)
    const extractJSX = (componentCode: string): string => {
        // If it's a full component, extract just the JSX
        if (componentCode.includes('export default function')) {
            const match = componentCode.match(/return \(([\s\S]*?)\);/);
            if (match && match[1]) {
                return match[1].trim();
            }
        }
        return componentCode;
    };

    const jsxForPreview = extractJSX(currentItem.code);

    // Formatter for JSX/HTML
    const formatJSX = (html: string): string => {
        // Remove existing formatting to start fresh, but preserve structure
        const raw = html.replace(/\n/g, '').replace(/\s+/g, ' ');
        let formatted = '';
        let indent = 0;
        const pad = '  ';

        // Split by tags but preserve text content
        // Matches: 
        // 1. Comments <!-- ... -->
        // 2. Tags < ... > (handling quotes to avoid splitting on > inside attributes)
        // 3. Text content (anything else)
        const nodes = raw.match(/<!--[\s\S]*?-->|<(?:"[^"]*"|'[^']*'|[^"'>])*>|[^<]+/g) || [];

        nodes.forEach((node) => {
            node = node.trim();
            if (!node) return;

            // Decrease indent for closing tags "</div>" or "/>" (self-closing inside tag?)
            // Note: <div /> is one token. </div> is closing.
            if (node.match(/^<\//)) {
                indent = Math.max(0, indent - 1);
            }

            formatted += pad.repeat(indent) + node + '\n';

            // Increase indent for opening tags that aren't self-closing
            // Standard tags: <div>, <span ...>
            // Self-closing: <img ... />, <input ...>, <br>, <hr>
            const isOpening = node.match(/^<[a-zA-Z][^>]*>$/);
            const isSelfClosing = node.match(/\/>$/) ||
                node.match(/^<(img|input|br|hr|meta|link)/i);

            if (isOpening && !isSelfClosing) {
                indent++;
            }
        });

        return formatted.trim();
    };

    // Wrap JSX in React component for code view
    const wrapInComponent = (jsx: string, tag: string, css?: string, styleMode: 'tailwind' | 'css' = 'tailwind'): string => {
        const componentName = tag.charAt(0).toUpperCase() + tag.slice(1) + 'Component';
        const formattedJSX = formatJSX(jsx);
        let indentionLevel = 1;

        let body = formattedJSX;

        // If CSS mode and we have extracted CSS, inject it
        if (styleMode === 'css' && css) {
            // Clean up the CSS a bit
            const cleanCSS = css.replace(/^\s+/gm, '').trim();
            if (cleanCSS) {
                body = `    <style>{\`
      ${cleanCSS}
    \`}</style>
${formattedJSX}`;
                // Wrap in fragment because we now have two root elements (style + component)
                body = `<>
${body}
    </>`;
            }
        }

        // Indent the body
        const indentedBody = body.split('\n').map(line => '    ' + line).join('\n');

        const note = getExtractionNote();
        return `${note}export default function ${componentName}() {\n  return (\n${indentedBody}\n  );\n}`;
    };

    const componentCode = wrapInComponent(currentItem.code, currentItem.tag, currentItem.css, codeStyle);

    // Dependencies list for Tailwind mode
    const dependencies = `npm install -D tailwindcss postcss autoprefixer
npx tailwindcss init -p
npm install framer-motion lucide-react clsx tailwind-merge`;




    // Create a live React environment for preview
    // We strip 'export default' to make it a local variable, then render it.
    const runableCode = componentCode
        .replace(/export default function/, 'const Component = function') // Rename to Component
        .replace(/import .*? from .*/g, ''); // Remove imports (we use globals)

    const previewHTML = `
        <!DOCTYPE html>
        <html>
        <head>
            <meta charset="UTF-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
            
            <!-- Tailwind -->
            <script src="https://cdn.tailwindcss.com"></script>
            <script>
                tailwind.config = {
                    theme: {
                        extend: {
                            colors: {
                                'electric-blue': '#3b82f6',
                                'deep-void': '#09090b',
                            }
                        }
                    }
                }
            </script>

            <!-- React & Motion -->
            <script crossorigin src="https://unpkg.com/react@18/umd/react.development.js"></script>
            <script crossorigin src="https://unpkg.com/react-dom@18/umd/react-dom.development.js"></script>
            <script>window.react = window.React;</script>
            <script src="https://unpkg.com/framer-motion@10.16.4/dist/framer-motion.js"></script>
            
            <!-- Babel for runtime compilation -->
            <script src="https://unpkg.com/@babel/standalone@7.26.4/babel.min.js"></script>

            <style>
                ${showOriginalBg ? `
                    /* Use original page background */
                    body { 
                        margin: 0; 
                        padding: 24px; 
                        display: flex; 
                        align-items: center; 
                        justify-content: center;
                        min-height: 100vh;
                    }
                ` : `
                    /* Isolated checkerboard background */
                    body { 
                        margin: 0; 
                        padding: 24px; 
                        display: flex; 
                        align-items: center; 
                        justify-content: center;
                        min-height: 100vh;
                        background-color: #f5f5f5;
                        background-image: 
                            linear-gradient(45deg, #e0e0e0 25%, transparent 25%), 
                            linear-gradient(-45deg, #e0e0e0 25%, transparent 25%), 
                            linear-gradient(45deg, transparent 75%, #e0e0e0 75%), 
                            linear-gradient(-45deg, transparent 75%, #e0e0e0 75%);
                        background-size: 20px 20px;
                        background-position: 0 0, 0 10px, 10px -10px, -10px 0px;
                    }
                    @media (prefers-color-scheme: dark) {
                        body {
                            background-color: #1a1a1a;
                            background-image: 
                                linear-gradient(45deg, #2a2a2a 25%, transparent 25%), 
                                linear-gradient(-45deg, #2a2a2a 25%, transparent 25%), 
                                linear-gradient(45deg, transparent 75%, #2a2a2a 75%), 
                                linear-gradient(-45deg, transparent 75%, #2a2a2a 75%);
                        }
                    }
                `}
                /* Hide scrollbars */
                ::-webkit-scrollbar { display: none; }
                body { -ms-overflow-style: none; scrollbar-width: none; }
            </style>
        </head>
        <body>
            <div id="root"></div>

            <script type="text/babel" data-presets="react">
                const { useState, useEffect, useRef } = React;
                
                // Robust Polyfill for Motion (try all common UMD globals)
                const MotionLib = window.Motion || window.FramerMotion || window.framerMotion || {};
                const { motion, AnimatePresence } = MotionLib;

                // Error Boundary to prevent white screen of death
                class ErrorBoundary extends React.Component {
                    constructor(props) {
                        super(props);
                        this.state = { hasError: false, error: null };
                    }
                    static getDerivedStateFromError(error) {
                        return { hasError: true, error };
                    }
                    render() {
                        if (this.state.hasError) {
                            return (
                                <div className="p-4 bg-red-50 text-red-500 rounded font-mono text-sm">
                                    <strong>Preview Error:</strong><br/>
                                    {this.state.error.toString()}
                                </div>
                            );
                        }
                        return this.props.children;
                    }
                }

                // Injected Component Code
                ${runableCode}

                // Render
                const root = ReactDOM.createRoot(document.getElementById('root'));
                root.render(
                    <ErrorBoundary>
                        <Component />
                    </ErrorBoundary>
                );
            </script>
        </body>
        </html>
    `;

    return (
        <>
            {/* Backdrop */}
            <div
                className="fixed inset-0 bg-black/50 z-40 animate-in fade-in duration-200"
                onClick={handleClose}
            />

            {/* Panel */}
            <div
                className={`fixed z-50 bg-card border-l border-border shadow-2xl animate-in slide-in-from-right duration-300 ${isMobile
                    ? 'bottom-0 left-0 right-0 rounded-t-2xl border-t max-h-[80vh]'
                    : 'top-0 right-0 bottom-0 w-[600px]'
                    }`}
            >
                <div className="flex flex-col h-full">
                    {/* Header */}
                    <div className="flex items-center justify-between p-4 border-b border-border shrink-0">
                        <h3 className="text-sm font-semibold text-foreground">Element Inspector</h3>
                        <button
                            onClick={handleClose}
                            className="p-1.5 hover:bg-muted rounded-md transition-colors text-muted-foreground hover:text-foreground"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    </div>

                    {/* Breadcrumbs */}
                    <div className="p-4 border-b border-border shrink-0 overflow-x-auto">
                        <div className="flex gap-2 text-xs">
                            {data.hierarchy.map((item, idx) => (
                                <button
                                    key={idx}
                                    onClick={() => setActiveIndex(idx)}
                                    className={`px-3 py-1.5 rounded-full border whitespace-nowrap transition-all ${idx === activeIndex
                                        ? 'bg-blue-500 text-white border-blue-500 shadow-sm'
                                        : 'bg-muted/50 text-muted-foreground border-border hover:bg-muted hover:border-muted-foreground/30'
                                        }`}
                                >
                                    &lt;{item.tag}&gt;
                                </button>
                            ))}
                        </div>
                    </div>

                    {/* View Mode Toggle */}
                    <div className="flex flex-col border-b border-border shrink-0 bg-muted/10">
                        <div className="flex gap-2 p-4 pb-2">
                            <button
                                onClick={() => setViewMode('preview')}
                                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'preview'
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                <Eye className="w-4 h-4" />
                                Preview
                            </button>
                            <button
                                onClick={() => setViewMode('code')}
                                className={`flex-1 flex items-center justify-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-all ${viewMode === 'code'
                                    ? 'bg-primary text-primary-foreground shadow-sm'
                                    : 'bg-muted/50 text-muted-foreground hover:bg-muted'
                                    }`}
                            >
                                <Code className="w-4 h-4" />
                                Code
                            </button>
                        </div>


                    </div>

                    {/* Content Area */}
                    <div className="flex-1 overflow-hidden flex flex-col min-h-0">
                        {viewMode === 'preview' ? (
                            <div className="flex-1 overflow-auto p-4 bg-muted/30 relative">
                                {/* Background Toggle */}
                                <div className="absolute top-6 right-6 z-10 flex gap-1 bg-card border border-border rounded-lg p-1 shadow-sm">
                                    <button
                                        onClick={() => setShowOriginalBg(false)}
                                        className={`p-2 rounded transition-colors ${!showOriginalBg ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        title="Isolated view (checkerboard)"
                                    >
                                        <Grid3x3 className="w-4 h-4" />
                                    </button>
                                    <button
                                        onClick={() => setShowOriginalBg(true)}
                                        className={`p-2 rounded transition-colors ${showOriginalBg ? 'bg-primary text-primary-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        title="Original background"
                                    >
                                        <Image className="w-4 h-4" />
                                    </button>
                                </div>
                                <iframe
                                    srcDoc={previewHTML}
                                    className="w-full h-full min-h-[300px] bg-white rounded-lg border border-border shadow-sm"
                                    sandbox="allow-scripts"
                                    title="Element Preview"
                                />
                            </div>
                        ) : (
                            <div className="flex-1 overflow-auto flex flex-col">
                                {codeStyle === 'tailwind' && (
                                    <div className="p-4 bg-yellow-500/5 border-b border-yellow-500/10 mb-0">
                                        <h4 className="text-xs font-semibold text-yellow-600 mb-2 flex items-center gap-2">
                                            ⚠️ Dependencies Required working
                                        </h4>
                                        <div className="bg-background border border-border rounded p-2">
                                            <code className="text-[10px] font-mono whitespace-pre text-muted-foreground block select-all">
                                                {dependencies}
                                            </code>
                                        </div>
                                    </div>
                                )}
                                <div className="flex-1 overflow-auto">
                                    <CodeViewer code={componentCode} language="tsx" />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Footer Actions */}
                    <div className="p-4 border-t border-border shrink-0 flex flex-col gap-2">
                        <button
                            onClick={handleCopy}
                            className="w-full bg-primary text-primary-foreground hover:bg-primary/90 px-4 py-2.5 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
                        >
                            {isCopied ? (
                                <>
                                    <Check className="w-4 h-4" />
                                    Copied Component!
                                </>
                            ) : (
                                <>
                                    <Copy className="w-4 h-4" />
                                    Copy Component Code
                                </>
                            )}
                        </button>

                        {viewMode === 'code' && codeStyle === 'tailwind' && (
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(dependencies);
                                    setIsCopied(true);
                                    setTimeout(() => setIsCopied(false), 2000);
                                }}
                                className="w-full bg-muted text-muted-foreground hover:bg-muted/80 px-4 py-2.5 rounded-lg font-medium text-sm transition-colors flex items-center justify-center gap-2 shadow-sm"
                            >
                                {isCopied ? (
                                    <>
                                        <Check className="w-4 h-4" />
                                        Copied Dependencies!
                                    </>
                                ) : (
                                    <>
                                        <Copy className="w-4 h-4" />
                                        Copy Dependencies
                                    </>
                                )}
                            </button>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
};
