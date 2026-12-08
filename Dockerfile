FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production PORT=5555
# No npm dependencies: copy only the app files, never .env or other secrets.
COPY package.json server.js digikala.js ./
COPY public ./public
USER node
EXPOSE 5555
CMD ["node", "server.js"]
