import { createClient } from 'npm:@insforge/sdk';

const CORS_HEADERS = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization',
};

export default async function (req: Request): Promise<Response> {
    // Handle CORS preflight
    if (req.method === 'OPTIONS') {
        return new Response(null, { status: 204, headers: CORS_HEADERS });
    }

    if (req.method !== 'POST') {
        return new Response(JSON.stringify({ error: 'Method not allowed' }), {
            status: 405,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
    }

    try {
        const body = await req.json();
        const { messages, maxTokens = 400, systemPrompt } = body;

        if (!messages || !Array.isArray(messages)) {
            return new Response(JSON.stringify({ error: 'messages array is required' }), {
                status: 400,
                headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
            });
        }

        // Create InsForge client using backend env vars
        const client = createClient({
            baseUrl: Deno.env.get('INSFORGE_BASE_URL') || '',
            anonKey: Deno.env.get('ANON_KEY') || '',
        });

        // 1. Start with system prompt sequence if provided
        let allMessages: Array<{ role: 'user' | 'assistant' | 'system', content: string }> = systemPrompt
            ? [{ role: 'user', content: systemPrompt }, { role: 'assistant', content: 'Understood. Ready to assist.' }]
            : [];

        // 2. Add the requested messages, but merge consecutive messages of the SAME role
        // This prevents API errors when roles do not strictly alternate (e.g. user, assistant, user)
        for (const msg of messages) {
            if (allMessages.length > 0 && allMessages[allMessages.length - 1].role === msg.role) {
                allMessages[allMessages.length - 1].content += '\n\n' + msg.content;
            } else {
                allMessages.push({ role: msg.role as 'user' | 'assistant' | 'system', content: msg.content });
            }
        }

        // Call Gemini via InsForge AI backend
        const completion: any = await client.ai.chat.completions.create({
            model: 'openai/gpt-4o-mini',
            messages: allMessages,
            maxTokens,
            temperature: 0.8,
        });

        if (completion?.error) {
            return new Response(JSON.stringify({ error: completion.error.message || JSON.stringify(completion.error), success: false }), {
                status: 500,
                headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
            });
        }

        const text = completion?.choices?.[0]?.message?.content ?? '';

        // If text is still suspiciously empty but no error was caught
        if (!text && !completion?.choices?.length) {
            return new Response(JSON.stringify({ error: 'AI returned empty response (possible conversation structure error)', success: false }), {
                status: 500,
                headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
            });
        }

        return new Response(JSON.stringify({ text, success: true }), {
            status: 200,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });

    } catch (err: unknown) {
        const message = err instanceof Error ? err.message : String(err);
        return new Response(JSON.stringify({ error: message, success: false }), {
            status: 500,
            headers: { ...CORS_HEADERS, 'Content-Type': 'application/json' },
        });
    }
}
