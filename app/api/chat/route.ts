import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { streamText } from 'ai';
import { AESTHETE_SYSTEM_PROMPT } from '@/lib/aesthete';
import { routeToModel, getModelConfig } from '@/lib/ai-router';

// Allow streaming responses up to 300 seconds (5 minutes) for reasoning models
export const maxDuration = 300;

type ChatPart = {
    type: 'text' | 'image' | string;
    text?: string;
    image?: string;
};

type ChatMessage = {
    role: 'user' | 'assistant' | 'system';
    content: string | ChatPart[];
};

type CoreChatMessage =
    | {
        role: 'system';
        content: string;
    }
    | {
        role: 'user' | 'assistant';
        content: string | Array<{ type: 'text'; text: string } | { type: 'image'; image: string; mediaType?: string }>;
    };

const toCoreChatMessage = (message: ChatMessage): CoreChatMessage | null => {
    if (!message.content) return null;

    if (message.role === 'system') {
        if (typeof message.content === 'string') {
            const trimmed = message.content.trim();
            if (!trimmed) return null;
            return {
                role: 'system',
                content: trimmed,
            };
        }
        return null;
    }

    if (typeof message.content === 'string') {
        const trimmed = message.content.trim();
        if (!trimmed) return null;
        return {
            role: message.role as 'user' | 'assistant',
            content: trimmed,
        };
    }

    const parts = message.content
        .map((part) => {
            if (part.type === 'text') {
                const text = (part.text || '').trim();
                if (!text) return null;
                return { type: 'text' as const, text };
            }

            if (part.type === 'image' && part.image) {
                return {
                    type: 'image' as const,
                    image: part.image,
                };
            }

            return null;
        })
        .filter(Boolean) as Array<{ type: 'text'; text: string } | { type: 'image'; image: string; mediaType?: string }>;

    if (parts.length === 0) return null;

    return {
        role: message.role as 'user' | 'assistant',
        content: parts,
    };
};

export async function POST(req: Request) {
    try {
        const { messages, data } = await req.json() as {
            messages: ChatMessage[];
            data?: {
                geminiApiKey?: string;
            };
        };
        console.log("API /chat received messages:", messages.length);
        const geminiApiKey = String(data?.geminiApiKey || req.headers.get('x-gemini-api-key') || '').trim();

        if (!geminiApiKey) {
            return new Response(JSON.stringify({
                error: 'Paste your free Gemini API key to start generating. Get one free at ai.google.dev',
                code: 'MISSING_GEMINI_KEY'
            }), { status: 400 });
        }

        // Sanitize messages to remove empty ones which cause Vertex AI errors
        const sanitizedMessages = messages.filter((m) => {
            if (!m.content) return false;
            if (typeof m.content === 'string') return m.content.trim().length > 0;
            if (Array.isArray(m.content)) {
                // Filter out empty text parts
                m.content = m.content.filter((c: ChatPart) => {
                    if (c.type === 'text') return c.text && c.text.trim().length > 0;
                    return true; // Keep images etc
                });
                return m.content.length > 0;
            }
            return false;
        });

        if (sanitizedMessages.length === 0) {
            return new Response(JSON.stringify({ error: 'No valid messages provided' }), { status: 400 });
        }


        // Get the last user message for routing
        const lastMessage = sanitizedMessages[sanitizedMessages.length - 1];
        const lastMessageText = typeof lastMessage?.content === 'string'
            ? lastMessage.content
            : Array.isArray(lastMessage?.content)
                ? lastMessage.content.find((c: any) => c.type === 'text')?.text || ''
                : '';

        // Check if this is the first turn (no assistant messages in history prior to this request)
        // Note: 'messages' includes the current user message.
        const previousAssistantMessages = sanitizedMessages.filter((m) => m.role === 'assistant');
        const isFirstTurn = previousAssistantMessages.length === 0;

        // Single-model mode
        const routing = routeToModel(lastMessageText, isFirstTurn);

        console.log('AI Router:', routing);

        // Get model configuration
        const modelConfig = getModelConfig();
        console.log(`Using ${modelConfig.displayName}`);

        // Context Trimming Logic
        const google = createGoogleGenerativeAI({ apiKey: geminiApiKey });
        const coreMessages = sanitizedMessages
            .map(toCoreChatMessage)
            .filter((message): message is CoreChatMessage => message !== null);

        const result = await streamText({
            model: google(modelConfig.model),
            system: AESTHETE_SYSTEM_PROMPT,
            messages: coreMessages as any,
        });

        return result.toUIMessageStreamResponse({
            headers: {
                'X-Model-Used': routing.model,
                'X-Routing-Reason': routing.routingReason,
            },
        });
    } catch (error) {
        console.error("API Error:", error);
        return new Response(JSON.stringify({ error: error instanceof Error ? error.message : String(error) }), {
            status: 500,
            headers: { 'content-type': 'application/json' },
        });
    }
}
