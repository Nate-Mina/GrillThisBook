import {
  formatApiError,
  getGeminiClient,
  prepareExpansionRequest,
  runExpansionStream,
  runFollowUp,
  runGrill,
} from '../../server/editorial.ts';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
}

export default async function handler(req: Request): Promise<Response> {
  const url = new URL(req.url);
  const route = url.pathname.replace(/\/+$/, '');

  if (req.method === 'GET' && route === '/api/health') {
    return jsonResponse({ ok: true });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.' }, 405);
  }

  let body: Record<string, unknown> = {};
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  if (route === '/api/grill') {
    try {
      const result = await runGrill(body);
      if (!result.ok) {
        return jsonResponse({ error: result.error }, result.status);
      }
      return jsonResponse(result.data);
    } catch (err) {
      const formatted = formatApiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }
  }

  if (route === '/api/followup') {
    try {
      const result = await runFollowUp(body);
      if (!result.ok) {
        return jsonResponse({ error: result.error }, result.status);
      }
      return jsonResponse(result.data);
    } catch (err) {
      const formatted = formatApiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }
  }

  if (route === '/api/expand') {
    const prepared = prepareExpansionRequest(body);
    if (!prepared.ok) {
      return jsonResponse({ error: prepared.error }, prepared.status);
    }

    try {
      getGeminiClient();
    } catch (err) {
      const formatted = formatApiError(err);
      return jsonResponse({ error: formatted.message }, formatted.status);
    }

    const encoder = new TextEncoder();
    const stream = new ReadableStream({
      async start(controller) {
        const emit = (event: string, data: Record<string, unknown>) => {
          controller.enqueue(
            encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`)
          );
        };
        try {
          await runExpansionStream(
            prepared.systemInstruction,
            prepared.prompt,
            prepared.targetWords,
            emit
          );
        } catch (err) {
          const formatted = formatApiError(err);
          emit('error', { error: formatted.message });
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      status: 200,
      headers: {
        'Content-Type': 'text/event-stream; charset=utf-8',
        'Cache-Control': 'no-cache, no-transform',
        'X-Accel-Buffering': 'no',
      },
    });
  }

  return jsonResponse({ error: 'API route not found.' }, 404);
}

export const config = {
  path: '/api/*',
};
