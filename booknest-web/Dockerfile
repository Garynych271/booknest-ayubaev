FROM node:22-alpine AS build
WORKDIR /app/booknest-web

COPY booknest-web/package.json booknest-web/package-lock.json ./
RUN npm ci
COPY booknest-web/ ./
COPY data/books.js /app/data/books.js
COPY data/books.d.ts /app/data/books.d.ts
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY booknest-web/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/booknest-web/dist /usr/share/nginx/html
EXPOSE 80
