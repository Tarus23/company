# Use official Node.js image as base
FROM node:20

# Set the working directory
WORKDIR /app

# Set Node.js memory limit
ENV NODE_OPTIONS="--max-old-space-size=4096"

# Copy package.json and package-lock.json
COPY package*.json ./

# Install dependencies
RUN npm install


# Install dependencies
RUN apt-get update && apt-get install -y \
    libnss3 \
    libatk-bridge2.0-0 \
    libx11-xcb1 \
    libxkbcommon0 \
    libxcomposite1 \
    libxdamage1 \
    libxrandr2 \
    libxshmfence1 \
    libxss1 \
    libxtst6 \
    libgbm1 \
    libasound2 \
    libpango-1.0-0 \
    libcups2 \
    libgdk-pixbuf2.0-0 \
    libgdk-pixbuf-xlib-2.0-0 \
    libgtk-3-0


# Copy the rest of your application code
COPY . .

# To flush the cache files
RUN rm -rf .cache

# Generate Prisma client
RUN npx prisma generate 

# migration manually
# RUN npx prisma migrate deploy

# Build the TypeScript code
RUN npm run build


# Expose the port your app runs on

EXPOSE 5000

# Start the application
CMD ["npm","run","dev"]