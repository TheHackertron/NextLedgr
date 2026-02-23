FROM node:20-alpine

WORKDIR /app

COPY package.json ./
COPY packages/shared-types/package.json ./packages/shared-types/
COPY packages/shared-utils/package.json ./packages/shared-utils/
COPY services/user/package.json ./services/user/

RUN npm install --workspace=services/user --include-workspace-root 2>/dev/null || npm install

COPY packages/ ./packages/
COPY services/user/ ./services/user/

WORKDIR /app/services/user

CMD ["npx", "ts-node", "--transpile-only", "src/index.ts"]
