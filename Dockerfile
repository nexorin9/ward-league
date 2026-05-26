# Ward-League Docker Image
# Node.js 22+ for TypeScript/Node.js backend and React frontend

FROM node:22-slim AS base

# Install dependencies for building
FROM base AS deps

WORKDIR /app

# Copy package files for dependency installation
COPY package.json package-lock.json* ./

# Install all dependencies (including devDependencies for building)
RUN npm ci

# Copy source code
FROM deps AS builder

WORKDIR /app

COPY . .

# Build the application (TypeScript compilation + Vite frontend build)
RUN npm run build

# Production stage
FROM base AS production

WORKDIR /app

# Create non-root user for security
RUN groupadd -r appgroup && useradd -r -g appgroup appuser

# Copy built application from builder stage
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/package.json ./package.json

# Copy other necessary directories
COPY --from=builder /app/templates ./templates
COPY --from=builder /app/data ./data

# Create logs directory
RUN mkdir -p logs && chown -R appuser:appgroup /app

# Switch to non-root user
USER appuser

# Expose port
EXPOSE 4000

# Set environment variables
ENV NODE_ENV=production
ENV PORT=4000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:4000/health/ || exit 1

# Start the application
CMD ["node", "dist/server/index.js"]