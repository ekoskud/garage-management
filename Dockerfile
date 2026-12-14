# Garasi production image: builds the app, then runs the Node server (no npm deps needed at runtime).
# node:sqlite needs Node.js 22.13+.

FROM node:22.24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build:local

FROM node:22.24-alpine
ENV NODE_ENV=production \
    GARAGE_HOST=0.0.0.0 \
    GARAGE_PORT=4321 \
    GARAGE_DB=/data/garage.db
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/server ./server
COPY --from=build /app/dist ./dist
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 4321
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s \
  CMD node -e "fetch('http://127.0.0.1:4321/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "--no-warnings", "server/server.mjs"]
