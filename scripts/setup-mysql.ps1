param(
    [string]$EnvFile = (Join-Path (Split-Path $PSScriptRoot -Parent) '.env')
)

$ErrorActionPreference = 'Stop'

if (-not (Test-Path -LiteralPath $EnvFile)) {
    throw "Environment file not found: $EnvFile. Copy .env.example to .env first."
}

$settings = @{}
foreach ($line in [System.IO.File]::ReadAllLines($EnvFile)) {
    if ($line -match '^\s*([^#=\s]+)\s*=(.*)$') {
        $settings[$Matches[1]] = $Matches[2].Trim()
    }
}

$mysqlExe = 'C:\Program Files\MySQL\MySQL Server 8.0\bin\mysql.exe'
if (-not (Test-Path -LiteralPath $mysqlExe)) {
    throw 'MySQL 8 client was not found at the standard installation path.'
}

$hostName = if ($settings['DB_HOST']) { $settings['DB_HOST'] } else { 'localhost' }
$port = if ($settings['DB_PORT']) { $settings['DB_PORT'] } else { '3306' }
$bootstrapUser = if ($settings['DB_BOOTSTRAP_USER']) { $settings['DB_BOOTSTRAP_USER'] } else { 'root' }
$appPassword = $settings['DB_PASSWORD']
if ([string]::IsNullOrWhiteSpace($appPassword)) {
    $randomBytes = [byte[]]::new(32)
    $randomGenerator = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $randomGenerator.GetBytes($randomBytes)
    $randomGenerator.Dispose()
    $appPassword = [Convert]::ToBase64String($randomBytes).TrimEnd('=').Replace('+', '-').Replace('/', '_')
}

$bootstrapUserInput = Read-Host "MySQL administrator username (default: $bootstrapUser)"
if (-not [string]::IsNullOrWhiteSpace($bootstrapUserInput)) { $bootstrapUser = $bootstrapUserInput.Trim() }
$bootstrapSecurePassword = Read-Host "Password for MySQL administrator '$bootstrapUser'" -AsSecureString
$bootstrapPasswordPtr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($bootstrapSecurePassword)
$bootstrapPassword = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($bootstrapPasswordPtr)
$database = 'rural_attendance_db'
$appUser = 'attendance_app'
$appPasswordSql = $appPassword.Replace("'", "''")
$sql = @"
CREATE DATABASE IF NOT EXISTS rural_attendance_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
CREATE USER IF NOT EXISTS '$appUser'@'localhost' IDENTIFIED BY '$appPasswordSql';
ALTER USER '$appUser'@'localhost' IDENTIFIED BY '$appPasswordSql';
GRANT ALL PRIVILEGES ON rural_attendance_db.* TO '$appUser'@'localhost';
"@

try {
    $env:MYSQL_PWD = $bootstrapPassword
    $processInfo = [System.Diagnostics.ProcessStartInfo]::new()
    $processInfo.FileName = $mysqlExe
    $processInfo.Arguments = "--connect-timeout=5 --protocol=tcp --host `"$hostName`" --port `"$port`" --user `"$bootstrapUser`" --batch --skip-column-names"
    $processInfo.UseShellExecute = $false
    $processInfo.CreateNoWindow = $true
    $processInfo.RedirectStandardInput = $true
    $processInfo.RedirectStandardOutput = $true
    $processInfo.RedirectStandardError = $true
    $mysqlProcess = [System.Diagnostics.Process]::new()
    $mysqlProcess.StartInfo = $processInfo
    [void]$mysqlProcess.Start()
    $stdoutTask = $mysqlProcess.StandardOutput.ReadToEndAsync()
    $stderrTask = $mysqlProcess.StandardError.ReadToEndAsync()
    $mysqlProcess.StandardInput.WriteLine($sql)
    $mysqlProcess.StandardInput.Close()
    $mysqlProcess.WaitForExit()
    $mysqlOutput = $stdoutTask.Result
    $mysqlError = $stderrTask.Result
    if ($mysqlProcess.ExitCode -ne 0 -or ($mysqlOutput + $mysqlError) -match '(?m)^ERROR\s+\d+') {
        if ($mysqlError -match 'Access denied') {
            throw 'MySQL rejected the administrator login. Check the username/password and rerun the script.'
        }
        throw 'MySQL setup failed. Check that MySQL80 is running and that the administrator login and permissions are correct.'
    }

    $newEnv = [System.IO.File]::ReadAllText($EnvFile)
    $newEnv = [regex]::Replace($newEnv, '(?m)^\s*DB_USER\s*=.*$', "DB_USER=$appUser")
    $newEnv = [regex]::Replace($newEnv, '(?m)^\s*DB_PASSWORD\s*=.*$', "DB_PASSWORD=$appPassword")
    $newEnv = [regex]::Replace($newEnv, '(?m)^\s*DB_BOOTSTRAP_(USER|PASSWORD)\s*=.*(?:\r?\n|$)', '')
    [System.IO.File]::WriteAllText($EnvFile, $newEnv, [System.Text.UTF8Encoding]::new($false))
    Write-Output 'Database and limited application account are ready. The local .env now uses attendance_app.'
} finally {
    Remove-Item Env:\MYSQL_PWD -ErrorAction SilentlyContinue
    if ($bootstrapPasswordPtr -ne [IntPtr]::Zero) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bootstrapPasswordPtr) }
    $appPassword = $null
    $bootstrapPassword = $null
    $sql = $null
}
