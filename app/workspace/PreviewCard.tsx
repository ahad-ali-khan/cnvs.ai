"use client";

import React from 'react';
import { motion, DragControls } from 'framer-motion';
import { Maximize2, Loader2, Code as CodeIcon, Pencil, X, Check, MousePointer2, Send, Grid, Copy, Minimize2, Eye, Camera, Download, Terminal, Monitor, Tablet, Smartphone } from 'lucide-react';
import type { Annotation, ConsoleLog } from './types';
import { getConsoleScript, sanitizeGeneratedHtml } from './utils';
import { CodeViewer } from './CodeViewer';
import { toPng, toBlob } from 'html-to-image';

interface PreviewCardProps {
    id: string;
    code: string;
    timestamp: number;
    status?: 'complete' | 'generating';
    isActive: boolean;
    onClick: () => void;
    scale?: number;
    onAnnotate?: (annotations: Annotation[]) => void;
    variant?: 'card' | 'fullscreen';
    isDragging?: boolean;
    isFullscreen?: boolean;
    onToggleFullscreen?: () => void;
    logs?: ConsoleLog[];
    onFix?: (logs: ConsoleLog[]) => void;
    // Viewport controls for fullscreen mode
    viewport?: 'desktop' | 'tablet' | 'mobile';
    onViewportChange?: (v: 'desktop' | 'tablet' | 'mobile') => void;
    onAutoCapture?: (blob: Blob) => void;
    isMobile?: boolean;
    dragControls?: DragControls;
}

// ... (TypewriterEffect omitted, minimal changes)

const PreviewCardComponent: React.FC<PreviewCardProps> = ({
    id,
    code,
    timestamp,
    status = 'complete',
    isActive,
    onClick,
    scale = 1,
    onAnnotate,
    variant = 'card',
    isDragging = false,
    isFullscreen = false,
    onToggleFullscreen,
    logs,
    viewport = 'desktop',
    onViewportChange,
    onAutoCapture,
    isMobile = false,
    dragControls,
}) => {
    // State
    const [tab, setTab] = React.useState<'design' | 'code'>('design');
    const [baseIframeCode, setBaseIframeCode] = React.useState('');
    const [iframeLoaded, setIframeLoaded] = React.useState(false);

    // Responsive Logic for Tablet on Desktop
    const containerRef = React.useRef<HTMLDivElement>(null);
    const [containerDimensions, setContainerDimensions] = React.useState({ width: 0, height: 0 });

    React.useEffect(() => {
        if (!containerRef.current) return;

        const observer = new ResizeObserver((entries) => {
            for (const entry of entries) {
                if (entry.contentRect.width > 0) {
                    setContainerDimensions({
                        width: entry.contentRect.width,
                        height: entry.contentRect.height
                    });
                }
            }
        });

        observer.observe(containerRef.current);
        return () => observer.disconnect();
    }, []);
    const [captureProgress, setCaptureProgress] = React.useState<number | null>(null);
    const [captureText, setCaptureText] = React.useState<string>("");
    const [isCopied, setIsCopied] = React.useState(false);
    const [isAnnotating, setIsAnnotating] = React.useState(false);
    const [isInspecting, setIsInspecting] = React.useState(false);
    const iframeRef = React.useRef<HTMLIFrameElement>(null);

    // Auto-Capture Logic
    const prevStatusRef = React.useRef(status);
    React.useEffect(() => {
        if (prevStatusRef.current === 'generating' && status === 'complete' && onAutoCapture) {
            // Delay to ensure rendering finished
            const timer = setTimeout(async () => {
                const iframe = document.querySelector(`iframe[title="Preview ${id}"]`) as HTMLIFrameElement;
                if (!iframe || !iframe.contentDocument || !iframe.contentDocument.body) return;

                try {
                    const blob = await toBlob(iframe.contentDocument.body, {
                        width: iframe.contentDocument.body.scrollWidth,
                        height: iframe.contentDocument.body.scrollHeight,
                        pixelRatio: 1, // Regular quality for preview
                        fontEmbedCSS: '',
                        cacheBust: true,
                        filter: (node: HTMLElement) => {
                            if (node.tagName === 'SCRIPT') return false;
                            if (node.tagName === 'IMG') {
                                const img = node as HTMLImageElement;
                                if (!img.complete || img.naturalWidth === 0) return false;
                            }
                            return true;
                        },
                        onClone: (clonedDoc: any) => {
                            const style = document.createElement('style');
                            style.innerHTML = `* { animation: none !important; transition: none !important; opacity: 1 !important; transform: none !important; }`;
                            clonedDoc.appendChild(style);
                        }
                    } as any);

                    if (blob) onAutoCapture(blob);

                } catch (e) {
                    console.warn("Auto-capture failed", e);
                }
            }, 3000); // 3s delay for heavy renders
            return () => clearTimeout(timer);
        }
        prevStatusRef.current = status;
    }, [status, id, onAutoCapture]);

    const [processedCode, setProcessedCode] = React.useState('');


    // Update base iframe code and processed code for export
    React.useEffect(() => {
        const timer = setTimeout(() => {
            if (!code) return;

            let newCode = sanitizeGeneratedHtml(code);
            const script = getConsoleScript(id);

            // Inject React/ReactDOM if missing (crucial for Babel/JSX)
            // Switched to cdnjs (Cloudflare) for faster global access and better reliability than unpkg
            const reactCDN = `
                <script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react/18.3.1/umd/react.development.js"></script>
                <script crossorigin src="https://cdnjs.cloudflare.com/ajax/libs/react-dom/18.3.1/umd/react-dom.development.js"></script>
            `;

            // Check for ANY React presence to avoid duplication (including ESM)
            const hasReactRegex = /<script\s+[^>]*src=["'][^"']*react(\.|-|@)[^"']*["'][^>]*>|import\s+React/i;
            const hasReact = hasReactRegex.test(newCode) ||
                newCode.includes('react.development.js') ||
                newCode.includes('react.production.min.js');

            if (!hasReact) {
                // Inject React into the code itself (for export)
                if (newCode.includes('<head>')) {
                    newCode = newCode.replace('<head>', `<head>${reactCDN}`);
                } else if (newCode.includes('<body>')) {
                    newCode = newCode.replace('<body>', `<body>${reactCDN}`);
                } else {
                    newCode = reactCDN + newCode;
                }
            }

            setProcessedCode(newCode);

            // Iframe gets processed code + console script (internal tools)
            let iframeCode = newCode;
            if (iframeCode.includes('<head>')) {
                iframeCode = iframeCode.replace('<head>', `<head>${script}`);
            } else if (iframeCode.includes('<body>')) {
                iframeCode = iframeCode.replace('<body>', `<body>${script}`);
            } else {
                iframeCode = script + iframeCode;
            }

            setBaseIframeCode(iframeCode);
            setIframeLoaded(false);
        }, 1000); // 1s Debounce to prevent network thrashing

        return () => clearTimeout(timer);
    }, [code, id]);

    // ... (rest of component, existing handleScrollshot can stay as is for manual)

    // Annotation Types
    type Rect = { top: number; left: number; width: number; height: number };
    type AnnotationItem = { selector: string; tagName: string; text: string; rect: Rect };

    const [annotations, setAnnotations] = React.useState<AnnotationItem[]>([]);

    // New State for Draft Flow
    const [draftAnnotation, setDraftAnnotation] = React.useState<AnnotationItem | null>(null);

    // Fallback if code is empty/loading
    const hasCode = !!code?.trim() && (status === 'complete' || code.length > 50);

    const handleCopy = (e: React.MouseEvent) => {
        e.stopPropagation();
        const copyToClipboard = (text: string) => {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(text);
            } else {
                // Fallback for mobile devices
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

        // Use processedCode so user gets the React scripts if they were injected
        copyToClipboard(processedCode || code);
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    const handleDownloadSource = (e: React.MouseEvent) => {
        e.stopPropagation();
        // Use processedCode so user gets the React scripts if they were injected
        const blob = new Blob([processedCode || code], { type: 'text/html' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `cnvs-ai-code-${timestamp}.html`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
    };

    const handleScrollshot = async (e: React.MouseEvent) => {
        e.stopPropagation();

        setCaptureProgress(0);
        setCaptureText("Preparing...");

        const interval = setInterval(() => {
            setCaptureProgress(prev => {
                if (prev === null) return null;
                return prev < 90 ? prev + 5 : prev;
            });
        }, 100);

        try {
            // Get iframe content
            const iframe = document.querySelector(`iframe[title="Preview ${id}"]`) as HTMLIFrameElement;
            if (!iframe) {
                throw new Error('Preview not found');
            }

            const html = iframe.getAttribute('srcdoc');
            if (!html) {
                throw new Error('No content to capture');
            }

            // Determine dimensions based on viewport
            let width = 1920;
            let height = 1080;

            if (viewport === 'tablet') {
                width = 1024;
                height = 768;
            } else if (viewport === 'mobile') {
                width = 375;
                height = 667;
            }

            setCaptureText("Capturing...");

            // Call server-side screenshot API
            const response = await fetch('/api/screenshot', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify({ html, width, height }),
            });

            if (!response.ok) {
                const error = await response.json();
                throw new Error(error.error || 'Screenshot failed');
            }

            const data = await response.json();

            if (!data.success) {
                throw new Error(data.error || 'Screenshot failed');
            }

            // Download the image
            const link = document.createElement('a');
            link.download = `scrollshot-${viewport || 'desktop'}-${timestamp}.png`;
            link.href = `data:image/png;base64,${data.image}`;
            link.click();

            setCaptureProgress(100);
            setTimeout(() => setCaptureProgress(null), 500);
            clearInterval(interval);

        } catch (err: any) {
            console.error('[SCROLLSHOT] Failed:', err);
            setCaptureText("Failed");
            setTimeout(() => setCaptureProgress(null), 1000);
            clearInterval(interval);
        }
    };

    // Change Request Handlers
    const handleAddDraft = () => {
        if (draftAnnotation && draftAnnotation.text.trim()) {
            setAnnotations(prev => [...prev, { ...draftAnnotation }]);
            setDraftAnnotation(null);
        }
    };

    const handleCancelDraft = () => {
        setDraftAnnotation(null);
    };

    const handleDeleteAnnotation = (idx: number) => {
        setAnnotations(prev => prev.filter((_, i) => i !== idx));
    };

    const handleSubmit = () => {
        if (annotations.length > 0 && onAnnotate) {
            onAnnotate(annotations.map(({ selector, tagName, text }) => ({ selector, tagName, text })));
            setIsAnnotating(false);
            setAnnotations([]);
        }
    };

    // Inspector Mode - Prepare srcDoc with Inspector Script
    const getInspectorSrcDoc = (currentCode: string) => {
        if (!currentCode) return "";

        const inspectorScript = `
            <style>
                * { cursor: crosshair !important; }
                .cnvs-hovered {
                    outline: 2px solid #3b82f6 !important;
                    background: rgba(59, 130, 246, 0.1) !important;
                    box-shadow: 0 0 0 4px rgba(59, 130, 246, 0.1);
                    position: relative;
                    z-index: 10000;
                }
                /* Disable interaction */
                /* ERROR FIX: We MUST NOT use pointer-events: none because it prevents mouseover events on the element itself. */
                /* Instead, we rely on event capturing to stop clicks. */
                a, button, input, [role="button"] { cursor: alias !important; }
                
                /* Hover tooltip */
                .cnvs-tooltip {
                    position: fixed;
                    background: rgba(0, 0, 0, 0.9);
                    color: white;
                    padding: 6px 12px;
                    border-radius: 6px;
                    font-size: 12px;
                    font-family: system-ui, -apple-system, sans-serif;
                    pointer-events: none;
                    z-index: 100000;
                    white-space: nowrap;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
                }
            </style>
            <script>
                // Wait for React to finish rendering before initializing inspector
                setTimeout(function() {
                    let hoveredEl = null;
                    let tooltip = null;
                    
                    // Create tooltip element
                    tooltip = document.createElement('div');
                    tooltip.className = 'cnvs-tooltip';
                    tooltip.style.display = 'none';
                    document.body.appendChild(tooltip);
                    
                    // Helper: DOM to JSX Converter
                    const getJSX = (originalEl) => {
                        console.log('Inspector: Generating JSX for', originalEl.tagName);
                        
                        // Use a clone to manipulate attributes safely
                        const el = originalEl.cloneNode(true);
                        const propsMap = new Map();
                        let injectionIdCounter = 0;

                        // Recursive function to process elements
                        const processElement = (currentEl) => {
                            let propsToInject = '';

                            // 1. Handle Framer Motion Data Attributes
                            const motionAttr = currentEl.getAttribute('data-motion-props');
                            if (motionAttr) {
                                try {
                                    const props = JSON.parse(motionAttr);
                                    
                                    // Helper to restore Infinity from string 'Infinity'
                                    const restoreInfinity = (obj) => {
                                        Object.keys(obj).forEach(key => {
                                            if (obj[key] === 'Infinity') {
                                                obj[key] = Infinity; // Use the actual constant for code generation? 
                                                // Wait, for generated CODE string we need the text "Infinity" (unquoted)
                                                // But JSON.stringify below will re-quote it. 
                                                // So we must handle this during stringification.
                                            } else if (typeof obj[key] === 'object' && obj[key] !== null) {
                                                restoreInfinity(obj[key]);
                                            }
                                        });
                                    };
                                    // Actually, we need a custom stringifier for the code generation part.
                                    // Standard JSON.stringify will quote "Infinity".
                                    // So let's generate the string, then unquote "Infinity" with regex.
                                    
                                    Object.keys(props).forEach(key => {
                                        let jsonValue = JSON.stringify(props[key]);
                                        // Fix: Unquote "Infinity" string to make it a JS constant
                                        jsonValue = jsonValue.replace(/"Infinity"/g, 'Infinity');
                                        propsToInject += ' ' + key + '={' + jsonValue + '}';
                                    });
                                    currentEl.removeAttribute('data-motion-props');
                                } catch (e) {
                                    console.error('Inspector: Failed to parse motion props', e);
                                }
                            }

                            // 2. Handle Inline Styles (Convert string to React Object)
                            // React throws if we pass style="...", so we must convert to style={{...}}
                            if (currentEl.hasAttribute('style')) {
                                const styleObj = {};
                                let hasStyles = false;
                                
                                // Iterate over the style declaration
                                const styleLen = currentEl.style.length;
                                for (let i = 0; i < styleLen; i++) {
                                    const propName = currentEl.style[i];
                                    const propValue = currentEl.style.getPropertyValue(propName);
                                    
                                    // Helper: kebab-case to camelCase (e.g. background-color -> backgroundColor)
                                    const camelName = propName.replace(/-([a-z])/g, (g) => g[1].toUpperCase());
                                    
                                    if (propValue) {
                                        styleObj[camelName] = propValue;
                                        hasStyles = true;
                                    }
                                }

                                if (hasStyles) {
                                    propsToInject += ' style={' + JSON.stringify(styleObj) + '}';
                                    currentEl.removeAttribute('style'); // Remove the string attribute
                                }
                            }

                            // 3. Inject collected props (Motion + Style) using placeholder strategy
                            if (propsToInject) {
                                const id = 'props-' + (injectionIdCounter++);
                                propsMap.set(id, propsToInject);
                                currentEl.setAttribute('data-jsx-inject', id);
                            }

                            // 4. Upgrade to Motion Component if needed (only if motion props refer to it)
                            // Or if we just have styles, we might keep it as div? 
                            // Actually, if we injected motion props, we MUST rename. 
                            // If only styles, we can keep tag name.
                            // BUT our logic handles renaming below.
                            
                            if (motionAttr) { 
                                // Rename logic for Motion
                                const newTag = document.createElement('motion.' + currentEl.tagName.toLowerCase());
                                Array.from(currentEl.attributes).forEach(attr => newTag.setAttribute(attr.name, attr.value));
                                while (currentEl.firstChild) newTag.appendChild(currentEl.firstChild);
                                currentEl.parentNode.replaceChild(newTag, currentEl);
                                Array.from(newTag.children).forEach(processElement); // Process new children
                                return;
                            }

                            // Process children if not replaced
                            Array.from(currentEl.children).forEach(processElement);
                        };

                        // Process the tree (handle root specially if needed)
                        // If root itself needs replacement, we can't use replaceChild on parent.
                        // So we wrap it in a dummy
                        const wrapper = document.createElement('div');
                        wrapper.appendChild(el);
                        processElement(el);

                        // Get HTML from the wrapper's first child (our modified tree)
                        let html = wrapper.innerHTML;

                        // 2. Inject the stored props (Replacing placeholders)
                        propsMap.forEach((value, id) => {
                            // Replace data-jsx-inject="id" with the raw props string
                            // We use a regex to catch the full attribute syntax
                            const regex = new RegExp('data-jsx-inject="' + id + '"', 'g');
                            html = html.replace(regex, value.trim());
                        });

                        // 3. React Attribute Normalization
                        html = html.replace(/\\bclass="/g, 'className="');
                        html = html.replace(/\\btabindex="/g, 'tabIndex="');
                        html = html.replace(/\\bstroke-width="/g, 'strokeWidth="');
                        html = html.replace(/\\bstroke-linecap="/g, 'strokeLinecap="');
                        html = html.replace(/\\bstroke-linejoin="/g, 'strokeLinejoin="');
                        html = html.replace(/\\bfill-rule="/g, 'fillRule="');
                        html = html.replace(/\\bclip-rule="/g, 'clipRule="');
                        html = html.replace(/\\bclip-path="/g, 'clipPath="');
                        
                        // 4. Close self-closing tags
                        html = html.replace(/<img(.*?)>/g, '<img$1 />');
                        html = html.replace(/<input(.*?)>/g, '<input$1 />');
                        html = html.replace(/<br>/g, '<br />');
                        html = html.replace(/<hr>/g, '<hr />');
                        
                        // 5. Clean injection classes
                        html = html.replace(/ cnvs-hovered/g, '');
                        html = html.replace(/cnvs-hovered /g, '');

                        return html;
                    };
                    
                    // Check if element is likely part of an interactive component
                    const isInteractiveComponent = (el) => {
                        if (!el) return false;
                        const hasRole = el.hasAttribute('role');
                        const hasDataAttr = Array.from(el.attributes).some(attr => 
                            attr.name.startsWith('data-') && 
                            (attr.value.includes('menu') || 
                             attr.value.includes('modal') || 
                             attr.value.includes('dropdown') ||
                             attr.value.includes('search'))
                        );
                        const hasInteractiveClass = el.className && typeof el.className === 'string' && 
                            (el.className.includes('menu') || 
                             el.className.includes('modal') || 
                             el.className.includes('dropdown') ||
                             el.className.includes('search') ||
                             el.className.includes('dialog'));
                        return hasRole || hasDataAttr || hasInteractiveClass;
                    };
                    
                    // Extract computed CSS for the element and its children (targeting Tailwind classes)
                    const extractCSS = (rootEl) => {
                        const usedClasses = new Set();
                        // Recursive scan
                        const scan = (el) => {
                            if (el.classList) {
                                el.classList.forEach(c => usedClasses.add(c));
                            }
                            Array.from(el.children).forEach(scan);
                        };
                        scan(rootEl);

                        let extractedRules = new Set();
                        let cssOutput = '';
                        
                        Array.from(document.styleSheets).forEach(sheet => {
                            try {
                                // Skip if not accessible (CORS)
                                if (!sheet.cssRules) return;
                                
                                Array.from(sheet.cssRules).forEach(rule => {
                                    if (rule.type === 1) { // CSSStyleRule
                                        const selector = rule.selectorText;
                                        // Check if this rule applies to any of our used classes
                                        // Tailwind classes are usually escaped in selectors e.g. .w-\[10px\]
                                        for (const cls of usedClasses) {
                                            // Escape class name for CSS selector matching
                                            // We manually escape common Tailwind chars if CSS.escape isn't perfect for this context
                                            // But CSS.escape is standard.
                                            // We look for the class explicitly in the selector
                                            if (selector && selector.includes(CSS.escape(cls))) {
                                                if (!extractedRules.has(rule.cssText)) {
                                                    extractedRules.add(rule.cssText);
                                                    cssOutput += rule.cssText + '\\n';
                                                }
                                                break; // Found a match for this rule, move to next rule
                                            }
                                        }
                                    } else if (rule.type === 4) { // CSSMediaRule (media queries)
                                        // TODO: filtering media queries is harder, we might just include them if they contain relevant classes
                                        // For now, simpler approach: if rule text contains any escaped class
                                        let relevant = false;
                                        for (const cls of usedClasses) {
                                            if (rule.cssText.includes(CSS.escape(cls))) {
                                                relevant = true;
                                                break;
                                            }
                                        }
                                        if (relevant) {
                                            cssOutput += rule.cssText + '\\n';
                                        }
                                    } else if (rule.type === 7) { // CSSKeyframesRule
                                        // Include all keyframes for now if we can't easily filter
                                        // Or better, check if the animation name is used. 
                                        // Tailwind animations: animate-spin -> .animate-spin { animation: spin ... }
                                        // So we extract .animate-spin rule first, then see it uses 'spin'.
                                        // This is getting complex. 
                                        // Simplification: Just dump all keyframes? No, might be too much.
                                        // For now, let's just include keyframes as they are often required for interactions.
                                        cssOutput += rule.cssText + '\\n';
                                    }
                                });
                            } catch (e) {
                                // console.warn('Access denied to stylesheet', e);
                            }
                        });
                        
                        return cssOutput;
                    };

                    document.addEventListener('mouseover', function(e) {
                        if (e.target.tagName === 'HTML' || e.target.tagName === 'BODY' || e.target.id === 'root') return;
                        if (hoveredEl) hoveredEl.classList.remove('cnvs-hovered');
                        hoveredEl = e.target;
                        hoveredEl.classList.add('cnvs-hovered');
                        
                        // Update tooltip
                        if (tooltip) {
                            // Check if this or any parent is an interactive component
                            let hasInteractiveParent = false;
                            let curr = e.target;
                            while (curr && curr.tagName !== 'BODY' && curr.id !== 'root') {
                                if (isInteractiveComponent(curr)) {
                                    hasInteractiveParent = true;
                                    break;
                                }
                                curr = curr.parentElement;
                            }
                            
                            if (hasInteractiveParent) {
                                tooltip.innerHTML = '<kbd style="background: rgba(255,255,255,0.2); padding: 2px 6px; border-radius: 3px; font-size: 11px;">Shift</kbd> + Click for full component';
                            } else {
                                tooltip.textContent = 'Click to select';
                            }
                            tooltip.style.display = 'block';
                        }
                        
                        e.stopPropagation();
                    }, true);

                    document.addEventListener('mouseout', function(e) {
                        if (hoveredEl) {
                            hoveredEl.classList.remove('cnvs-hovered');
                            hoveredEl = null;
                        }
                        if (tooltip) {
                            tooltip.style.display = 'none';
                        }
                    }, true);

                    document.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        
                        // Get the actual deepest element under the cursor
                        const x = e.clientX;
                        const y = e.clientY;
                        const elementsAtPoint = document.elementsFromPoint(x, y);
                        
                        // Find the target: Since we removed pointer-events: none, the elementAtPoint[0] 
                        // IS the element we want (even if it has cnvs-hovered class, document.elementsFromPoint returns it).
                        // We just need to make sure we don't select the tooltip itself if it ever gets in the way.
                        
                        let targetElement = elementsAtPoint.find(el => 
                            !el.classList.contains('cnvs-tooltip') && 
                            el.tagName !== 'HTML' && 
                            el.tagName !== 'BODY' &&
                            el.id !== 'root'
                        ) || e.target;
                        
                        // If Shift key is held, find the nearest interactive parent
                        if (e.shiftKey) {
                            let curr = targetElement;
                            while (curr && curr.tagName !== 'BODY' && curr.id !== 'root') {
                                if (isInteractiveComponent(curr)) {
                                    targetElement = curr;
                                    break;
                                }
                                curr = curr.parentElement;
                            }
                        }
                        
                        if (targetElement && targetElement.id !== 'root' && targetElement.tagName !== 'BODY') {
                            const code = getJSX(targetElement);
                            const css = extractCSS(targetElement);
                            
                            // Calculate Breadcrumbs (Up to 4 levels)
                            const hierarchy = [];
                            let curr = targetElement;
                            while (curr && curr.tagName !== 'BODY' && curr.id !== 'root' && hierarchy.length < 4) {
                                hierarchy.push({
                                    tag: curr.tagName.toLowerCase(),
                                    code: getJSX(curr),
                                    css: extractCSS(curr)
                                });
                                curr = curr.parentElement;
                            }
                            
                            // Send to Parent
                            window.parent.postMessage({
                                type: 'ELEMENT_SELECTED',
                                payload: {
                                    tagName: targetElement.tagName.toLowerCase(),
                                    code: code,
                                    css: css,
                                    hierarchy: hierarchy
                                }
                            }, '*');
                        }
                    }, true);
                }, 500); // Wait 500ms for React to render
            </script>
        `;

        return currentCode.replace('</body>', inspectorScript + '</body>');
    };

    // Toggle inspector mode (now just toggles state, srcDoc handles the rest)
    const toggleInspectMode = () => {
        setIsInspecting(!isInspecting);
        // If turning on inspector, turn off annotation
        if (!isInspecting && isAnnotating) {
            setIsAnnotating(false);
            setAnnotations([]);
            setDraftAnnotation(null);
        }
    };

    // Prepare srcDoc with Annotation Script
    const getAnnotatedSrcDoc = (currentCode: string) => {
        if (!currentCode) return "";
        let src = currentCode;

        const annotationScript = `
            <style>
                .cnvs-highlight {
                    outline: 2px solid #a855f7 !important;
                    cursor: pointer !important;
                    position: relative;
                }
                .cnvs-selected {
                    outline: 2px dashed #22c55e !important;
                    background: rgba(34, 197, 94, 0.1) !important;
                }
            </style>
            <script>
                (function() {
                    let hoveredEl = null;
                    
                    document.addEventListener('mouseover', function(e) {
                         if (e.target.tagName === 'HTML' || e.target.tagName === 'BODY') return;
                         if (hoveredEl) hoveredEl.classList.remove('cnvs-highlight');
                         hoveredEl = e.target;
                         hoveredEl.classList.add('cnvs-highlight');
                         e.stopPropagation();
                    }, true);

                    document.addEventListener('mouseout', function(e) {
                         if (hoveredEl) {
                             hoveredEl.classList.remove('cnvs-highlight');
                             hoveredEl = null;
                         }
                    }, true);

                    document.addEventListener('click', function(e) {
                        e.preventDefault();
                        e.stopPropagation();
                        if (e.target) {
                             const rect = e.target.getBoundingClientRect();
                             
                             // Generate a unique selector (simplified)
                             let selector = e.target.tagName.toLowerCase();
                             if (e.target.id) selector += '#' + e.target.id;
                             else if (e.target.className && typeof e.target.className === 'string') {
                                 // Simple class selector
                                 const classes = e.target.className.split(' ').filter(c => !c.startsWith('cnvs-')).join('.');
                                 if (classes) selector += '.' + classes;
                             }
                             
                             // Add text hint
                             window.parent.postMessage({
                                 type: 'ANNOTATION_CLICK',
                                 selector,
                                 tagName: e.target.tagName,
                                 rect: {
                                     top: rect.top,
                                     left: rect.left,
                                     width: rect.width,
                                     height: rect.height
                                 }
                             }, '*');
                        }
                    }, true);
                })();
            </script>
        `;

        return src.replace('</body>', annotationScript + '</body>');
    };

    // Handle Iframe Messages (from annotation script)
    React.useEffect(() => {
        const handleMessage = (event: MessageEvent) => {
            if (event.data && event.data.type === 'ANNOTATION_CLICK' && isActive && isAnnotating) {
                // We received a click from the iframe.
                // We need to position our Draft Input relative to the iframe.
                // The 'rect' is relative to the iframe viewport.
                setDraftAnnotation({
                    selector: event.data.selector,
                    tagName: event.data.tagName,
                    text: '',
                    rect: event.data.rect
                });
            }
        };
        window.addEventListener('message', handleMessage);
        return () => window.removeEventListener('message', handleMessage);
    }, [isActive, isAnnotating]);


    // Framer Motion Variants
    const variants = {
        card: {
            scale: scale,
            borderRadius: 16,
            boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1), 0 2px 4px -1px rgba(0, 0, 0, 0.06)'
        },
        fullscreen: {
            scale: 1,
            borderRadius: 0,
            boxShadow: 'none'
        }
    };

    const injectLinkInterceptor = (html: string) => {
        if (!html) return "";
        const interceptorScript = `
            <script>
                document.addEventListener('click', function(e) {
                    const anchor = e.target.closest('a');
                    if (anchor) {
                        e.preventDefault();
                        e.stopPropagation();
                        const href = anchor.getAttribute('href');
                        if (href && (href.startsWith('http') || href.startsWith('//'))) {
                            window.open(href, '_blank');
                        } else {
                            console.log('Navigation prevented in sandbox:', href);
                        }
                    }
                }, true);
            </script>
        `;
        return html.replace('</body>', interceptorScript + '</body>');
    };

    const rawSrcDoc = isInspecting ? getInspectorSrcDoc(baseIframeCode) : (isAnnotating ? getAnnotatedSrcDoc(baseIframeCode) : baseIframeCode);
    const iframeSrcDoc = injectLinkInterceptor(rawSrcDoc);

    return (
        <motion.div
            initial={false}
            animate={variant}
            variants={variants}
            className={`bg-card border border-border overflow-hidden flex flex-col relative group shadow-sm ${isActive ? 'ring-1 ring-ring' : ''}`}
            style={{
                width: '100%',
                height: '100%'
            }}
            // Removing layoutId for card variant to prevent jitter during parent re-renders/layout projections
            layoutId={variant === 'fullscreen' ? id : undefined}
            whileHover={{}}
            transition={{ duration: 0.2 }}
        >
            {/* Header */}
            <div
                className="h-10 border-b border-border bg-card flex items-center justify-between px-3 shrink-0"
                onPointerDown={(e) => {
                    console.log('[HEADER] onPointerDown fired, variant:', variant, 'dragControls:', !!dragControls);
                    // Enable drag from header in card mode
                    if (variant === 'card' && dragControls) {
                        console.log('[HEADER] Starting drag');
                        dragControls.start(e);
                    }
                    // Prevent drag in fullscreen mode
                    if (variant === 'fullscreen') e.stopPropagation();
                }}
            >
                <div className="flex items-center gap-2">
                    <div className={`w-2 h-2 rounded-full ${status === 'generating' ? 'bg-yellow-500 animate-pulse' : 'bg-green-500'}`} />
                    <span className="text-xs font-mono text-muted-foreground truncate max-w-[150px]">
                        {status === 'generating' ? 'Generating...' : `v${timestamp.toString().slice(-4)}`}
                    </span>
                </div>
                <div className="flex items-center gap-1">
                    {variant === 'card' && (
                        <button
                            onClick={(e) => {
                                e.stopPropagation();
                                onClick();
                            }}
                            onTouchEnd={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                onClick();
                            }}
                            className="p-2 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors mr-1"
                            style={{ touchAction: 'none' }}
                            title="Focus Mode"
                        >
                            <Maximize2 className="w-4 h-4" />
                        </button>
                    )}
                    {/* Fullscreen Toggle Button */}
                    {/* Fullscreen Toggle Button */}
                    {variant === 'fullscreen' && onToggleFullscreen && (
                        <button
                            onClick={(e) => { e.stopPropagation(); onToggleFullscreen(); }}
                            className="p-2 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors mr-2"
                            title={isFullscreen ? "Minimize" : "Maximize"}
                        >
                            {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                        </button>
                    )}

                    {variant === 'fullscreen' && tab === 'design' && (
                        <>
                            <button
                                onClick={() => setIsAnnotating(!isAnnotating)}
                                className={`p-2 rounded transition-colors flex items-center gap-1 ${isAnnotating ? 'bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
                                title={isAnnotating ? "Cancel Annotation" : "Annotate"}
                            >
                                {isAnnotating ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
                            </button>
                            <button
                                onClick={toggleInspectMode}
                                className={`p-2 rounded transition-colors flex items-center gap-1 ${isInspecting ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300' : 'hover:bg-muted text-muted-foreground hover:text-foreground'}`}
                                title={isInspecting ? "Exit Inspector" : "Inspect Elements"}
                            >
                                {isInspecting ? <X className="w-3.5 h-3.5" /> : <MousePointer2 className="w-3.5 h-3.5" />}
                            </button>
                            <div className="w-px h-3 bg-border mx-1" />
                        </>
                    )}


                    <div className="flex bg-muted rounded-lg p-1 ml-2">
                        <button
                            onClick={(e) => { e.stopPropagation(); setTab('design'); }}
                            className={`px-3 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${tab === 'design' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                            title="Switch to Design View"
                        >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Design</span>
                        </button>
                        {(viewport === 'desktop' || !viewport) && (
                            <button
                                onClick={(e) => { e.stopPropagation(); setTab('code'); }}
                                className={`px-3 py-1 rounded-md text-xs font-medium transition-all flex items-center gap-1.5 ${tab === 'code' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                title="Switch to Code"
                            >
                                <CodeIcon className="w-3.5 h-3.5" />
                                <span className="hidden sm:inline">Code</span>
                            </button>
                        )}
                    </div>

                    {tab === 'design' && (
                        <>
                            {/* Viewport View Toggle (Fullscreen Only, Hidden on Mobile) */}
                            {variant === 'fullscreen' && onViewportChange && !isMobile && (
                                <div className="flex bg-muted rounded-lg p-0.5 ml-2 border border-border">
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onViewportChange('mobile'); }}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        className={`p-1.5 rounded transition-colors ${viewport === 'mobile' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        title="Mobile View"
                                    >
                                        <Smartphone className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onViewportChange('tablet'); }}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        className={`p-1.5 rounded transition-colors ${viewport === 'tablet' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        title="Tablet View"
                                    >
                                        <Tablet className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                        onClick={(e) => { e.stopPropagation(); onViewportChange('desktop'); }}
                                        onPointerDown={(e) => e.stopPropagation()}
                                        className={`p-1.5 rounded transition-colors ${viewport === 'desktop' ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                        title="Desktop View"
                                    >
                                        <Monitor className="w-3.5 h-3.5" />
                                    </button>
                                </div>
                            )}

                            {variant === 'fullscreen' && (
                                <>
                                    <div className="w-px h-3 bg-border mx-2" />

                                    <div className="flex items-center gap-1 bg-muted/50 p-1 rounded-lg">
                                        <button
                                            onClick={handleScrollshot}
                                            disabled={captureProgress !== null}
                                            className="p-2 rounded-md transition-all relative hover:bg-background/80 hover:shadow-sm text-muted-foreground hover:text-foreground disabled:cursor-wait"
                                            title={captureProgress !== null ? captureText : "Download Scrollshot"}
                                        >
                                            {captureProgress !== null && (
                                                <svg className="absolute inset-0 w-full h-full" style={{ transform: 'rotate(-90deg)' }}>
                                                    <circle
                                                        cx="50%"
                                                        cy="50%"
                                                        r="45%"
                                                        fill="none"
                                                        stroke="currentColor"
                                                        strokeWidth="2"
                                                        strokeDasharray={`${captureProgress * 2.83} 283`}
                                                        className="text-primary transition-all duration-300"
                                                    />
                                                </svg>
                                            )}
                                            <Camera className="w-4 h-4 relative z-10" />
                                        </button>
                                        <button
                                            onClick={handleDownloadSource}
                                            className="p-1.5 hover:bg-background/80 hover:shadow-sm text-muted-foreground hover:text-foreground rounded-md transition-colors"
                                            title="Download Source HTML"
                                        >
                                            <Download className="w-4 h-4" />
                                        </button>
                                    </div>
                                </>
                            )}
                        </>
                    )}

                    {tab === 'code' && variant === 'fullscreen' && (
                        <>
                            <div className="w-px h-3 bg-border mx-2" />
                            <button
                                onClick={handleDownloadSource}
                                className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                                title="Download Source HTML"
                            >
                                <Download className="w-4 h-4" />
                            </button>
                        </>
                    )}

                    {variant === 'fullscreen' && (
                        <>
                            <div className="w-px h-3 bg-border mx-1" />
                            <button
                                onClick={handleCopy}
                                className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                                title="Copy Code"
                            >
                                {isCopied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
                            </button>

                            {variant === 'fullscreen' && !isMobile && (
                                <button
                                    onClick={(e) => { e.stopPropagation(); onClick(); }}
                                    className="p-1.5 hover:bg-muted text-muted-foreground hover:text-foreground rounded transition-colors"
                                    title="Back to Canvas"
                                >
                                    <Grid className="w-4 h-4" />
                                </button>
                            )}
                        </>
                    )}

                    {!isAnnotating && variant === 'card' && tab === 'design' && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={(e) => { e.stopPropagation(); setIsAnnotating(true); setTab('design'); }}
                                className={`p-1.5 hover:bg-gray-100 text-gray-400 hover:text-purple-600 rounded transition-colors ${onAnnotate ? '' : 'hidden'}`}
                                title="Annotate Design"
                            >
                                <Pencil className="w-4 h-4" />
                            </button>
                            <button
                                onClick={handleCopy}
                                className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-black rounded transition-colors"
                                title="Copy Code"
                            >
                                {isCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                            </button>
                        </div>
                    )}

                    {variant === 'card' && tab === 'code' && (
                        <div className="flex items-center gap-2">
                            <button
                                onClick={handleDownloadSource}
                                className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-black rounded transition-colors"
                                title="Download Source HTML"
                            >
                                <Download className="w-4 h-4" />
                            </button>
                            <button
                                onClick={handleCopy}
                                className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-black rounded transition-colors"
                                title="Copy Code"
                            >
                                {isCopied ? <Check className="w-4 h-4 text-green-600" /> : <Copy className="w-4 h-4" />}
                            </button>
                        </div>
                    )}

                    {isAnnotating && variant === 'card' && tab === 'design' && (
                        <button
                            onClick={(e) => { e.stopPropagation(); setIsAnnotating(false); setAnnotations([]); setDraftAnnotation(null); }}
                            className="p-1.5 hover:bg-gray-100 text-gray-400 hover:text-red-600 rounded transition-colors"
                            title="Cancel Annotation"
                        >
                            <X className="w-4 h-4" />
                        </button>
                    )}
                </div>
            </div>

            {/* Content Area */}
            <div
                ref={containerRef}
                className={`flex-1 bg-card relative overflow-auto flex flex-col ${(viewport !== 'desktop' || isMobile) ? 'items-center' : ''} ${(isMobile && (viewport === 'desktop' || viewport === 'tablet')) ? 'justify-center p-8' : ''} `}
                onPointerDown={(e) => e.stopPropagation()}
                onWheel={(e) => e.stopPropagation()}
            >
                <div className="relative flex-1" style={{ height: variant === 'card' ? 350 : '100%' }}>
                    {/* Only show Design if we have code AND we are not generating (unless it's a complete status) */}
                    {/* Wait, if status is 'generating', we want to show loading IF tab is design. */}
                    {/* If tab is code, we show code even if generating. */}

                    {tab === 'design' && (
                        <div className="relative w-full h-full">
                            {/* Actual Iframe Renderer with Loading Overlay */}
                            {(() => {
                                // We mostly render the viewport frame if we have code OR if we are generating (to show skeleton in frame)
                                // But if we have NO code and are NOT generating, we show the 'Initializing' spinner separately below.
                                const shouldRenderFrame = hasCode || status === 'generating';

                                if (!shouldRenderFrame) return null;

                                const renderViewport = () => {
                                    if (variant === 'card') {
                                        return {
                                            containerClass: 'relative shadow-sm bg-white w-full h-full border border-border',
                                            useScaling: false
                                        };
                                    }

                                    if (variant === 'fullscreen') {
                                        // On mobile: use scaled viewports with borders
                                        // On desktop: use full-width viewports like before
                                        if (isMobile) {
                                            if (viewport === 'desktop') {
                                                // Mobile - Desktop viewport: Show 1920x1080 scaled down to fit
                                                const cw = typeof window !== 'undefined' ? Math.min(window.innerWidth * 0.9, 1200) : 1200;
                                                const ch = cw * (9 / 16); // 16:9 aspect ratio
                                                const sc = cw / 1920;

                                                return {
                                                    containerClass: 'relative shadow-sm bg-white border-2 border-gray-300 dark:border-gray-700 overflow-hidden shrink-0',
                                                    containerStyle: { width: `${cw}px`, height: `${ch}px` },
                                                    iframeWidth: 1920,
                                                    iframeHeight: 1080,
                                                    scale: sc,
                                                    useScaling: true
                                                };
                                            } else if (viewport === 'tablet') {
                                                // Mobile - Tablet viewport: Show 1024x768 scaled down to fit
                                                const cw = typeof window !== 'undefined' ? Math.min(window.innerWidth * 0.85, 800) : 800;
                                                const ch = cw * (3 / 4); // 4:3 aspect ratio
                                                const sc = cw / 1024;

                                                return {
                                                    containerClass: 'relative shadow-sm bg-white border-2 border-gray-300 dark:border-gray-700 overflow-hidden rounded-lg shrink-0',
                                                    containerStyle: { width: `${cw}px`, height: `${ch}px` },
                                                    iframeWidth: 1024,
                                                    iframeHeight: 768,
                                                    scale: sc,
                                                    useScaling: true
                                                };
                                            } else {
                                                // Mobile - Mobile viewport
                                                return {
                                                    containerClass: 'relative shadow-sm bg-gray-800 h-[calc(100%-4rem)] aspect-[9/16] my-6 rounded-[24px] border-[4px] border-gray-800 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden isolation-isolate transform-gpu ring-1 ring-inset ring-gray-800',
                                                    useScaling: false
                                                };
                                            }
                                        } else {
                                            // Desktop: Full-width viewports (original behavior)
                                            if (viewport === 'desktop') {
                                                return {
                                                    containerClass: 'relative shadow-sm bg-white w-full h-full border-none',
                                                    useScaling: false
                                                };
                                            } else if (viewport === 'tablet') {
                                                // Responsive Tablet Logic (Always Active)
                                                const TABLET_WIDTH = 768;
                                                const PADDING_X = 64; // Horizontal buffer
                                                const PADDING_Y = 48; // Vertical buffer (my-6 = 1.5rem * 2 = 3rem = 48px)

                                                // Calculate Scale based on Width ONLY
                                                // We default to scale 1 if container is large enough
                                                // Using containerDimenions from state
                                                const cWidth = containerDimensions.width || 800;
                                                const cHeight = containerDimensions.height || 600;

                                                const availableWidth = Math.max(cWidth - PADDING_X, 320);
                                                const scale = Math.min(1, availableWidth / TABLET_WIDTH);

                                                // Visual Size (what it takes up on screen)
                                                const visualHeight = Math.max(cHeight - PADDING_Y, 400);

                                                // Internal Height (pre-scale)
                                                const iframeHeight = visualHeight / scale;

                                                return {
                                                    containerClass: 'relative shadow-sm bg-gray-800 my-6 rounded-xl border-[4px] border-gray-800 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden isolation-isolate transform-gpu ring-1 ring-inset ring-gray-800',
                                                    containerStyle: {
                                                        width: `${TABLET_WIDTH * scale}px`, // visual width
                                                        height: `${visualHeight}px`
                                                    },
                                                    iframeWidth: TABLET_WIDTH,
                                                    iframeHeight: iframeHeight,
                                                    scale,
                                                    useScaling: true
                                                };
                                            } else {
                                                // Mobile viewport on desktop
                                                return {
                                                    containerClass: 'relative shadow-sm bg-gray-800 h-[calc(100%-4rem)] aspect-[9/16] my-6 rounded-[24px] border-[4px] border-gray-800 shadow-[0_1px_3px_rgba(0,0,0,0.1),0_1px_2px_rgba(0,0,0,0.06)] overflow-hidden isolation-isolate transform-gpu ring-1 ring-inset ring-gray-800',
                                                    useScaling: false
                                                };
                                            }
                                        }
                                    }
                                    return { containerClass: 'relative shadow-sm', useScaling: false };
                                };

                                const config = renderViewport();

                                return (
                                    <div
                                        className={config.containerClass}
                                        style={config.containerStyle}
                                    >
                                        {config.useScaling ? (
                                            // Scaled iframe container
                                            <div className="w-full h-full overflow-hidden relative">
                                                <div
                                                    style={{
                                                        width: `${config.iframeWidth}px`,
                                                        height: `${config.iframeHeight}px`,
                                                        transform: `scale(${config.scale})`,
                                                        transformOrigin: 'top left',
                                                    }}
                                                >
                                                    {/* Iframe if we have code */}
                                                    {hasCode && (
                                                        <iframe
                                                            ref={iframeRef}
                                                            srcDoc={iframeSrcDoc}
                                                            onLoad={() => setIframeLoaded(true)}
                                                            className={`w-full h-full bg-white ${isDragging ? 'pointer-events-none' : ''}`}
                                                            sandbox="allow-scripts allow-forms allow-modals allow-popups"
                                                            title={`Preview ${id}`}
                                                        />
                                                    )}
                                                </div>
                                            </div>
                                        ) : (
                                            // Normal iframe
                                            hasCode && (
                                                <iframe
                                                    ref={iframeRef}
                                                    srcDoc={iframeSrcDoc}
                                                    onLoad={() => setIframeLoaded(true)}
                                                    className={`w-full h-full bg-white ${isDragging ? 'pointer-events-none' : ''}`}
                                                    sandbox="allow-scripts allow-forms allow-modals allow-popups"
                                                    title={`Preview ${id}`}
                                                />
                                            )
                                        )}

                                        {/* Loading Skeleton - Positioned INSIDE the device frame */}
                                        {(status === 'generating' || !iframeLoaded) && (
                                            <div className="absolute inset-0 z-10 w-full h-full bg-white dark:bg-zinc-950 p-4 md:p-8 flex flex-col gap-6 overflow-hidden">
                                                {/* Header Skeleton */}
                                                <div className="flex items-center justify-between animate-pulse">
                                                    <div className="h-8 w-32 bg-gray-200 dark:bg-zinc-800 rounded-lg" />
                                                    <div className="flex gap-4">
                                                        <div className="h-8 w-20 bg-gray-200 dark:bg-zinc-800 rounded-lg hidden sm:block" />
                                                        <div className="h-8 w-8 bg-gray-200 dark:bg-zinc-800 rounded-full" />
                                                    </div>
                                                </div>

                                                {/* Hero Section Skeleton */}
                                                <div className="w-full h-64 bg-gray-100 dark:bg-zinc-900 rounded-xl flex items-center justify-center border border-dashed border-gray-200 dark:border-zinc-800 animate-pulse">
                                                    <div className="flex flex-col items-center gap-4 w-full px-8 opacity-50">
                                                        <div className="h-8 w-3/4 bg-gray-200 dark:bg-zinc-800 rounded-lg" />
                                                        <div className="h-4 w-1/2 bg-gray-200 dark:bg-zinc-800 rounded-lg" />
                                                    </div>
                                                </div>

                                                {/* Content Grid Skeleton */}
                                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6 flex-1 animate-pulse">
                                                    {[1, 2, 3].map((i) => (
                                                        <div key={i} className="h-full min-h-[150px] bg-gray-100 dark:bg-zinc-900 rounded-xl border border-gray-200 dark:border-zinc-800 p-4 flex flex-col gap-3">
                                                            <div className="h-32 w-full bg-gray-200 dark:bg-zinc-800 rounded-lg mb-2" />
                                                            <div className="h-4 w-3/4 bg-gray-200 dark:bg-zinc-800 rounded" />
                                                            <div className="h-3 w-1/2 bg-gray-200 dark:bg-zinc-800 rounded" />
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {/* Overlay Layer (Only if Annotating and in Design Tab) */}
                                        {isAnnotating && (
                                            <div className="absolute inset-0 z-20 pointer-events-none">
                                                {/* Confirmed Annotations */}
                                                {annotations.map((ann, idx) => (
                                                    <div
                                                        key={idx}
                                                        className="absolute pointer-events-auto transform -translate-x-1/2 -translate-y-1/2 group"
                                                        style={{ left: ann.rect.left + ann.rect.width / 2, top: ann.rect.top + ann.rect.height / 2 }}
                                                    >
                                                        {/* Pin */}
                                                        <div className="w-6 h-6 bg-purple-500 rounded-full shadow-lg border-2 border-white flex items-center justify-center text-[10px] font-bold text-white relative z-10 hover:scale-110 transition-transform cursor-pointer">
                                                            {idx + 1}
                                                        </div>

                                                        {/* Tooltip on Hover */}
                                                        <div className="absolute bottom-full mb-2 left-1/2 -translate-x-1/2 bg-black/90 border border-white/20 p-2 rounded-lg w-48 opacity-0 group-hover:opacity-100 transition-opacity z-20 pointer-events-none">
                                                            <p className="text-xs text-white break-words">{ann.text}</p>
                                                            <div className="text-[9px] text-white/50 mt-1 uppercase tracking-wider">{ann.tagName}</div>
                                                        </div>

                                                        {/* Delete Button (Visible on Hover of Pin Container) */}
                                                        <button
                                                            onClick={() => handleDeleteAnnotation(idx)}
                                                            className="absolute -top-2 -right-2 bg-red-500 rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity z-30 hover:scale-110"
                                                        >
                                                            <X className="w-2 h-2 text-white" />
                                                        </button>
                                                    </div>
                                                ))}

                                                {/* Draft Input */}
                                                {draftAnnotation && (
                                                    <div
                                                        className="absolute pointer-events-auto z-30"
                                                        style={{
                                                            top: draftAnnotation.rect.top + draftAnnotation.rect.height,
                                                            left: draftAnnotation.rect.left > 300 ? 'auto' : draftAnnotation.rect.left,
                                                            right: draftAnnotation.rect.left > 300 ? 10 : 'auto'
                                                        }}
                                                    >
                                                        <div className="bg-[#111] border border-white/10 rounded-xl p-3 shadow-2xl w-64 animate-in fade-in zoom-in-95 duration-200">
                                                            <div className="flex items-center justify-between mb-2">
                                                                <span className="text-[10px] font-mono text-purple-300 bg-purple-500/20 px-1.5 py-0.5 rounded">
                                                                    {draftAnnotation.tagName.toLowerCase()}
                                                                </span>
                                                                <div className="flex gap-1">
                                                                    <button onClick={handleCancelDraft} className="p-1 hover:bg-white/10 rounded text-white/40 hover:text-red-400"><X className="w-3 h-3" /></button>
                                                                    <button onClick={handleAddDraft} className="p-1 hover:bg-white/10 rounded text-green-400"><Check className="w-3 h-3" /></button>
                                                                </div>
                                                            </div>
                                                            <textarea
                                                                className="w-full bg-black/50 border border-white/10 rounded-lg p-2 text-xs text-white placeholder-white/20 focus:outline-none focus:border-purple-500/50 resize-none"
                                                                rows={2}
                                                                placeholder="Describe changes..."
                                                                value={draftAnnotation.text}
                                                                onChange={(e) => setDraftAnnotation({ ...draftAnnotation, text: e.target.value })}
                                                                autoFocus
                                                                onKeyDown={(e) => {
                                                                    if (e.key === 'Enter' && !e.shiftKey) {
                                                                        e.preventDefault();
                                                                        handleAddDraft();
                                                                    }
                                                                }}
                                                            />
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                    </div>
                                );
                            })()
                            }
                        </div>
                    )}

                    {/* Code View */}
                    {tab === 'code' && (
                        hasCode ? (
                            <div
                                className="w-full h-full overflow-hidden flex flex-col min-h-0 cursor-text bg-card"
                                onPointerDown={(e) => e.stopPropagation()}
                                onMouseDown={(e) => e.stopPropagation()}
                                onWheel={(e) => e.stopPropagation()}
                            >
                                <CodeViewer code={code} language="tsx" />
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2">
                                <Terminal className="w-8 h-8 opacity-50" />
                                <span className="text-sm font-mono opacity-50">No code generated yet</span>
                            </div>
                        )
                    )}
                </div>

                {/* Floating Action Button for Submit (when annotating) */}
                {
                    isAnnotating && annotations.length > 0 && (
                        <div className="absolute bottom-4 left-0 right-0 flex justify-center z-50 pointer-events-auto">
                            <button
                                onClick={handleSubmit}
                                className="bg-purple-600 text-white px-5 py-2 rounded-full text-xs font-bold hover:bg-purple-500 transition-all shadow-lg hover:shadow-purple-500/25 flex items-center gap-2 animate-in slide-in-from-bottom-5"
                            >
                                <Send className="w-3 h-3" />
                                Request Changes ({annotations.length})
                            </button>
                        </div>
                    )
                }
            </div >
        </motion.div >
    );
};

// Export memoized component
export const PreviewCard = React.memo(PreviewCardComponent);
