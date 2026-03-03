/**
 * Gemini AI client for DisasterBridge
 *
 * Architecture:
 *   Frontend → insforge.functions.invoke('gemini-generate') → InsForge Edge Function
 *              → google/gemini-3-pro-image-preview (server-side, no exposed key)
 *
 * The edge function lives at:
 *   https://bzu379fn.ap-southeast.insforge.app/functions/gemini-generate
 */
import { insforge } from './insforge';

interface ChatMessage {
    role: 'user' | 'assistant';
    content: string;
}

/**
 * Multi-turn conversation — pass the full message history.
 * Gemini-style messages (role:'model') are auto-converted.
 */
export async function callGemini(
    messages: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>,
    options: { temperature?: number; maxOutputTokens?: number; systemPrompt?: string } = {},
): Promise<string> {
    // Convert Gemini-format → OpenAI-format for the edge function
    const converted: ChatMessage[] = messages.map(m => ({
        role: m.role === 'model' ? 'assistant' : 'user',
        content: m.parts.map(p => p.text).join(''),
    }));

    const { data, error } = await insforge.functions.invoke('gemini-generate', {
        body: {
            messages: converted,
            maxTokens: options.maxOutputTokens ?? 400,
            systemPrompt: options.systemPrompt,
        },
    });

    if (error) throw new Error(`Edge function error: ${error.message}`);
    if (!data?.success) throw new Error(data?.error ?? 'Unknown error from edge function');

    return data.text as string;
}

/**
 * Simple single-turn helper — just pass a prompt string.
 */
export async function askGemini(prompt: string, maxOutputTokens = 400): Promise<string> {
    const { data, error } = await insforge.functions.invoke('gemini-generate', {
        body: {
            messages: [{ role: 'user', content: prompt }],
            maxTokens: maxOutputTokens,
        },
    });

    if (error) throw new Error(`Edge function error: ${error.message}`);
    if (!data?.success) throw new Error(data?.error ?? 'Unknown error from edge function');

    return data.text as string;
}
