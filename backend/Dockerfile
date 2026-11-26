FROM node:22-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY tsconfig.json ./
COPY src ./src
COPY supabase ./supabase

RUN npm run build

EXPOSE 3001

CMD ["npm", "start"]
