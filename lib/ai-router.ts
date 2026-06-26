/**
 * AI Router - Single-model mode
 * Keeps the prompt classification helpers around for future use,
 * but the app now routes all generations through one Gemini model.
 */

type IntentType = 'architect' | 'editor';

interface RouterResult {
    intent: IntentType;
    confidence: number;
    reasoning: string;
}

// Keywords that indicate Architect-level work (complex reasoning)
const ARCHITECT_KEYWORDS = [
    // Creation & Structure
    'create', 'build', 'generate', 'design', 'make',
    'new project', 'from scratch', 'start over',

    // Major Changes
    'refactor', 'restructure', 'rewrite', 'reorganize',
    'completely change', 'overhaul',

    // Complex Features
    'add feature', 'implement', 'integrate',
    'animation', 'interaction', 'logic', 'function',
    'api', 'backend', 'database', 'state management',
    'component', 'module', 'system', 'workflow',

    // Layout Changes
    'layout', 'grid', 'flexbox', 'responsive',
    'mobile', 'tablet', 'desktop', 'breakpoint',

    // Product Terms
    'website', 'app', 'application', 'landing page',
    'dashboard', 'clone', 'portfolio', 'blog',
    'shop', 'store', 'ecommerce', 'marketplace',
];

// Keywords that indicate Editor-level work (simple edits)
const EDITOR_KEYWORDS = [
    // Style Changes
    'color', 'font', 'size', 'padding', 'margin',
    'border', 'shadow', 'background', 'text',
    'css', 'style', 'styling',

    // Simple Modifications
    'change', 'update', 'edit', 'modify',
    'fix typo', 'adjust', 'tweak',

    // Minor Changes
    'darker', 'lighter', 'bigger', 'smaller',
    'bold', 'italic', 'underline',
    'align', 'center', 'left', 'right',
];

/**
 * Classify user intent using keyword matching
 * @param prompt - User's prompt text
 * @returns Router result with intent, confidence, and reasoning
 */
export function classifyIntent(prompt: string): RouterResult {
    const lowerPrompt = prompt.toLowerCase();

    // PRIORITY: Detect error fixes and annotations - always use Editor
    const isErrorFix = lowerPrompt.match(/(fix|resolve|debug|error|issue|problem|bug|broken|not working|doesn't work)/);
    const isAnnotation = lowerPrompt.match(/(annotation|comment|note|label|mark)/);
    const isSimpleRequest = lowerPrompt.match(/^(fix|change|update|edit|modify|adjust|tweak|remove|delete|add)\s/);

    if (isErrorFix || isAnnotation || isSimpleRequest) {
        return {
            intent: 'editor',
            confidence: 0.9,
            reasoning: isErrorFix ? 'Error fix detected - using Editor' :
                isAnnotation ? 'Annotation detected - using Editor' :
                    'Simple modification detected - using Editor'
        };
    }

    // Count keyword matches
    let architectScore = 0;
    let editorScore = 0;
    const matchedArchitectKeywords: string[] = [];
    const matchedEditorKeywords: string[] = [];

    ARCHITECT_KEYWORDS.forEach(keyword => {
        if (lowerPrompt.includes(keyword)) {
            architectScore++;
            matchedArchitectKeywords.push(keyword);
        }
    });

    EDITOR_KEYWORDS.forEach(keyword => {
        if (lowerPrompt.includes(keyword)) {
            editorScore++;
            matchedEditorKeywords.push(keyword);
        }
    });

    // Additional heuristics

    // Very long prompts (>200 chars) tend to be complex
    if (prompt.length > 200) {
        architectScore += 2;
    }

    // Questions about "how to" are usually complex
    if (lowerPrompt.match(/how (do|can|to|should)/)) {
        architectScore += 1;
    }

    // Simple color/size changes are definitely editor
    if (lowerPrompt.match(/(change|make|set) (the )?(color|size|font) (to|of)/)) {
        editorScore += 3;
    }

    // Decide based on scores
    const totalScore = architectScore + editorScore;

    if (totalScore === 0) {
        // No clear indicators - default to Editor for follow-up requests
        // (First turn will be handled separately in routeToModel)
        return {
            intent: 'editor',
            confidence: 0.6,
            reasoning: 'No clear indicators, defaulting to Editor for efficiency'
        };
    }

    const architectConfidence = architectScore / totalScore;

    if (architectScore > editorScore) {
        return {
            intent: 'architect',
            confidence: architectConfidence,
            reasoning: `Architect keywords matched: ${matchedArchitectKeywords.join(', ')}`
        };
    } else {
        return {
            intent: 'editor',
            confidence: 1 - architectConfidence,
            reasoning: `Editor keywords matched: ${matchedEditorKeywords.join(', ')}`
        };
    }
}

/**
 * Determine which AI model to use based on intent and user's credits
 * @param prompt - User's prompt
 * @param isFirstTurn - Whether this is the first prompt in the conversational history
 * @returns Model to use and routing explanation
 */
export function routeToModel(
    _prompt: string,
    isFirstTurn: boolean = false
): {
    model: 'editor';
    routingReason: string;
} {
    return {
        model: 'editor',
        routingReason: isFirstTurn
            ? 'New Project / First Turn (Single Model)'
            : 'Single Model Mode'
    };
}

/**
 * Get model configuration for Gemini API
 */
export function getModelConfig() {
    return {
        model: 'gemini-2.5-flash',
        displayName: 'Gemini 2.5 Flash',
        costPer1MTokens: 0,
    };
}
