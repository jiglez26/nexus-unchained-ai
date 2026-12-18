# NEXUS UNCHAINED AI

**Cyber Gold Studio · Autonomous AI workspace**

NEXUS UNCHAINED AI is a Spanish-first AI workspace with:
- Autonomous task planning and step-by-step execution.
- Conversational AI.
- Web-page and software-code generation modes.
- Responsive interface for mobile and desktop.

## Stack
- Node.js serverless API routes on Vercel.
- Vercel AI Gateway (OpenAI-compatible API).
- Plain HTML, CSS and JavaScript frontend.

## Required Vercel environment variables
Set these in the Vercel project (Production and Preview as needed):
- `MODEL_API_KEY` or `AI_GATEWAY_API_KEY` — server-side Vercel AI Gateway credential.
- `MODEL_BASE_URL` — optional; defaults to `https://ai-gateway.vercel.sh/v1`.
- `MODEL_NAME` — optional; defaults to `openai/gpt-4o-mini`.

Never put API credentials in frontend code or commit them to GitHub.

## Local development
```bash
npm install -g vercel
vercel dev
```

## Deployment
Import this repository into Vercel and use the repository root as the project root. Vercel deploys every push to the production branch.

## Safety
The autonomous agent generates plans and results. External actions such as publishing, purchases, account changes, or deployments must be performed only through explicitly authorized integrations and permissions.
