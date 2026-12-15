FROM node:26-slim AS build
WORKDIR /app
# The model runs on the CPU, so skip the large GPU libraries.
ENV ONNXRUNTIME_NODE_INSTALL_CUDA=skip
# better-sqlite3 is compiled from source when no ready-made build matches this Node version.
RUN apt-get update && apt-get install -y --no-install-recommends python3 make g++ ca-certificates
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
# The index and the model go into the image, so the server starts without downloading anything.
RUN npm run build && npm run build:index && npm prune --omit=dev

FROM node:26-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0
COPY --from=build --chown=node:node /app/package.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
COPY --from=build --chown=node:node /app/data ./data
USER node
EXPOSE 3000
HEALTHCHECK --start-period=20s CMD ["node", "-e", "fetch(`http://127.0.0.1:${process.env.PORT ?? 3000}/health`).then((r) => process.exit(r.ok ? 0 : 1), () => process.exit(1))"]
CMD ["node", "dist/server/bin/http.js"]
