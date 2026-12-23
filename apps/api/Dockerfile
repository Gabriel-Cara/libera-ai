FROM node:22-alpine AS base
RUN npm install -g pnpm@11.15.1
WORKDIR /app

FROM base AS build
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --filter api...
COPY apps/api apps/api
RUN pnpm --filter api build

FROM base
ENV NODE_ENV=production
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/api/package.json apps/api/
RUN pnpm install --frozen-lockfile --prod --filter api...
COPY --from=build /app/apps/api/dist apps/api/dist
USER node
EXPOSE 3333
CMD ["node", "apps/api/dist/server.js"]
