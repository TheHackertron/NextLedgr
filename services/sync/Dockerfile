FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/sync/package.json ./services/sync/
RUN npm install --workspace=services/sync --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/sync/ ./services/sync/
WORKDIR /app/services/sync
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
