import { createClient } from '@supabase/supabase-js'
export const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY)

export type Child = { id: string; name: string; colour: string; emoji: string; school: string | null; class_name: string | null }
export type Item = {
  id: string; child_id: string | null; kind: 'event' | 'task' | 'reminder'; title: string
  description: string | null; location: string | null; starts_at: string | null; ends_at: string | null
  all_day: boolean; done: boolean
}
export type Extracted = {
  kind: 'event' | 'task' | 'reminder'; title: string; description?: string; location?: string
  starts_at?: string; ends_at?: string; all_day?: boolean; child_name?: string
}
export type ScanResult = { summary: string; items: Extracted[] }

export const fileToBase64 = (f: File) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res((r.result as string).split(',')[1])
  r.onerror = rej
  r.readAsDataURL(f)
})

export async function runScan(opts: { file?: File | null; text?: string; children: string[] }): Promise<ScanResult> {
  const body: Record<string, unknown> = { text: opts.text, children: opts.children, today: new Date().toISOString().slice(0, 10) }
  if (opts.file) { body.image_base64 = await fileToBase64(opts.file); body.media_type = opts.file.type || 'image/png' }
  const { data, error } = await supabase.functions.invoke('scan', { body })
  if (error) throw new Error(error.message)
  if (data?.error) throw new Error(data.error)
  return { summary: data?.summary ?? '', items: Array.isArray(data?.items) ? data.items : [] }
}
