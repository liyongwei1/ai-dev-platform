FROM node:18-alpine AS builder

WORKDIR /app

# 使用国内 npm 镜像（第一次用）
RUN npm config set registry https://registry.npmmirror.com

# 复制 package.json
COPY package.json package-lock.json* ./

# 复制本地缓存的 node_modules
COPY node_modules ./node_modules

# 挂载 npm cache
RUN --mount=type=cache,target=/root/.npm \
    npm install

COPY . .

RUN npm run build

FROM nginx:alpine

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 3000

CMD ["nginx", "-g", "daemon off;"]
