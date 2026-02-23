FROM node:20-alpine
WORKDIR /app
COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/notification/package.json ./services/notification/
RUN npm install --workspace=services/notification --include-workspace-root 2>/dev/null || npm install
COPY packages/ ./packages/
COPY services/notification/ ./services/notification/
WORKDIR /app/services/notification
CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
