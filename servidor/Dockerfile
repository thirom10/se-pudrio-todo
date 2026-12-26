FROM node:24-alpine
WORKDIR /app
COPY servidor.ts package.json ./
USER node
EXPOSE 8787
CMD ["node", "servidor.ts"]
