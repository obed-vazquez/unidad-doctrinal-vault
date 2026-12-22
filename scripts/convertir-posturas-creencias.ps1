<#
.SYNOPSIS
    Ejecuta el conversor de posturas doctrinales.

.EXAMPLE
    .\scripts\convertir-posturas-creencias.ps1

    Regenera solo los datos del visor web
    (recursos\diagramas\arbol-web\datos\posturas-creencias.json).
    No escribe Mermaid, DrawDecisionTree, Graphviz ni imagen.

.EXAMPLE
    .\scripts\convertir-posturas-creencias.ps1 -Diagramas

    Además genera recursos\diagramas\posturas-creencias.mmd,
    recursos\diagramas\posturas-creencias.dag,
    recursos\diagramas\posturas-creencias.gv y
    recursos\diagramas\posturas-creencias.svg.

.EXAMPLE
    .\scripts\convertir-posturas-creencias.ps1 -Imagen -Format png -Dpi 300

    Renderiza un PNG de 300 ppp. El resto de diagramas estáticos sigue omitido.

.EXAMPLE
    .\scripts\convertir-posturas-creencias.ps1 `
        -MermaidPath .\salidas\posturas.mmd `
        -DagPath .\salidas\posturas.dag

.EXAMPLE
    .\scripts\convertir-posturas-creencias.ps1 -SinAnalisis

    Regenera el árbol sin el análisis profundo (Argdown de los documentos de
    análisis y su versión en inglés), que por omisión corre después.

.NOTES
    El análisis profundo necesita Node para validar y dibujar los mapas. Si
    @argdown falta en node_modules\ o cambiaron sus versiones, lo instala con
    «npm ci». Si no puede, o si un documento detectado se queda sin mapa,
    termina con código de error.

    Si falta Graphviz (el programa `dot`) y se pide una imagen, este script
    intenta instalarlo solo con winget. Puede aparecer un aviso de Windows
    pidiendo permiso de administrador; es normal, acéptalo para continuar.
    Usa -NoAutoInstallGraphviz para desactivar ese intento.
#>
[CmdletBinding()]
param(
    [string]$InputPath,

    [switch]$Diagramas,

    [switch]$Mermaid,

    [string]$MermaidPath,

    [switch]$Dag,

    [string]$DagPath,

    [switch]$Graphviz,

    [string]$GraphvizPath,

    [switch]$Imagen,

    [string]$ImagePath,

    [string]$JsonPath,

    [ValidateSet('svg', 'png', 'pdf')]
    [string]$Format,

    [int]$Dpi,

    [switch]$NoJson,

    [switch]$NoAutoInstallGraphviz,

    [switch]$Strict,

    [switch]$SinAnalisis,

    [switch]$Interactive
)

function Find-Dot {
    $existing = Get-Command dot -ErrorAction SilentlyContinue
    if ($existing) {
        return $existing.Source
    }
    $candidates = @(
        "$env:ProgramFiles\Graphviz\bin\dot.exe",
        "${env:ProgramFiles(x86)}\Graphviz\bin\dot.exe",
        "$env:LOCALAPPDATA\Programs\Graphviz\bin\dot.exe"
    )
    foreach ($candidate in $candidates) {
        if (Test-Path -LiteralPath $candidate) {
            return $candidate
        }
    }
    return $null
}

function Update-SessionPathFromRegistry {
    # winget actualiza el PATH del sistema, pero este proceso ya arrancó con
    # el PATH anterior. Lo recargamos para no pedirle al usuario que reabra
    # la terminal.
    $machinePath = [System.Environment]::GetEnvironmentVariable('Path', 'Machine')
    $userPath = [System.Environment]::GetEnvironmentVariable('Path', 'User')
    $env:Path = ($machinePath, $userPath, $env:Path) -join ';'
}

function Install-GraphvizSilently {
    $winget = Get-Command winget -ErrorAction SilentlyContinue
    if (-not $winget) {
        Write-Warning 'No se encontró winget; no se puede instalar Graphviz automáticamente.'
        return $false
    }
    Write-Host 'Graphviz no está instalado. Instalándolo automáticamente (puede pedir permiso de administrador; acepta el aviso de Windows para continuar)...'
    & $winget.Source install --id Graphviz.Graphviz --exact --silent `
        --accept-source-agreements --accept-package-agreements
    $installExitCode = $LASTEXITCODE
    Update-SessionPathFromRegistry

    # El instalador de Graphviz sigue escribiendo archivos un momento después
    # de que winget devuelve el control (especialmente si hubo que esperar al
    # aviso de administrador), así que no basta con revisar una sola vez.
    Write-Host 'Esperando a que la instalación de Graphviz termine...'
    for ($attempt = 1; $attempt -le 15; $attempt++) {
        if (Find-Dot) {
            return $true
        }
        Start-Sleep -Seconds 2
    }

    if ($installExitCode -ne 0) {
        Write-Warning "winget devolvió un error (código $installExitCode). Es posible que se haya cancelado el aviso de permisos de administrador."
    }
    return $false
}

function Find-DotAndTrustPath {
    $dot = Find-Dot
    if ($dot) {
        $dotDirectory = Split-Path -Parent $dot
        if ($env:Path -notlike "*$dotDirectory*") {
            $env:Path = "$dotDirectory;$env:Path"
        }
    }
    return $dot
}

function Ensure-Dot {
    param([switch]$AllowInstall)

    $dot = Find-DotAndTrustPath
    if ($dot -or -not $AllowInstall) {
        return $dot
    }
    Install-GraphvizSilently | Out-Null
    return Find-DotAndTrustPath
}

$repositoryRoot = Split-Path -Parent $PSScriptRoot
$converter = Join-Path $PSScriptRoot 'convertir_posturas_creencias.py'

if (-not $InputPath) {
    $InputPath = Join-Path $repositoryRoot 'recursos\posturas-creencias.md'
}

if (-not (Test-Path -LiteralPath $converter -PathType Leaf)) {
    Write-Error "No se encontró el conversor de Python: $converter"
    exit 1
}

if (-not (Test-Path -LiteralPath $InputPath -PathType Leaf)) {
    Write-Error "No se encontró el documento fuente: $InputPath"
    exit 1
}

$python = Get-Command python -ErrorAction SilentlyContinue
if (-not $python) {
    Write-Error 'No se encontró Python en PATH. Instala Python 3 o agrégalo a PATH.'
    exit 1
}

$wantImage = $Diagramas -or $Imagen -or $ImagePath -or $Format
if ($wantImage) {
    Ensure-Dot -AllowInstall:(-not $NoAutoInstallGraphviz) | Out-Null
}

$arguments = @($converter, $InputPath)
if ($Diagramas) {
    $arguments += '--diagramas'
}
if ($MermaidPath) {
    $arguments += @('--mermaid', $MermaidPath)
} elseif ($Mermaid) {
    $arguments += '--mermaid'
}
if ($DagPath) {
    $arguments += @('--dag', $DagPath)
} elseif ($Dag) {
    $arguments += '--dag'
}
if ($GraphvizPath) {
    $arguments += @('--graphviz', $GraphvizPath)
} elseif ($Graphviz) {
    $arguments += '--graphviz'
}
if ($ImagePath) {
    $arguments += @('--imagen', $ImagePath)
} elseif ($Imagen) {
    $arguments += '--imagen'
}
if ($JsonPath) {
    $arguments += @('--json', $JsonPath)
}
if ($NoJson) {
    $arguments += '--sin-json'
}
if ($Format) {
    $arguments += @('--formato', $Format)
}
if ($Dpi) {
    $arguments += @('--dpi', $Dpi)
}
if ($Strict) {
    $arguments += '--strict'
}

& $python.Source @arguments
$exitCode = $LASTEXITCODE

# Análisis profundo: Argdown de los documentos de análisis vinculados desde el
# árbol y su versión en inglés (caché de traducciones; MyMemory solo para lo
# nuevo). Lee los vínculos de posturas-creencias.json, así que va después. Si
# falla, lo demás se termina de generar, pero el script sale con error.
$analisisExitCode = 0
if ($exitCode -eq 0 -and -not $NoJson -and -not $SinAnalisis) {
    $analisis = Join-Path $PSScriptRoot 'argdown_analisis.py'
    Write-Host ''
    Write-Host '== Análisis profundo: Argdown y versión en inglés ==' -ForegroundColor Cyan
    & $python.Source $analisis
    $analisisExitCode = $LASTEXITCODE
}

# Eventos de la línea del tiempo ligados desde el árbol ({ [[evento:<id>]] }):
# año, título y descripción corta, leídos de scripture-timeline.
if ($exitCode -eq 0 -and -not $NoJson) {
    $eventos = Join-Path $PSScriptRoot 'eventos_timeline.py'
    Write-Host ''
    Write-Host '== Línea del tiempo: eventos ligados ==' -ForegroundColor Cyan
    & $python.Source $eventos
    if ($LASTEXITCODE -ne 0) {
        Write-Warning "Los eventos de la línea del tiempo terminaron con código $LASTEXITCODE; el árbol sí se regeneró."
    }
}

if ($analisisExitCode -ne 0) {
    Write-Host ''
    Write-Host "El análisis profundo falló (código $analisisExitCode): revisa las líneas «ERROR» de arriba. El árbol sí se regeneró, pero faltan diagramas." -ForegroundColor Red
}

if ($Interactive) {
    if ($exitCode -eq 0 -and $wantImage) {
        $imageFormat = if ($Format) { $Format } elseif ($ImagePath) { [IO.Path]::GetExtension($ImagePath).TrimStart('.') } else { 'svg' }
        $resolvedImagePath = if ($ImagePath) {
            $ImagePath
        } else {
            Join-Path (Join-Path (Split-Path -Parent $InputPath) 'diagramas') "$([IO.Path]::GetFileNameWithoutExtension($InputPath)).$imageFormat"
        }
        if (Test-Path -LiteralPath $resolvedImagePath) {
            Write-Host "Abriendo $resolvedImagePath ..."
            Invoke-Item -LiteralPath $resolvedImagePath
        }
    }
    Write-Host ''
    Read-Host 'Presiona Enter para cerrar esta ventana' | Out-Null
}

if ($exitCode -eq 0) {
    exit $analisisExitCode
}
exit $exitCode
