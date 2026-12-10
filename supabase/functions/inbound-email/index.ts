// Webhook for forwarded school emails. Provider-agnostic: POST JSON { to, subject, text }
// with header x-inbound-secret. The recipient must be u-<token>@<your inbound domain>.
const json = (b: unknown, status = 200) =>
  new Response(JSON.stringify(b), { status, headers: { 'Content-Type': 'application/json' } });

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ error: 'POST only' }, 405);
  const secret = Deno.env.get('INBOUND_SECRET');
  if (!secret) return json({ error: 'INBOUND_SECRET not configured' }, 500);
  if (req.headers.get('x-inbound-secret') !== secret) return json({ error: 'Unauthorized' }, 401);

  const url = Deno.env.get('SUPABASE_URL')!, key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const h = { apikey: key, Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };
  const rest = (path: string, init?: RequestInit) => fetch(`${url}/rest/v1/${path}`, { ...init, headers: { ...h, ...(init?.headers || {}) } });

  try {
    const { to, subject, text } = await req.json();
    const recipients = (Array.isArray(to) ? to : [to]).join(',');
    const token = /u-([a-f0-9]{16})@/i.exec(recipients)?.[1]?.toLowerCase();
    if (!token || !text) return json({ error: 'No token or body' }, 400);

    const tok = await (await rest(`inbound_tokens?token=eq.${token}&select=user_id`)).json();
    const userId = tok?.[0]?.user_id;
    if (!userId) return json({ error: 'Unknown address' }, 404);

    const kids: { id: string; name: string }[] = await (await rest(`children?user_id=eq.${userId}&select=id,name`)).json();
    const r = await fetch(`${url}/functions/v1/scan`, {
      method: 'POST', headers: h,
      body: JSON.stringify({ text: `Subject: ${subject ?? ''}\n\n${String(text).slice(0, 15000)}`, children: kids.map(k => k.name), today: new Date().toISOString().slice(0, 10) }),
    });
    const result = await r.json();
    if (!r.ok) return json({ error: 'scan failed', detail: result }, 502);

    const scan = await (await rest('scans', { method: 'POST', headers: { Prefer: 'return=representation' }, body: JSON.stringify({ user_id: userId, source: 'email', summary: result.summary }) })).json();
    const rows = (result.items ?? []).map((it: Record<string, string | boolean>) => ({
      user_id: userId, scan_id: scan?.[0]?.id, kind: it.kind, title: it.title,
      description: it.description || null, location: it.location || null,
      starts_at: it.starts_at ? new Date(String(it.starts_at)).toISOString() : null,
      ends_at: it.ends_at ? new Date(String(it.ends_at)).toISOString() : null,
      all_day: !!it.all_day || (!!it.starts_at && !String(it.starts_at).includes('T')),
      child_id: kids.find(k => k.name.toLowerCase() === String(it.child_name ?? '').toLowerCase())?.id ?? null,
    }));
    if (rows.length) await rest('items', { method: 'POST', body: JSON.stringify(rows) });
    return json({ ok: true, items: rows.length });
  } catch (e) {
    return json({ error: String(e) }, 500);
  }
});
