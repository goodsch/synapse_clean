# NeuroGarden Frontend - Multi-stage Dockerfile
# Vue 3 + TypeScript + Vite application

# ============================================================================
# Stage 1: Base Dependencies
# ============================================================================
FROM node:22-alpine AS base

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --prefer-offline --no-audit

# ============================================================================
# Stage 2: Development Stage
# ============================================================================
FROM base AS development

# Install wget for health checks
RUN apk add --no-cache wget

# Install development dependencies
RUN npm ci --prefer-offline

# Copy source code
COPY . .

# Expose Vite dev server port
EXPOSE 5173

# Health check for development server
HEALTHCHECK --interval=30s --timeout=10s --start-period=30s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:5173/ || exit 1

# Start development server
CMD ["npm", "run", "dev", "--", "--host", "0.0.0.0"]

# ============================================================================
# Stage 3: Build Stage
# ============================================================================
FROM base AS builder

# Copy source code
COPY . .

# Build application (runs type-check and vite build)
RUN npm run build

# ============================================================================
# Stage 4: Production Stage
# ============================================================================
FROM nginx:alpine AS production

# Install curl for health checks
RUN apk add --no-cache curl

# Copy custom nginx configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

# Copy built assets from builder stage
COPY --from=builder /app/dist /usr/share/nginx/html

# Create non-root user
RUN addgroup -g 1001 neurogarden && \
    adduser -D -u 1001 -G neurogarden neurogarden && \
    chown -R neurogarden:neurogarden /usr/share/nginx/html && \
    chown -R neurogarden:neurogarden /var/cache/nginx && \
    chown -R neurogarden:neurogarden /var/log/nginx && \
    touch /var/run/nginx.pid && \
    chown neurogarden:neurogarden /var/run/nginx.pid

# Switch to non-root user
USER neurogarden

# Expose port 80
EXPOSE 80

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=10s --retries=3 \
    CMD curl -f http://localhost:80/ || exit 1

# Start nginx
CMD ["nginx", "-g", "daemon off;"]