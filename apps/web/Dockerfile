FROM node:26-slim AS builder

WORKDIR /app
COPY package.json package-lock.json* tsconfig.base.json ./
COPY packages/engine ./packages/engine
COPY apps/web ./apps/web

RUN npm install --legacy-peer-deps --no-audit --no-fund
ARG VITE_API_BASE_URL=/api/v1
ARG VITE_SOLANA_CLUSTER=mainnet-beta
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_SOLANA_CLUSTER=$VITE_SOLANA_CLUSTER
RUN npm run build:web

FROM nginx:1.27-alpine
COPY apps/web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
