FROM node:26-slim

WORKDIR /app

COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/engine ./packages/engine
COPY apps/api ./apps/api

RUN mkdir -p node_modules/@runway && ln -s ../../packages/engine node_modules/@runway/engine

ENV NODE_ENV=production
ENV PORT=8080
EXPOSE 8080

CMD ["node", "apps/api/src/server.ts"]
