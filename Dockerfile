# Многостадийная сборка FindSport (ТЗ п. 4.12.7 — развертывание в контейнерах).
# Стадия 1: сборка React/TypeScript SPA -> src/main/resources/static
# Стадия 2: сборка Spring Boot JAR (Java 21)
# Стадия 3: минимальный runtime-образ под непривилегированным пользователем с HEALTHCHECK

FROM node:22-alpine AS frontend-build
WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend ./
RUN npm run build

FROM maven:3.9-eclipse-temurin-21 AS backend-build
WORKDIR /build
COPY pom.xml .
COPY config ./config
COPY src ./src
COPY --from=frontend-build /workspace/src/main/resources/static ./src/main/resources/static
RUN --mount=type=cache,target=/root/.m2 mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN apt-get update && apt-get install -y --no-install-recommends curl && rm -rf /var/lib/apt/lists/* \
    && useradd --system --create-home --uid 10001 findsport
COPY --from=backend-build /build/target/findsport-1.0.0.jar app.jar
RUN mkdir -p /var/lib/findsport/uploads && chown -R findsport /var/lib/findsport
USER findsport
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -Duser.timezone=Europe/Minsk"
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
    CMD curl -fsS http://localhost:8080/actuator/health || exit 1
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
