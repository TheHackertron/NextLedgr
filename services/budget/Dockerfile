FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/budget/package.json ./services/budget/
RUN npm install --workspace=services/budget --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/budget/ ./services/budget/
WORKDIR /app/services/budget
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
