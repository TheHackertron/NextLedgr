FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/analytics/package.json ./services/analytics/
RUN npm install --workspace=services/analytics --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/analytics/ ./services/analytics/
WORKDIR /app/services/analytics
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
