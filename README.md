# Kiro Maitre D' - Dinner AI Showcase

A mobile-first web app for an exclusive CEO dinner event in Vietnam. Guests scan a QR code, photograph dishes with their phone camera, and receive AI-powered analysis — ingredient breakdowns, nutritional info, health insights, and a sarcastic voice summary delivered by an animated Kiro ghost avatar.

## How It Works

1. Guest scans a QR code → lands on the welcome screen
2. Taps "Start Camera" → device camera opens fullscreen
3. Takes a photo of a dish → photo is sent to the backend
4. Backend matches the dish against a pre-loaded dinner menu using Amazon Bedrock (Claude Vision)
5. Results appear with health insights, ingredients, nutrition bars, and a spoken summary from the Kiro avatar

Works on dishes not on the menu too — the AI provides a best-effort analysis with the same personality.

## Architecture

```
┌─────────────────────────────────────────────┐
│  Client (React SPA on CloudFront/S3)        │
│                                             │
│  WelcomeScreen → CameraModule → ResultsDisplay + AIAvatar
│  Camera capture, TTS, animations — all client-side
└──────────────┬──────────────────────────────┘
               │ POST /api/analyze (base64 JPEG)
               │ GET  /api/menu
               ▼
┌─────────────────────────────────────────────┐
│  Backend (Lambda + API Gateway)             │
│                                             │
│  Menu Service — loads menu.json at cold start
│  Dish Analyzer — sends photo + menu context │
│  to Bedrock Claude Vision, returns structured JSON
└──────────────┬──────────────────────────────┘
               │ Converse API
               ▼
┌─────────────────────────────────────────────┐
│  Amazon Bedrock (Claude Sonnet 4)           │
│  Vision model for dish recognition          │
└─────────────────────────────────────────────┘
```

### Frontend
- React 19 + TypeScript, built with Vite
- Camera via `getUserMedia` API (rear camera, indoor lighting optimized)
- Voice summary via Web Speech API (`SpeechSynthesis`)
- Animated Kiro ghost SVG (official kiro.dev logo) with bob/glow/blink during speech
- Dark elegant theme with gold accents — fine dining aesthetic
- Deployed to S3 + CloudFront

### Backend
- Lambda function (Node.js 20, ESM) behind HTTP API Gateway
- Express-style request routing (menu + analyze endpoints)
- Pre-loaded dinner menu as JSON context for the vision model
- Configurable AI personality via `config/agent-prompt.json` (sarcasm, enthusiasm, cultural context dials)
- IAM role with Bedrock permissions — no hardcoded credentials

### Infrastructure
- CloudFormation template at `infra/cfn-backend.yaml`
- S3 bucket for frontend static assets
- CloudFront distribution for HTTPS + CDN
- Lambda + HTTP API Gateway for the backend
- IAM role with `bedrock:InvokeModel` and `bedrock:Converse` permissions

## Project Structure

```
├── src/                    # React frontend
│   ├── components/         # UI components (WelcomeScreen, CameraModule, ResultsDisplay, AIAvatar, KiroLogo)
│   ├── services/           # Client services (voiceEngine, menuService, analysisSerializer)
│   ├── types/              # TypeScript interfaces
│   └── styles/             # Global theme CSS variables
├── server/                 # Backend
│   ├── services/           # Menu loading, Bedrock dish analyzer
│   ├── data/               # menu.json (dinner menu)
│   ├── index.ts            # Express server (local dev)
│   └── lambda.ts           # Lambda handler (production)
├── config/
│   └── agent-prompt.json   # AI personality configuration
├── infra/
│   └── cfn-backend.yaml    # CloudFormation template
└── .kiro/specs/            # Spec-driven development artifacts
```

## Local Development

```bash
npm install

# Start backend (needs AWS credentials for Bedrock)
npm run server

# Start frontend (proxies /api to localhost:3001)
npm run dev

# Run tests
npm test
```

## Deployment

```bash
# Build frontend with production API URL
VITE_API_URL="https://<api-gateway-id>.execute-api.us-east-1.amazonaws.com" npm run build

# Bundle Lambda
npx esbuild server/lambda.ts --bundle --platform=node --target=node20 \
  --outfile=lambda-dist/server/index.mjs --format=esm \
  --external:@aws-sdk/client-bedrock-runtime

# Deploy via CloudFormation
aws cloudformation deploy --template-file infra/cfn-backend.yaml \
  --stack-name dinner-ai-backend \
  --parameter-overrides S3BucketName=<bucket> S3Key=lambda-dist.zip \
  --capabilities CAPABILITY_NAMED_IAM

# Upload frontend to S3 + invalidate CloudFront
aws s3 sync dist/ s3://<frontend-bucket> --delete
aws cloudfront create-invalidation --distribution-id <dist-id> --paths "/*"
```

## AI Personality

The avatar's tone is controlled by `config/agent-prompt.json`:

| Dial | Range | What it does |
|------|-------|-------------|
| Sarcasm | 0–10 | How snarky the commentary gets |
| Enthusiasm | 0–10 | Energy level of delivery |
| Technical depth | 0–10 | How detailed the nutrition science is |
| Cultural context | 0–10 | How much Vietnamese food history to weave in |

## Tech Stack

- React 19, TypeScript, Vite
- Amazon Bedrock (Claude Sonnet 4) for vision AI
- AWS Lambda, API Gateway, S3, CloudFront
- Web Speech API for TTS
- fast-check for property-based testing
- vitest + @testing-library/react for unit tests
