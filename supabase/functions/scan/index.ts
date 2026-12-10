const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const TOOL = {
  name: 'save_items',
  description: 'Save the calendar events, tasks and reminders found in the school message.',
  input_schema: {
    type: 'object',
    properties: {
      summary: { type: 'string', description: 'One cheerful sentence summarising what the parent needs to know.' },
      items: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            kind: { type: 'string', enum: ['event', 'task', 'reminder'] },
            title: { type: 'string' },
            description: { type: 'string' },
            location: { type: 'string' },
            starts_at: { type: 'string', description: 'ISO 8601 local datetime e.g. 2026-12-14T09:00:00, or date only if no time known. For tasks, the due date.' },
            ends_at: { type: 'string' },
            all_day: { type: 'boolean' },
            child_name: { type: 'string', description: 'Which child this is for, matched to the provided list, else empty.' },
          },
          required: ['kind', 'title'],
        },
      },
    },
    required: ['summary', 'items'],
  },
};

async function bump(items: number) {
  try {
    const url = Deno.env.get('SUPABASE_URL'), k = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !k) return;
    await fetch(`${url}/rest/v1/rpc/bump_counter`, {
      method: 'POST',
      headers: { apikey: k, Authorization: `Bearer ${k}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ s: 1, i: items }),
    });
  } catch { /* counter is best-effort */ }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  try {
    const key = Deno.env.get('ANTHROPIC_API_KEY');
    if (!key) return json({ error: 'ANTHROPIC_API_KEY not configured' }, 500);
    const { image_base64, media_type, text, today, children } = await req.json();
    if (!image_base64 && !text) return json({ error: 'Send an image or some text' }, 400);
    if (image_base64 && image_base64.length > 7_000_000) return json({ error: 'Image too large (max ~5MB)' }, 413);
    if (text && text.length > 20_000) return json({ error: 'Text too long' }, 413);

    const content: unknown[] = [];
    if (image_base64) content.push({ type: 'image', source: { type: 'base64', media_type: media_type || 'image/png', data: image_base64 } });
    content.push({
      type: 'text',
      text: `Today is ${today || new Date().toISOString().slice(0, 10)} (UK). Children: ${(children || []).join(', ') || 'unknown'}.\n` +
        `This is a school-related WhatsApp group screenshot or email from a busy parent. Extract every event, deadline/task (e.g. forms, payments, bring-X) and reminder. ` +
        `Resolve relative dates ("next Tuesday", "tomorrow") from today. Ignore chit-chat. Never invent dates; omit starts_at if unknown. ` +
        `You MUST respond by calling the save_items tool exactly once (use an empty items array if nothing is actionable).` +
        (text ? `\n\nMessage text:\n${text}` : ''),
    });

    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-5-5',
        max_tokens: 8000,
        tools: [TOOL],
        tool_choice: { type: 'auto' },
        messages: [{ role: 'user', content }],
      }),
    });
    if (!r.ok) return json({ error: 'AI error', detail: (await r.text()).slice(0, 300) }, 502);
    const data = await r.json();
    const tu = data.content?.find((c: { type: string }) => c.type === 'tool_use');
    if (!tu) return json({ error: 'No result' }, 502);
    if (data.stop_reason === 'max_tokens') return json({ error: 'That was a lot! Try a shorter screenshot.' }, 502);
    const items = Array.isArray(tu.input.items) ? tu.input.items : [];
    await bump(items.length);
    return json({ summary: tu.input.summary ?? '', items });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
