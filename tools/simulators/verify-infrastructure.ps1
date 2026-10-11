# Creates only an ephemeral, randomly named PostgreSQL 16 test container.
# Does not read .env or touch the existing hkdn-postgres/application database.
$name = 'hkdn-task7-test-' + [guid]::NewGuid().ToString('N')
$adminPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$appPassword = [guid]::NewGuid().ToString('N') + [guid]::NewGuid().ToString('N')
$previousDatabase = $env:DATABASE_URL
$previousAdmin = $env:TEST_DATABASE_ADMIN_URL
$previousApp = $env:TEST_DATABASE_URL
$created = $false
try {
  $null = docker run -d --name $name -e POSTGRES_USER=task7_admin -e "POSTGRES_PASSWORD=$adminPassword" -e POSTGRES_DB=hkdn_test -p '127.0.0.1::5432' postgres:16-alpine
  if ($LASTEXITCODE -ne 0) { throw 'Cannot create isolated PostgreSQL test container' }
  $created = $true
  $ready = $false
  for ($attempt = 0; $attempt -lt 30; $attempt++) {
    $null = docker exec $name pg_isready -U task7_admin -d hkdn_test 2>$null
    if ($LASTEXITCODE -eq 0) { $ready = $true; break }
    Start-Sleep -Seconds 1
  }
  if (-not $ready) { throw 'Isolated PostgreSQL did not become ready' }
  $binding = docker port $name 5432/tcp
  $port = ($binding.Trim() -split ':')[-1]
  $env:DATABASE_URL = "postgresql://task7_admin:${adminPassword}@127.0.0.1:${port}/hkdn_test?schema=public"
  $env:TEST_DATABASE_ADMIN_URL = $env:DATABASE_URL
  $env:TEST_DATABASE_URL = "postgresql://task7_app:${appPassword}@127.0.0.1:${port}/hkdn_test?schema=public"
  pnpm --filter @hkdn/database migrate:deploy
  if ($LASTEXITCODE -ne 0) { throw 'Test migration deployment failed' }
  $sql = "CREATE ROLE task7_app LOGIN NOSUPERUSER NOBYPASSRLS PASSWORD '$appPassword'; GRANT USAGE ON SCHEMA public,app TO task7_app; GRANT SELECT ON ALL TABLES IN SCHEMA public TO task7_app; GRANT EXECUTE ON ALL FUNCTIONS IN SCHEMA app TO task7_app;"
  $null = docker exec $name psql -v ON_ERROR_STOP=1 -U task7_admin -d hkdn_test -c $sql
  if ($LASTEXITCODE -ne 0) { throw 'Test-only non-bypass role setup failed' }
  pnpm test:integration --force
  if ($LASTEXITCODE -ne 0) { throw 'Root integration verification failed' }
} finally {
  $env:DATABASE_URL = $previousDatabase
  $env:TEST_DATABASE_ADMIN_URL = $previousAdmin
  $env:TEST_DATABASE_URL = $previousApp
  if ($created) { $null = docker rm -f $name }
}
