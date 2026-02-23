FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/goal/package.json ./services/goal/
RUN npm install --workspace=services/goal --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/goal/ ./services/goal/
WORKDIR /app/services/goal
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
