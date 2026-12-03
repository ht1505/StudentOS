FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY --chown=node:node package*.json ./
RUN npm ci --omit=dev && mkdir uploads && chown node:node uploads
COPY --chown=node:node . .
USER node
EXPOSE 3001
CMD ["node", "src/server.js"]
