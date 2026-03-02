# Deployment Guide — Kiro Maitre D'

## AWS Account & Region

- Account: `128955061070`
- Region: `us-east-1`

## Architecture

```
CloudFront (E1GLXJDU2EWC9Z)
  └─ S3: dinner-ai-frontend-128955061070   (static SPA)

API Gateway (HTTP API) → Lambda: dinner-ai-api
  └─ Bedrock (Claude claude-sonnet-4-20250514) for dish analysis
```

CloudFront uses OAC (Origin Access Control ID `E18E87GQ3I8OVV`) to read from S3.

## Prerequisites

- Node.js 20+
- AWS CLI v2 configured with credentials for account `128955061070`
- `npm install` has been run

## 1. Frontend Deploy (S3 + CloudFront)

The frontend is a Vite React SPA. For production, set `VITE_API_URL` to the API Gateway URL if the API is on a different origin. If omitted, API calls use relative paths (works when served behind the same domain).

```powershell
# Build
npm run build

# Sync to S3
aws s3 sync dist/ s3://dinner-ai-frontend-128955061070 --delete --region us-east-1

# Invalidate CloudFront cache
aws cloudfront create-invalidation --distribution-id E1GLXJDU2EWC9Z --paths "/*"
```

That's it for UI-only changes.

## 2. Backend Deploy (Lambda)

The Lambda function is defined in `infra/cfn-backend.yaml` (CloudFormation stack name: look for `dinner-ai` stacks).
The handler source is `infra/lambda/handler.ts` (standalone) and `server/lambda.ts` (uses shared services).

### Build the Lambda zip

The Lambda bundle lives in `dist-lambda/`. It contains:
- `index.mjs` — compiled handler
- `data/menu.json` — dinner menu
- `agent-prompt.json` — AI persona config

```powershell
# Build (however the project currently bundles — check for esbuild or similar)
# Then zip:
Compress-Archive -Path dist-lambda/* -DestinationPath lambda-dist.zip -Force

# Upload to S3 (the CFN template references S3BucketName + S3Key)
aws s3 cp lambda-dist.zip s3://<lambda-bucket>/lambda-dist.zip --region us-east-1

# Update the Lambda function directly (faster than a full CFN update):
aws lambda update-function-code `
  --function-name dinner-ai-api `
  --s3-bucket <lambda-bucket> `
  --s3-key lambda-dist.zip `
  --region us-east-1
```

### Or update via CloudFormation

```powershell
aws cloudformation deploy `
  --template-file infra/cfn-backend.yaml `
  --stack-name dinner-ai-backend `
  --parameter-overrides S3BucketName=<lambda-bucket> S3Key=lambda-dist.zip `
  --capabilities CAPABILITY_NAMED_IAM `
  --region us-east-1
```

## 3. Infrastructure Reference

| Resource | File |
|---|---|
| Backend stack (Lambda + API GW) | `infra/cfn-backend.yaml` |
| CloudFront distribution config | `infra/cf-distribution.json` |
| S3 bucket policy (OAC) | `infra/bucket-policy.json` |
| Lambda IAM trust policy | `infra/trust-policy.json` |
| Bedrock IAM policy | `infra/bedrock-policy.json` |

## 4. Environment Variables

| Variable | Where | Purpose |
|---|---|---|
| `VITE_API_URL` | Frontend build-time | API Gateway base URL (omit for relative paths) |
| `AGENT_PROMPT_PATH` | Lambda env (set in CFN) | Path to agent-prompt.json inside the zip |
| `NODE_OPTIONS` | Lambda env (set in CFN) | `--enable-source-maps` |

## 5. Gotchas

- The apostrophe in "Maitre D'" must be escaped in YAML (use double quotes around the value). See `cfn-backend.yaml` Description field.
- CloudFront custom error responses rewrite 403/404 → `/index.html` (SPA routing).
- Lambda timeout is 30s, memory 512MB — Bedrock calls can be slow, don't lower these.
- The frontend `dist/` folder is the build output. Always run `npm run build` before syncing.
