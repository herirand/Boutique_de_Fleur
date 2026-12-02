FROM postgres:16-alpine

ENV POSTGRES_USER=appboutique
ENV POSTGRES_DB=appdb

#juste pour le teste en local
ENV POSTGRES_HOST_AUTH_METHOD=trust 

EXPOSE 5432

HEALTHCHECK --interval=5s --timeout=3s --retries=10 \
  CMD pg_isready -U appboutique -d appdb || exit 1
