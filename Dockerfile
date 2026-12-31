FROM node:26-alpine

WORKDIR /app

ENV NODE_ENV=production \
    HOME=/tmp \
    npm_config_cache=/tmp/.npm

COPY package.json package-lock.json ./
RUN npm ci --omit=dev

COPY . .

EXPOSE 8000 8081

# La siembra es idempotente: crea la cuenta/personaje de Sun Wukong si faltan y
# repara la mochila; después arranca el motor y el servidor web.
CMD ["sh", "-c", "node tools/seed-wukong.mjs && exec node engine/serve.js"]
