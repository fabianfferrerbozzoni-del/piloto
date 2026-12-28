// Adaptador OpenAI-compatible: Vapi (custom LLM) -> webhook n8n piloto-voz.
// Supabase Edge Function (Deno). Variables: PILOTO_VOZ_URL, PILOTO_VOZ_SECRETO, ADAPTADOR_TOKEN.
// Autenticación: cabecera "Authorization: Bearer <TOKEN>" O token como segmento de ruta:
//   .../functions/v1/piloto-vapi-adaptador/<TOKEN>/chat/completions
async function igual(a: string, b: string): Promise<boolean> {
  const h = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
  const [x, y] = [await h(a), await h(b)];
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

// Teléfono ficticio y estable por llamada: "3499" + 8 dígitos derivados del id de la llamada.
async function telefonoDemo(callId: string): Promise<string> {
  const h = new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode("demo:" + callId)));
  const n = ((h[0] << 24) | (h[1] << 16) | (h[2] << 8) | h[3]) >>> 0;
  return "3499" + String(n % 100000000).padStart(8, "0");
}

Deno.serve(async (req) => {
  const token = Deno.env.get("ADAPTADOR_TOKEN");
  if (!token) return new Response("no autorizado", { status: 401 });
  const partes = new URL(req.url).pathname.split("/").filter(Boolean);
  const n = partes.length;
  if (n < 2 || partes[n - 2] !== "chat" || partes[n - 1] !== "completions")
    return new Response("no encontrado", { status: 404 });
  const dePath = n >= 3 && partes[n - 3] !== "piloto-vapi-adaptador" ? decodeURIComponent(partes[n - 3]) : "";
  const deHeader = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
  const ok = (await igual(dePath, token)) || (await igual(deHeader, token));
  if (!ok) return new Response("no autorizado", { status: 401 });

  const body = await req.json();
  const ultimo = [...(body.messages ?? [])].reverse().find((m: any) => m.role === "user");
  if (!ultimo) return new Response("sin mensaje de usuario", { status: 400 });
  const callId = body.call?.id ?? "sin-id";
  // Llamada real: número del llamante. Demo web ("Talk to assistant"): no hay número, así que
  // se usa un teléfono ficticio propio de cada llamada. Así el cliente se crea con el nombre que
  // dice el visitante y la reserva no cae en un cliente de prueba fijo.
  // Sector elegido en la web (demo por nicho): restaurantes | estetica | otros.
  const nicho = body.call?.metadata?.nicho ?? body.metadata?.nicho ?? "restaurantes";
  const from = body.call?.customer?.number || (await telefonoDemo(callId));
  let texto = "Perdona, ahora mismo no puedo gestionarlo. Vuelve a llamar en unos minutos.";
  try {
    const r = await fetch(Deno.env.get("PILOTO_VOZ_URL")!, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Piloto-secreto": Deno.env.get("PILOTO_VOZ_SECRETO")! },
      body: JSON.stringify({ call_id: callId, from, nicho, text: ultimo.content }),
    });
    if (r.ok) texto = (await r.json()).text || texto;
    else console.error("n8n respondió", r.status, (await r.text()).slice(0, 300));
  } catch (e) { console.error("fallo al llamar a n8n:", String(e)); /* respuesta de cortesía */ }
  const base = { id: "chatcmpl-" + crypto.randomUUID(), object: "chat.completion.chunk", created: Math.floor(Date.now() / 1000), model: "piloto-voz" };
  const enc = new TextEncoder();
  const stream = new ReadableStream({
    start(c) {
      c.enqueue(enc.encode(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: { role: "assistant", content: texto }, finish_reason: null }] })}\n\n`));
      c.enqueue(enc.encode(`data: ${JSON.stringify({ ...base, choices: [{ index: 0, delta: {}, finish_reason: "stop" }] })}\n\n`));
      c.enqueue(enc.encode("data: [DONE]\n\n"));
      c.close();
    },
  });
  return new Response(stream, { headers: { "Content-Type": "text/event-stream" } });
});
