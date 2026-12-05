FROM node:22-alpine
WORKDIR /app
RUN npm install -g pnpm@12.16.1
COPY package.json pnpm-lock.yaml ./
RUN pnpm install --prod --frozen-lockfile
COPY index.js ./
ENV PORT=8080
EXPOSE 8080
CMD ["node", "index.js"]
