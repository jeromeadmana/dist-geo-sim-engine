FROM node:20-alpine
WORKDIR /app
COPY package.json .
RUN npm install
COPY . .
ENV GENERATE_SOURCEMAP=false
EXPOSE 3000
CMD ["npm", "start"]
