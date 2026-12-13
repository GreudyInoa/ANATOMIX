# syntax=docker/dockerfile:1.7
FROM eclipse-temurin:21-jdk-alpine AS builder
WORKDIR /workspace/backend

COPY backend/.mvn .mvn
COPY backend/mvnw backend/pom.xml ./
RUN sed -i 's/\r$//' mvnw && chmod +x mvnw
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -q dependency:resolve

COPY backend/src src
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B -DskipTests package \
 && cp target/anatomix-backend-0.0.1-SNAPSHOT.jar /workspace/app.jar

FROM eclipse-temurin:21-jre-alpine AS runtime
RUN apk add --no-cache fontconfig ttf-dejavu ffmpeg \
 && fc-cache -f \
 && addgroup -S -g 1001 anatomix \
 && adduser -S -u 1001 -G anatomix -H -D anatomix \
 && mkdir -p /app/uploads/materiales-cursos /app/uploads/materiales-cursos-demo /app/assets/models/eye-v1 \
 && chown -R anatomix:anatomix /app/uploads \
 && chmod 750 /app/uploads /app/uploads/materiales-cursos /app/uploads/materiales-cursos-demo

WORKDIR /app
COPY --from=builder --chown=root:anatomix /workspace/app.jar /app/app.jar
COPY --chown=root:anatomix assets/models/eye-v1 /app/assets/models/eye-v1
RUN chmod 440 /app/app.jar

ENV SERVER_ADDRESS=0.0.0.0 \
    ANATOMIX_EYE_MODEL_DIR=/app/assets/models/eye-v1 \
    ANATOMIX_MATERIALES_DIR=/app/uploads/materiales-cursos \
    ANATOMIX_DEMO_MATERIALES_DIR=/app/uploads/materiales-cursos-demo

EXPOSE 8080
USER anatomix

HEALTHCHECK --interval=10s --timeout=3s --start-period=35s --retries=12 \
  CMD wget -q -O - http://127.0.0.1:8080/api/estado | grep -q disponible

ENTRYPOINT ["java", "-XX:MaxRAMPercentage=75.0", "-Djava.awt.headless=true", "-Djava.security.egd=file:/dev/./urandom", "-jar", "/app/app.jar"]
