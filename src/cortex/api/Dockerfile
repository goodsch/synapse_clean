# Synapse API Server Docker Configuration
# Multi-stage build for production-ready container

# Build stage
FROM node:18-alpine AS builder

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies (including dev dependencies for build)
RUN npm ci --quiet

# Copy source code
COPY . .

# Run tests and linting
RUN npm run test && npm run lint

# Production stage
FROM node:18-alpine AS production

# Set environment
ENV NODE_ENV=production
ENV PORT=8080
ENV HOST=0.0.0.0

# Create app directory and user
WORKDIR /app

# Create non-root user for security
RUN addgroup -g 1001 -S nodejs && \
    adduser -S synapse -u 1001

# Copy package files and install production dependencies
COPY package*.json ./
RUN npm ci --production --silent && npm cache clean --force

# Copy application files from builder
COPY --from=builder --chown=synapse:nodejs /app/server.js ./
COPY --from=builder --chown=synapse:nodejs /app/middleware/ ./middleware/
COPY --from=builder --chown=synapse:nodejs /app/routes/ ./routes/
COPY --from=builder --chown=synapse:nodejs /app/services/ ./services/
COPY --from=builder --chown=synapse:nodejs /app/websocket/ ./websocket/

# Create necessary directories
RUN mkdir -p logs uploads/documents data && \
    chown -R synapse:nodejs logs uploads data

# Switch to non-root user
USER synapse

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD node -e " \
        const http = require('http'); \
        const options = { \
            hostname: 'localhost', \
            port: process.env.PORT || 8080, \
            path: '/health', \
            timeout: 2000 \
        }; \
        const req = http.request(options, (res) => { \
            res.statusCode === 200 ? process.exit(0) : process.exit(1); \
        }); \
        req.on('error', () => process.exit(1)); \
        req.on('timeout', () => process.exit(1)); \
        req.end();"

# Expose port
EXPOSE 8080

# Labels for metadata
LABEL \
    org.opencontainers.image.title="Synapse API" \
    org.opencontainers.image.description="REST API server for Synapse neural text processing system" \
    org.opencontainers.image.version="1.0.0" \
    org.opencontainers.image.source="https://github.com/synapse/synapse" \
    org.opencontainers.image.licenses="MIT"

# Start the application
CMD ["node", "server.js"]

# Development stage (for local development)
FROM node:18-alpine AS development

ENV NODE_ENV=development
ENV PORT=8080
ENV HOST=0.0.0.0

WORKDIR /app

# Install nodemon for development
RUN npm install -g nodemon

# Copy package files and install all dependencies
COPY package*.json ./
RUN npm install

# Copy source code
COPY . .

# Create directories
RUN mkdir -p logs uploads/documents data

# Expose port and start with nodemon
EXPOSE 8080
CMD ["nodemon", "server.js"]