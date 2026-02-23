FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/transaction/package.json ./services/transaction/
RUN npm install --workspace=services/transaction --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/transaction/ ./services/transaction/
WORKDIR /app/services/transaction
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
