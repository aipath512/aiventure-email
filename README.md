# aiventure-email

Trimiterea e-mailurilor (Resend) pentru **toate site-urile AiVenture**, dintr-un singur loc. v1.0 · 2026-11-30

- Cheia Resend stă **doar aici**, ca secret `RESEND_API_KEY` al Worker-ului `aiventure-email`.
- Site-urile îl apelează printr-o **legătură internă Cloudflare (service binding)**, nu prin internet. Nimeni din afară nu poate trimite e-mailuri prin el.
- Expeditor implicit: `alerts@eu-ai-act-ready.eu`; opțional `expeditor: 'contact@5thelement.ai'` pentru e-mailurile către clienți (ambele domenii verificate în Resend); răspunsurile merg implicit la `contact@aiventure.ro`.

## Cum îl folosește un site

În `wrangler.toml` al site-ului:

```toml
[[services]]
binding = "EMAIL"
service = "aiventure-email"
```

În cod (Pages Function sau Worker):

```js
const r = await env.EMAIL.trimite({ catre: 'client@firma.ro', subiect: 'Raportul', html: '<p>…</p>', site: 'aiventure.ro' });
// r = { ok: true, id } sau { ok: false, eroare }
```

## Site-uri legate

| Site | Ce trimite |
|---|---|
| aiventure.ro | raportul auditului gratuit (/audit/), raportul WAO, notificările de lead |

## Verificare

`/stare` arată dacă cheia este pusă (`cheie_resend: true`), fără să trimită nimic.
