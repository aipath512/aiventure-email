/**
 * aiventure-email — trimiterea e-mailurilor pentru TOATE site-urile AiVenture, printr-un singur loc
 * v1.0 · 2026-11-30
 *
 * Singurul loc unde stă cheia Resend (secretul RESEND_API_KEY al acestui Worker).
 * Site-urile NU îl apelează prin internet: îl apelează printr-o legătură internă Cloudflare (service binding),
 * declarată în wrangler.toml-ul fiecărui site:
 *
 *   [[services]]
 *   binding = "EMAIL"
 *   service = "aiventure-email"
 *
 * iar în cod:   const r = await env.EMAIL.trimite({ catre, subiect, html, raspuns_la, site });
 *               → { ok: true, id } sau { ok: false, eroare }
 *
 * Adresa publică a Worker-ului (dacă există) răspunde doar /stare, fără să trimită nimic: nimeni din afară nu poate trimite e-mailuri prin el.
 * Expeditorul e fix (domeniu verificat în Resend); site-ul apelant apare în numele expeditorului și în antetul X-AiVenture-Site.
 */
import { WorkerEntrypoint } from 'cloudflare:workers';

const EXPEDITOR_ADRESA = 'alerts@eu-ai-act-ready.eu';   // domeniu verificat în Resend
const EXPEDITOR_NUME = 'AiVenture';
const RASPUNS_IMPLICIT = 'contact@aiventure.ro';   // D13, 2026-12-07
const MAX_DESTINATARI = 3;
const MAX_HTML = 400000;

const emailValid = e => typeof e === 'string' && /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]{2,}$/.test(e.trim()) && e.length <= 200;

export default class extends WorkerEntrypoint {
  // Adresa publică: doar o verificare de stare, nu trimite nimic.
  async fetch(request) {
    const u = new URL(request.url);
    if (u.pathname === '/stare') {
      return Response.json({ serviciu: 'aiventure-email', versiune: '1.0', cheie_resend: !!this.env.RESEND_API_KEY });
    }
    return new Response('Not found', { status: 404 });
  }

  /** Apelat doar prin service binding: env.EMAIL.trimite({...}). */
  async trimite({ catre, subiect, html, text, raspuns_la, site } = {}) {
    if (!this.env.RESEND_API_KEY) return { ok: false, eroare: 'RESEND_API_KEY lipsește în Worker-ul aiventure-email' };
    const lista = (Array.isArray(catre) ? catre : [catre]).map(x => String(x || '').trim()).filter(Boolean);
    if (!lista.length || lista.length > MAX_DESTINATARI || !lista.every(emailValid)) return { ok: false, eroare: 'Destinatar invalid' };
    const s = String(subiect || '').trim().slice(0, 200);
    if (!s) return { ok: false, eroare: 'Subiect lipsă' };
    if (!html && !text) return { ok: false, eroare: 'Conținut lipsă' };
    if (html && String(html).length > MAX_HTML) return { ok: false, eroare: 'Conținut prea mare' };
    const numeSite = String(site || '').replace(/[^a-z0-9.\- ]/gi, '').slice(0, 60);
    const corp = {
      from: `${EXPEDITOR_NUME}${numeSite ? ' · ' + numeSite : ''} <${EXPEDITOR_ADRESA}>`,
      to: lista,
      reply_to: emailValid(raspuns_la) ? raspuns_la.trim() : RASPUNS_IMPLICIT,
      subject: s,
      headers: { 'X-AiVenture-Site': numeSite || 'necunoscut' }
    };
    if (html) corp.html = String(html);
    if (text) corp.text = String(text).slice(0, MAX_HTML);
    try {
      const r = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: { Authorization: `Bearer ${this.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(corp)
      });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) return { ok: false, eroare: `Resend ${r.status}: ${String(j.message || j.error || '').slice(0, 200)}` };
      return { ok: true, id: j.id || '' };
    } catch (e) {
      return { ok: false, eroare: String(e?.message || e).slice(0, 200) };
    }
  }
}
