# Многостадийная сборка FindSport (ТЗ п. 4.12.7 — развертывание в контейнерах).
# Сборка: mvn package вне контейнера; запуск образа: docker compose -f docker-compose.yml -f docker-compose.prototype.yml up --build

FROM maven:3.9-eclipse-temurin-21 AS build
WORKDIR /build
# Зависимости кэшируются отдельным слоем: правка исходников не пересобирает их заново.
COPY pom.xml .
RUN mvn -B -q dependency:go-offline
COPY src ./src
RUN mvn -B -q package -DskipTests

FROM eclipse-temurin:21-jre
WORKDIR /app
RUN useradd --system --create-home --uid 10001 findsport
COPY --from=build /build/target/findsport-0.0.1-SNAPSHOT.jar app.jar
# Пользовательские файлы хранятся вне каталога приложения (ТЗ п. 4.13.7).
RUN mkdir -p /var/lib/findsport/uploads && chown -R findsport /var/lib/findsport
USER findsport
ENV JAVA_OPTS="-XX:MaxRAMPercentage=75 -Duser.timezone=Europe/Minsk"
EXPOSE 8080
ENTRYPOINT ["sh", "-c", "exec java $JAVA_OPTS -jar app.jar"]
