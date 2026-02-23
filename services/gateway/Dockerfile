FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/gateway/package.json ./services/gateway/

RUN npm install --workspace=services/gateway --include-workspace-root 2>/dev/null || npm install

COPY packages/ ./packages/
COPY services/gateway/ ./services/gateway/

WORKDIR /app/services/gateway

CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
