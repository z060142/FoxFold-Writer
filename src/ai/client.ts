import OpenAI from 'openai'
import type { AppSettings } from '@/domain/types'

export interface ChatRequest {
  system: string
  user: string
  /** Force JSON-mode if the provider supports it. */
  json?: boolean
}

export interface ChatProvider {
  chat(req: ChatRequest): Promise<string>
}

class OpenAICompatProvider implements ChatProvider {
  private client: OpenAI
  private model: string

  constructor(settings: AppSettings['ai']) {
    this.client = new OpenAI({
      apiKey: settings.apiKey || 'placeholder',
      baseURL: settings.baseURL,
      // Without this, the SDK will refuse to run in the browser due to API
      // key exposure concerns. Acceptable for a local-first single-user app —
      // the key never leaves the user's IndexedDB.
      dangerouslyAllowBrowser: true,
    })
    this.model = settings.model
  }

  async chat(req: ChatRequest): Promise<string> {
    const completion = await this.client.chat.completions.create({
      model: this.model,
      temperature: 0.4,
      stream: false,
      messages: [
        { role: 'system', content: req.system },
        { role: 'user', content: req.user },
      ],
      ...(req.json ? { response_format: { type: 'json_object' as const } } : {}),
    })
    const text = completion.choices[0]?.message?.content ?? ''
    return text
  }
}

export function makeProvider(settings: AppSettings['ai']): ChatProvider {
  return new OpenAICompatProvider(settings)
}

/**
 * Loose JSON extractor — strips ```json fences and grabs the first {...} block.
 * Some providers (esp. local Ollama) ignore json_mode and return prose around
 * the JSON, so we recover gracefully.
 */
export function extractJSON(raw: string): unknown {
  let s = raw.trim()
  // strip code fences
  s = s.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/i, '')
  // find first { ... last }
  const first = s.indexOf('{')
  const last = s.lastIndexOf('}')
  if (first !== -1 && last !== -1 && last > first) {
    s = s.slice(first, last + 1)
  }
  return JSON.parse(s)
}
