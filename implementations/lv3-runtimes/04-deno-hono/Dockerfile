FROM denoland/deno:2.9.10

WORKDIR /app
RUN chown deno:deno /app

COPY --chown=deno:deno deno.json ./
COPY --chown=deno:deno src ./src

USER deno

RUN deno cache src/server.ts

ENV PORT=3000
ENV DATABASE_PATH=/data/steam.db

EXPOSE 3000

CMD ["run", "--allow-net", "--allow-env", "--allow-read", "--allow-write", "src/server.ts"]
