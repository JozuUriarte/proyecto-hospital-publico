# Usamos una versión ligera de Node
FROM node:18-alpine

# Carpeta de trabajo
WORKDIR /app

# Copiamos los archivos de dependencias
COPY package*.json ./

# Instalamos todo
RUN npm install

# Copiamos el resto del código
COPY . .

# Exponemos el puerto
EXPOSE 5000

# Comando de inicio
CMD ["node", "index.js"]