FROM node:24-alpine
WORKDIR /app
COPY *.mjs *.json index.html ./
ENV PORT=7860 ENABLE_EVAL=1 DATA_DIR=/tmp/relay
USER node
EXPOSE 7860
CMD ["node","server.mjs"]
