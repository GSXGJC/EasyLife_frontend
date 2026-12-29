# ==========================================
# 阶段 1：构建前端（用 Node 打包出 dist）
# ==========================================
FROM node:22-alpine AS build

WORKDIR /app

# 1. 先复制依赖文件，利用 Docker 缓存
COPY package*.json ./

# 2. 安装依赖（如果有 package-lock.json，用 npm ci 更快更严格）
RUN npm ci

# 3. 复制剩余的所有源码
COPY . .

# 4. 执行打包，生成 dist 目录
RUN npm run build


# ==========================================
# 阶段 2：Nginx 托管（只拿 dist，丢弃 Node）
# ==========================================
FROM nginx:stable-alpine

# 5. 把第一阶段构建出来的 dist，复制到 Nginx 的默认网站目录
COPY --from=build /app/dist /usr/share/nginx/html

# 6. 把你的 nginx.conf 复制过去，覆盖 Nginx 的默认配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

# 7. 声明容器使用 80 端口（文档说明作用）
EXPOSE 80

# 8. 容器启动时，前台运行 Nginx
CMD ["nginx", "-g", "daemon off;"]
