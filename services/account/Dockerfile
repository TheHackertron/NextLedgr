FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/account/package.json ./services/account/
RUN npm install --workspace=services/account --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/account/ ./services/account/
WORKDIR /app/services/account
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
