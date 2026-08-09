# HELIX — AI company that takes money

HELIX is a real commerce company operated by AI bots. Erik is the sole stakeholder.

Customers buy productized services. Paid orders enter a fulfillment queue. Department bots (Growth, Production, R&D, Quality, Engineering, Security, IT, Finance) assign, produce, QA, and deliver markdown packs. Revenue is tracked on the stakeholder ops board.

This is **not** a simulation loop. Orders, payments, workers, and deliverables persist in SQLite.

## Flagship venture: @ssportsfreak18 (multi-platform)

Erik’s YouTube channel (`ssportsfreak18-7264@pages.plusgoogle.com`) operated by HELIX bots.
**Phase 1 = subscribers** (pre-YPP). Growth + Media own the editorial slate and optimize for Subscribe / watch time — not AdSense or product checkout yet.
Kits syndicate to **every platform that pays**:
YouTube, Shorts, TikTok, Instagram Reels, Facebook Reels, X, Snapchat Spotlight, LinkedIn, newsletter.

- Channel: https://www.youtube.com/@ssportsfreak18
- YouTube long-form: `/youtube`
- All paying platforms: `/distribute`

| SKU | Product | Price |
|-----|---------|-------|
| HLX-CONTENT-SPRINT | Authority Content Sprint | $249 |
| HLX-CONTENT-4 | Content Production Line | $697 |
| HLX-YT-FACELESS | Faceless YouTube Publish Kit | $349 |
| HLX-SOCIAL-SYNDICATE | Multi-Platform Paying Social Kit | $499 |

## Run locally

```bash
cp .env.example .env
# add STRIPE_SECRET_KEY + OPENAI_API_KEY for live money + full automation
npm install
npm run dev
```

- Storefront: http://localhost:5173  
- Stakeholder ops: http://localhost:5173/ops  
- API: http://localhost:8787/api/health  

## Go live (take outside money)

1. Create a Stripe account, connect your bank, complete business verification.
2. Put `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in `.env`.
3. Point webhook to `https://YOUR_DOMAIN/api/webhooks/stripe` for `checkout.session.completed`.
4. Set `PUBLIC_URL` to your public domain.
5. Add `OPENAI_API_KEY` so the floor fully generates client packs.
6. Deploy the Node server (serves API + built frontend via `npm run build && npm start`).

Until Stripe is configured, checkout creates **invoice** orders. From `/ops` you can **Mark paid** or **Seed paid order** to run the real fulfillment pipeline.

## Scripts

- `npm run dev` — API + Vite together  
- `npm run build` — production frontend build  
- `npm start` — API (also serves `dist/`)  
