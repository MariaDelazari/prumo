# Imagens de produção do Prumo: "api" (Node) e "web" (nginx com o site e o proxy para a API).
# Construídas pelo docker-compose.yml da raiz.

# ---------- Build: instala tudo e compila shared, api e web ----------
FROM node:26-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
RUN npm ci
COPY . .
RUN npm run build

# ---------- API: só as dependências de produção e o código compilado ----------
FROM node:26-alpine AS api
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/
COPY apps/api/package.json apps/api/
COPY apps/web/package.json apps/web/
# Só a API e o pacote compartilhado (o React do site não entra nesta imagem).
RUN npm ci --omit=dev -w @prumo/api -w @prumo/shared && npm cache clean --force
COPY --from=build /app/packages/shared/dist packages/shared/dist
COPY --from=build /app/apps/api/dist apps/api/dist
# Pasta dos anexos (volume) pertence ao usuário sem privilégios que roda a API.
RUN mkdir -p /app/dados/anexos && chown -R node:node /app/dados
USER node
EXPOSE 3340
# Aplica as migrations pendentes e só então sobe a API (ela não liga com o schema velho).
CMD ["sh", "-c", "node node_modules/typeorm/cli.js -d apps/api/dist/database/data-source.js migration:run && exec node apps/api/dist/server.js"]

# ---------- Web: o site estático e o proxy /api ----------
FROM nginx:1.30-alpine AS web
COPY infra/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/apps/web/dist /usr/share/nginx/html
EXPOSE 80
