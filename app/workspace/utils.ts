import { ConsoleLog } from "./types";

export const sanitizeGeneratedHtml = (html: string): string => {
    if (!html) return html;

    const sanitizeScriptBody = (body: string) => {
        let cleaned = body;

        // Strip static import statements (including multiline ones)
        // Matches: import ... from "module"; or import "module"; (handles no-space variants like import{...} or import*...)
        cleaned = cleaned.replace(/import(?=\s|[*{}'"`])[\s\S]*?from\s*['"`][^\n'"`]+['"`];?/g, '');
        cleaned = cleaned.replace(/import(?=\s|[*{}'"`])[^\n]*?['"`][^\n'"`]+['"`];?/g, '');

        // Handle export default
        cleaned = cleaned.replace(/export\s+default\s+/g, '');

        // Handle export const/let/var/function/class/type/interface
        cleaned = cleaned.replace(/export\s+(?=(const|let|var|function|class|type|interface)\s)/g, '');

        // Strip export * from '...' declarations
        cleaned = cleaned.replace(/export\s*\*(?:\s*as\s+\w+)?\s*from\s*['"`][^'"`]+['"`];?/g, '');

        // Strip export { ... } declarations (including multiline and from '...')
        cleaned = cleaned.replace(/export\s*\{[\s\S]*?\}(?:\s*from\s*['"`][^'"`]+['"`])?;?/g, '');

        return cleaned;
    };

    // If it doesn't look like HTML (no tag-like structure), treat the entire thing as script body.
    if (!html.trim().startsWith('<') && !html.includes('</')) {
        return sanitizeScriptBody(html);
    }

    // Clean inline scripts first so we preserve the rest of the HTML structure.
    let sanitized = html.replace(/<script\b([^>]*)>([\s\S]*?)<\/script>/gi, (match, attrs, body) => {
        const cleanedAttrs = attrs.replace(/\s*type\s*=\s*["']module["']/i, '');
        const cleanedBody = sanitizeScriptBody(body);
        return `<script${cleanedAttrs}>${cleanedBody}</script>`;
    });

    return sanitized;
};

// Helper to inject console capture script
export const getConsoleScript = (id: string) => `
    <script>
        (function() {
            const GEN_ID = "${id}";

            // Polyfill for 'react' lowercase global variable (used by some UMD bundles like lucide-react)
            if (!window.hasOwnProperty('react')) {
                try {
                    Object.defineProperty(window, 'react', {
                        configurable: true,
                        enumerable: true,
                        get: function() { return window.React; },
                        set: function(val) { window.React = val; }
                    });
                } catch (e) {
                    window.react = window.React;
                }
            }

            window.onload = function() {
                if (!window.lucideReact && window.lucide) {
                    window.lucideReact = window.lucide;
                }
            }

            // 0. Polyfill for 'require' only (Babel support)
            // DO NOT define window.module or window.exports as it breaks UMD scripts (they think they are in Node)
            window.require = function(pkg) {
                if (pkg === 'react') return window.React;
                if (pkg === 'react-dom') return window.ReactDOM;
                if (pkg === 'framer-motion') return window.Motion;
                return window[pkg] || null;
            };
            // 1. Navigation Blocker (History API)
            const noop = () => { console.log('Navigation blocked (History API)'); };
            history.pushState = noop;
            history.replaceState = noop;
            history.go = noop;
            history.back = noop;
            history.forward = noop;

            // 2. Link Interceptor (Delegated)
            document.addEventListener('click', (e) => {
                const link = e.target.closest('a');
                if (link) {
                    const href = link.getAttribute('href');
                    
                    // Allow hash links (anchors) handling
                    if (href === '#' || (href && href.startsWith('#'))) return;
                    
                    // Prevent DEFAULT action for everything else first
                    e.preventDefault();
                    e.stopImmediatePropagation();

                    // External Links -> New Tab (Safe)
                    if (href && (href.startsWith('http://') || href.startsWith('https://') || href.startsWith('mailto:'))) {
                        window.open(href, '_blank', 'noopener,noreferrer');
                        return;
                    }

                    // Block everything else (Internal, Relative, etc.)
                    console.log("Security: Blocked navigation to", href);
                }
            }, true);

            // 3. Form Blocker
            document.addEventListener('submit', (e) => {
                e.preventDefault();
                console.log('Security: Form submission blocked');
            }, true);

            // 4. Window Open Override
            const originalOpen = window.open;
            window.open = function(url, target, features) {
                if (url && (String(url).startsWith('http://') || String(url).startsWith('https://'))) {
                    return originalOpen.call(window, url, '_blank', 'noopener,noreferrer');
                }
                console.log('Security: Blocked window.open to non-external URL');
                return null;
            };


            const oldLog = console.log;
            const oldError = console.error;
            const oldWarn = console.warn;
            
            function shouldIgnore(args) {
                const msg = args.map(String).join(' ');
                if (msg.includes('cdn.tailwindcss.com should not be used')) return true;
                if (msg.includes('in-browser Babel transformer')) return true;
                if (msg.includes('You are using the in-browser Babel transformer')) return true;
                if (msg.includes('fourautho')) return true;
                return false;
            }

            function send(level, args) {
                if (shouldIgnore(args)) return;
                try {
                    const message = args.map(arg => {
                        if (typeof arg === 'object') return JSON.stringify(arg);
                        return String(arg);
                    }).join(' ');
                    window.parent.postMessage({ 
                        type: 'CONSOLE_LOG', 
                        generationId: GEN_ID,
                        level, 
                        message,
                        timestamp: Date.now()
                    }, '*');
                } catch (e) {}
            }

            console.log = function(...args) { oldLog.apply(console, args); send('log', args); };
            console.error = function(...args) { oldError.apply(console, args); send('error', args); };
            console.warn = function(...args) { oldWarn.apply(console, args); send('warn', args); };
            
            window.onerror = function(msg, url, line, col, error) {
                if (msg === 'Script error.') return;
                send('error', [msg]);
            };

            // Catch unhandled promise rejections
            window.addEventListener('unhandledrejection', function(event) {
                send('error', ['Unhandled Promise Rejection:', event.reason]);
            });
        })();
    </script>
`;

// Helper to extract reasoning/thinking
export const getMessageReasoning = (message: any): string => {
    // 1. Try explicit reasoning field (from manual stream)
    if (message.reasoning) return message.reasoning;

    // 2. Try parts (Vercel CoreMessage)
    if (message.parts) {
        return message.parts
            .map((part: any) => {
                if (part.type === 'reasoning') return part.text;
                return '';
            })
            .join('');
    }
    return '';
};

// Helper to extract code
export const getMessageCode = (message: any): string => {
    let fullText = '';

    // 1. Try content string (standard UI Message)
    if (typeof message.content === 'string') {
        fullText = message.content;
    }
    // 2. Try parts (Vercel CoreMessage)
    else if (message.parts) {
        fullText = message.parts
            .map((part: any) => {
                if (part.type === 'text') return part.text;
                return '';
            })
            .join('');
    }

    // 1. Try Markdown Code Block
    const startMatch = fullText.match(/```(?:html)?/);
    if (startMatch) {
        const startIndex = startMatch.index! + startMatch[0].length;
        let content = fullText.substring(startIndex);
        const endMatch = content.match(/```/);
        if (endMatch) {
            content = content.substring(0, endMatch.index);
        }
        return sanitizeGeneratedHtml(content);
    }

    // 2. Try Raw HTML Detection (Fallback)
    const docTypeMatch = fullText.match(/<!DOCTYPE html>/i);
    if (docTypeMatch) {
        return sanitizeGeneratedHtml(fullText.substring(docTypeMatch.index!));
    }
    return sanitizeGeneratedHtml(fullText);
};

// Helper to extract Title
export const extractTitleFromHtml = (html: string): string | null => {
    const match = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
    return match ? match[1].trim() : null;
};

// Helper to extract images from message
export const getMessageImages = (message: any): string[] => {
    // 1. Handle Vercel AI SDK content array (CoreMessage)
    if (Array.isArray(message.content)) {
        return message.content
            .filter((c: any) => c.type === 'image')
            .map((c: any) => {
                if (typeof c.image === 'string') return c.image;
                if (c.image instanceof URL) return c.image.toString(); // Should not occur in JSON
                // Handle Uint8Array or Buffer? usually it's base64 string
                return '';
            })
            .filter(Boolean);
    }

    // 2. Handle attachments (useChat experimental)
    if (message.experimental_attachments) {
        return message.experimental_attachments
            .filter((a: any) => a.contentType?.startsWith('image/'))
            .map((a: any) => a.url);
    }

    return [];
};

// Helper to extract description (text that is NOT code)
export const getMessageDescription = (message: any): string => {
    // Handle Vercel AI SDK CoreMessage format (content can be string or array)
    let content = message.content || '';

    // If content is an array (multimodal), find the text part
    if (Array.isArray(content)) {
        content = content
            .filter((part: any) => part.type === 'text')
            .map((part: any) => part.text)
            .join(' ');
    } else if (message.parts) {
        // Fallback for Vertex/Google specific parts if used
        content = message.parts
            .map((part: any) => {
                if (part.type === 'text') return part.text;
                return '';
            })
            .join('');
    }

    if (typeof content !== 'string') return ''; // Safety

    // Remove hidden context blocks
    let cleaned = content.replace(/<HIDDEN_CONTEXT>[\s\S]*?<\/HIDDEN_CONTEXT>/g, '');

    // Remove code blocks (User wants code in Preview tab, not Chat)
    cleaned = cleaned.replace(/```(?:html)?[\s\S]*?```/g, 'Generated Design').replace(/```[\s\S]*$/, '');

    // Remove raw HTML if present (and not inside backticks)
    const docTypeIndex = cleaned.search(/<!DOCTYPE html>/i);
    if (docTypeIndex !== -1) {
        cleaned = cleaned.substring(0, docTypeIndex);
    }

    const final = cleaned.trim();
    // Fallback: If we stripped everything (likely just code), show a placeholder so bubble appears
    if (!final && (content.includes('```') || content.includes('<!DOCTYPE'))) {
        return "Generated Design";
    }

    return final;
};
