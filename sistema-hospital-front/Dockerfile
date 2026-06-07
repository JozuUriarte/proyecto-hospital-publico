# (Mantén la Etapa 1 igual...)
FROM node:22-alpine as build
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .
RUN npm run build

# Etapa 2
FROM nginx:alpine
# Copiamos el archivo de configuración que acabamos de crear
COPY nginx.conf /etc/nginx/conf.d/default.conf
# Copiamos los archivos compilados
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]