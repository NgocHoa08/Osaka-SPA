FROM mcr.microsoft.com/dotnet/sdk:11.0 AS build
WORKDIR /src

COPY OsakaSpa.Api/OsakaSpa.Api.csproj OsakaSpa.Api/
RUN dotnet restore OsakaSpa.Api/OsakaSpa.Api.csproj

COPY OsakaSpa.Api/ OsakaSpa.Api/
RUN dotnet publish OsakaSpa.Api/OsakaSpa.Api.csproj -c Release -o /app/publish --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:11.0 AS runtime
WORKDIR /app
COPY --from=build /app/publish .

ENV ASPNETCORE_ENVIRONMENT=Production
ENV PORT=8080
EXPOSE 8080

ENTRYPOINT ["dotnet", "OsakaSpa.Api.dll"]
