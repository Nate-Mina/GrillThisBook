import type {
  ExpansionMultiplier,
  GrillIntensity,
  GrillLens,
  GrillQuestion,
} from '../types';

export interface GrillResponsePayload {
  editorialBrief: string;
  questions: GrillQuestion[];
}

export async function requestGrill(params: {
  title: string;
  genre: string;
  text: string;
  lens: GrillLens;
  intensity: GrillIntensity;
  roundNumber: number;
}): Promise<GrillResponsePayload> {
  const response = await fetch('/api/grill', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }

  return data as GrillResponsePayload;
}

export async function requestFollowUp(params: {
  text: string;
  excerpt: string;
  question: string;
  answer: string;
}): Promise<string> {
  const response = await fetch('/api/followup', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || `Follow-up request failed (${response.status})`);
  }

  return String(data.followUp || '').trim();
}

export async function streamExpansion(
  params: {
    title: string;
    genre: string;
    text: string;
    multiplier: ExpansionMultiplier;
    questions: GrillQuestion[];
    editorialDirection: string;
  },
  callbacks: {
    onChunk: (textChunk: string) => void;
    onDone: () => void;
    onError: (message: string) => void;
  },
  signal?: AbortSignal
): Promise<void> {
  const response = await fetch('/api/expand', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
    signal,
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data.error || `Expansion request failed (${response.status})`);
  }

  if (!response.body) {
    throw new Error('Streaming response body unavailable.');
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let receivedDone = false;

  while (true) {
    const { value, done } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    const frames = buffer.split('\n\n');
    buffer = frames.pop() ?? '';

    for (const frame of frames) {
      const lines = frame.split('\n');
      let eventName = 'message';
      let dataLine = '';
      for (const line of lines) {
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim();
        } else if (line.startsWith('data:')) {
          dataLine += line.slice(5).trim();
        }
      }

      if (!dataLine) continue;
      let parsed: Record<string, unknown> = {};
      try {
        parsed = JSON.parse(dataLine);
      } catch {
        continue;
      }

      if (eventName === 'chunk' && typeof parsed.text === 'string') {
        callbacks.onChunk(parsed.text);
      } else if (eventName === 'error') {
        callbacks.onError(String(parsed.error || 'Expansion stream failed.'));
        return;
      } else if (eventName === 'done') {
        receivedDone = true;
        callbacks.onDone();
      }
    }
  }

  if (!receivedDone) {
    callbacks.onDone();
  }
}
