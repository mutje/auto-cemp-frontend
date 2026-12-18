# ČeMP – výsledky

Web s výsledky ČeMP. Data čte z Airtable, kam je zapisují skripty z repa `autocemp`.

Nahoře se volí **ročník** (kalendářní rok), pod ním pohledy:

- **Bloky** – pokusy a body v jednom bloku, po ligách
- **Sezónní pořadí** – součet bodů za sezónu, po ligách
- **Celý ročník** – součet bodů za všechny bloky roku

Ročník bloku se určuje podle data, kdy v Airtable vznikl jeho první záznam (pořadí, případně pokus).
Blok bez dat (právě začínající) patří do aktuálního roku. Sezóna patří do roku svého prvního bloku.

## Lokální vývoj

```bash
cp .env.example .env.local   # doplnit AIRTABLE_TOKEN
npm install
npm run dev
```

Token zůstává ve Vite proxy na tvém počítači, do prohlížeče se nedostane.

## Nasazení na Cloudflare Pages

1. Cloudflare → Workers & Pages → Create → Pages → Connect to Git → tohle repo
2. Framework preset **Vite**, build command `npm run build`, output `dist`
3. Settings → Variables and Secrets: `AIRTABLE_TOKEN` (jako Secret) a `AIRTABLE_BASE_ID`
4. Redeploy

Složka `functions/` se nasadí automaticky jako proxy `/api/airtable/*`, která k požadavkům přidá token
a pustí jen čtení tabulek `Settings`, `Attempts` a `Rankings`.
