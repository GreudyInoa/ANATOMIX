[CmdletBinding()]
param(
    [switch]$InicializarDemo,
    [switch]$SinBuild
)

$ErrorActionPreference = 'Stop'

$raiz = Resolve-Path (Join-Path $PSScriptRoot '..')
$composeFile = Join-Path $PSScriptRoot 'compose.app.demo.yaml'
$envFile = Join-Path $PSScriptRoot '.env.app.demo'
$envExample = Join-Path $PSScriptRoot '.env.app.demo.example'

if (-not (Get-Command docker -ErrorAction SilentlyContinue)) {
    throw 'Docker no esta disponible en PATH. Instala o inicia Docker Desktop antes de continuar.'
}

$ErrorActionPreference = 'Continue'
docker compose version | Out-Null
if ($LASTEXITCODE -ne 0) {
    throw 'Docker Compose v2 no responde correctamente.'
}
$ErrorActionPreference = 'Stop'

if (-not (Test-Path $envFile)) {
    Write-Error "Falta $envFile. Copia '$envExample' a '$envFile' y completa las claves locales de PostgreSQL y MongoDB."
    exit 1
}

$variablesRequeridas = @(
    'ANATOMIX_DEMO_PG_PASSWORD',
    'ANATOMIX_DEMO_DB_PASSWORD',
    'ANATOMIX_DEMO_MONGO_ROOT_PASSWORD',
    'ANATOMIX_DEMO_MONGO_APP_PASSWORD'
)

$valores = @{}
foreach ($linea in Get-Content $envFile) {
    $limpia = $linea.Trim()
    if (-not $limpia -or $limpia.StartsWith('#')) { continue }
    $indice = $limpia.IndexOf('=')
    if ($indice -gt 0) {
        $clave = $limpia.Substring(0, $indice).Trim()
        $valor = $limpia.Substring($indice + 1).Trim()
        $valores[$clave] = $valor
    }
}

$faltantes = $variablesRequeridas | Where-Object { -not $valores.ContainsKey($_) -or [string]::IsNullOrWhiteSpace($valores[$_]) }
if ($faltantes.Count -gt 0) {
    Write-Error ("Faltan valores en infra/.env.app.demo para: " + ($faltantes -join ', '))
    exit 1
}

Push-Location $raiz
try {
    $argsUp = @('compose', '--env-file', $envFile, '-f', $composeFile, 'up', '-d', '--wait')
    if (-not $SinBuild) {
        $argsUp += '--build'
    }

    Write-Host 'Iniciando servicios de ANATOMIX Demo en Docker Compose...'
    $ErrorActionPreference = 'Continue'
    & docker @argsUp
    $exitUp = $LASTEXITCODE
    $ErrorActionPreference = 'Stop'
    if ($exitUp -ne 0) {
        exit $exitUp
    }

    if ($InicializarDemo) {
        Write-Host 'Ejecutando inicializacion explicita de datos de demostracion (inicializar-demo)...'
        $argsInit = @(
            'compose', '--env-file', $envFile, '-f', $composeFile,
            '--profile', 'init', 'run', '--rm',
            '-e', 'ANATOMIX_DEMO_SEED_HABILITADA=SI'
        )
        foreach ($varClave in @(
            'ANATOMIX_DEMO_PASSWORD_COMUN',
            'ANATOMIX_DEMO_ADMIN_PASSWORD',
            'ANATOMIX_DEMO_DOCENTE_PASSWORD',
            'ANATOMIX_DEMO_ESTUDIANTE_1_PASSWORD',
            'ANATOMIX_DEMO_ESTUDIANTE_2_PASSWORD',
            'ANATOMIX_DEMO_SOLICITANTE_PASSWORD'
        )) {
            $val = [Environment]::GetEnvironmentVariable($varClave)
            if (-not [string]::IsNullOrWhiteSpace($val)) {
                $argsInit += @('-e', $varClave)
            }
        }
        $argsInit += 'demo-init'

        $ErrorActionPreference = 'Continue'
        & docker @argsInit
        $exitInit = $LASTEXITCODE
        $ErrorActionPreference = 'Stop'
        if ($exitInit -ne 0) {
            exit $exitInit
        }
    }

    $puerto = if ($valores.ContainsKey('ANATOMIX_DEMO_WEB_PORT') -and $valores['ANATOMIX_DEMO_WEB_PORT']) {
        $valores['ANATOMIX_DEMO_WEB_PORT']
    } else {
        '8090'
    }
    Write-Host "ANATOMIX Demo disponible en http://localhost:$puerto"
    if (-not $InicializarDemo) {
        Write-Host 'Nota: los datos ficticios no se cargan automaticamente. Usa -InicializarDemo cuando desees ejecutar inicializar-demo.'
    }
} finally {
    Pop-Location
}
