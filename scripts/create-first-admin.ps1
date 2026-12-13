$ErrorActionPreference = 'Stop'

$projectRoot = Split-Path $PSScriptRoot -Parent
$envFile = Join-Path $projectRoot '.env'
if (-not (Test-Path -LiteralPath $envFile)) {
    throw 'Project .env was not found. Complete MySQL setup first.'
}

$config = @{}
foreach ($line in [System.IO.File]::ReadAllLines($envFile)) {
    if ($line -match '^\s*([^#=\s]+)\s*=(.*)$') {
        $config[$Matches[1]] = $Matches[2].Trim()
    }
}

if ($config['DB_USER'] -ne 'attendance_app' -or [string]::IsNullOrWhiteSpace($config['DB_PASSWORD'])) {
    throw 'The .env database login is not set to the app account. Complete scripts/setup-mysql.ps1 first.'
}

$mavenRoot = Join-Path $env:USERPROFILE '.m2\repository'
$jars = @(
    (Join-Path $mavenRoot 'org\springframework\security\spring-security-crypto\6.2.4\spring-security-crypto-6.2.4.jar'),
    (Join-Path $mavenRoot 'org\springframework\spring-core\6.1.6\spring-core-6.1.6.jar'),
    (Join-Path $mavenRoot 'org\springframework\spring-jcl\6.1.6\spring-jcl-6.1.6.jar'),
    (Join-Path $mavenRoot 'com\mysql\mysql-connector-j\8.3.0\mysql-connector-j-8.3.0.jar')
)
foreach ($jar in $jars) {
    if (-not (Test-Path -LiteralPath $jar)) { throw "Required project library not found: $jar" }
}

$javaCompiler = (Get-Command javac.exe -ErrorAction Stop).Source
$javaRuntime = (Get-Command java.exe -ErrorAction Stop).Source
$buildRoot = [System.IO.Path]::GetFullPath((Join-Path $env:TEMP ('rural-admin-' + [guid]::NewGuid().ToString('N'))))
$tempRoot = [System.IO.Path]::GetFullPath($env:TEMP).TrimEnd('\') + '\'
if (-not $buildRoot.StartsWith($tempRoot, [System.StringComparison]::OrdinalIgnoreCase)) {
    throw 'Temporary build path failed its safety check.'
}

New-Item -ItemType Directory -Path $buildRoot | Out-Null
try {
    $classpath = $jars -join ';'
    & $javaCompiler -encoding UTF-8 -source 17 -target 17 -cp $classpath -d $buildRoot (Join-Path $PSScriptRoot 'CreateFirstAdmin.java')
    if ($LASTEXITCODE -ne 0) { throw 'Could not compile the local administrator setup tool.' }

    $dbHost = if ($config['DB_HOST']) { $config['DB_HOST'] } else { 'localhost' }
    $dbPort = if ($config['DB_PORT']) { $config['DB_PORT'] } else { '3306' }
    $dbName = if ($config['DB_NAME']) { $config['DB_NAME'] } else { 'rural_attendance_db' }
    $sslMode = if ($config['DB_SSL_MODE']) { $config['DB_SSL_MODE'] } else { 'DISABLED' }

    $env:RURAL_BOOTSTRAP_DB_URL = "jdbc:mysql://${dbHost}:${dbPort}/${dbName}?sslMode=${sslMode}&allowPublicKeyRetrieval=true&serverTimezone=UTC&characterEncoding=UTF-8"
    $env:RURAL_BOOTSTRAP_DB_USER = $config['DB_USER']
    $env:RURAL_BOOTSTRAP_DB_PASSWORD = $config['DB_PASSWORD']
    $env:RURAL_BOOTSTRAP_ALLOWED_EMAIL_DOMAINS = $config['ALLOWED_EMAIL_DOMAINS']

    & $javaRuntime -cp "$buildRoot;$classpath" CreateFirstAdmin
    if ($LASTEXITCODE -ne 0) { throw 'Administrator setup did not complete.' }
} finally {
    Remove-Item Env:\RURAL_BOOTSTRAP_DB_URL -ErrorAction SilentlyContinue
    Remove-Item Env:\RURAL_BOOTSTRAP_DB_USER -ErrorAction SilentlyContinue
    Remove-Item Env:\RURAL_BOOTSTRAP_DB_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:\RURAL_BOOTSTRAP_ALLOWED_EMAIL_DOMAINS -ErrorAction SilentlyContinue
    Remove-Item -LiteralPath $buildRoot -Recurse -Force -ErrorAction SilentlyContinue
}
