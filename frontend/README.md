# CRM

Campaign management, content production and multi-channel planning.

Stack: Next.js 14 and Tailwind (frontend), Express and Mongoose (backend), MongoDB.

## Run

1. Set `MONGODB_URI` in `.env`. `docker compose up -d` starts a local MongoDB.
2. `npm install`, then `npm run install:all`
3. `npm run dev` and open http://localhost:3000

`.env` is the only configuration file. It is git-ignored; do not commit real keys.

| Variable | Purpose |
| --- | --- |
| MONGODB_URI, API_PORT | Database and API port (not PORT, which Next.js uses for itself) |
| ADMIN_EMAIL, ADMIN_PASSWORD, ADMIN_SECRET | Admin login (gear icon in the sidebar) |
| AI_API_KEY, AI_MODEL | Writer Agent and topic suggestions (Anthropic API). Empty means template mode |
| EMAIL_API_KEY, WHATSAPP_TOKEN, SOCIAL_API_KEY, CMS_API_URL, KEYWORD_API_KEY | Provider status shown in Admin. No provider is wired up yet |

## Modules

Home, Leads, Campaigns (campaign workspace and content pipeline), Knowledge Base, Email, WhatsApp, Blog, Social Media, Bot. Admin is the icon at the bottom of the sidebar.

The Knowledge Base holds the facts the writer may use. Facts can be imported from a website or added by hand. Only approved facts reach the brief, and any fact marked "Needs a decision" blocks the content it could affect.

## Content flow

Fill in a campaign (Persona, Journey, Guidelines, Solutions & Competitors, Keywords) and click Next. Choose the personas, channels, journey stages and weekly plan.

- Email and WhatsApp pieces are laid out by journey stage, one per persona.
- Blog and Social Media pieces are laid out by weekday.
- Pieces are generated one at a time on the server (Brief, Create, Verify), so it continues if the browser is closed. A server restart marks running pieces as failed and they can be retried.
- When generation finishes, the campaign moves to the Review page, which has one tab per channel. Only an admin can approve, reject or request changes, and Approve all works per channel.
- Approved pieces can be added to the Email, WhatsApp, Blog and Social Media pages from "Add from pipeline".

## Not implemented

- Sending and publishing through providers (Email, WhatsApp, social, blog CMS). Items are planned and marked published by hand.
- Keyword volume and difficulty (needs a provider). Suggestions come from Google autocomplete.
- Delivery and engagement analytics (need provider data).
- User accounts, roles and permissions beyond the single admin login.
- A job queue. Pipeline jobs run in the API process.
