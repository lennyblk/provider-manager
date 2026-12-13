# Dependencies, shared by dev and the production build.
FROM node:22-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci

# Dev: Vite dev server. The source is mounted as a volume by compose.yml,
# so edits on the host reload the page without rebuilding the image.
FROM deps AS dev
EXPOSE 5173
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]

# Build: tests must pass before the site is built.
FROM deps AS build
COPY . .
RUN npm test && npm run build

# Prod: static files only, served by nginx as a non-root user on port 8080.
FROM nginxinc/nginx-unprivileged:alpine AS prod
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
