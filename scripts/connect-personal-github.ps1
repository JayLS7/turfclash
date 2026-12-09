param(
  [Parameter(Mandatory = $false)]
  [string]$GitHubUser = "",

  [Parameter(Mandatory = $false)]
  [string]$RepoName = "turfclash",

  [Parameter(Mandatory = $false)]
  [string]$PersonalEmail = "jayden.personal@users.noreply.github.com",

  [Parameter(Mandatory = $false)]
  [string]$PersonalName = "Jayden"
)

$ErrorActionPreference = "Stop"
$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

$KeyPath = "$HOME\.ssh\id_ed25519_personal_github"
$PubKeyPath = "$KeyPath.pub"

Write-Host "=== TurfClash: Isoliertes Privates GitHub-Setup ===" -ForegroundColor Cyan
Write-Host "(Dein globales Uni-Stuttgart-Git bleibt zu 100% unveraendert!)" -ForegroundColor Green

if (-not (Test-Path $PubKeyPath)) {
  Write-Host "Erstelle eigenen SSH-Key nur fuer deinen privaten GitHub-Account..." -ForegroundColor Yellow
  ssh-keygen -t ed25519 -C $PersonalEmail -f $KeyPath -N '""' | Out-Null
}

# Setze lokale Repo-Identitaet (NUR in diesem Ordner, niemals --global!)
git config --local user.name $PersonalName
git config --local user.email $PersonalEmail

$PubKey = (Get-Content $PubKeyPath -Raw).Trim()
try {
  Set-Clipboard -Value $PubKey
  Write-Host "`n[OK] Dein privater SSH-Public-Key wurde direkt in deine Zwischenablage kopiert!" -ForegroundColor Green
} catch {}

Write-Host "`nDein privater SSH-Public-Key (fuer GitHub -> Settings -> SSH and GPG keys -> New SSH key):" -ForegroundColor Cyan
Write-Host $PubKey -ForegroundColor White

if ([string]::IsNullOrWhiteSpace($GitHubUser)) {
  Write-Host "`nNaechster Schritt (einmalig):" -ForegroundColor Yellow
  Write-Host "1. Logge dich im Browser in deinen PRIVATEN GitHub-Account ein."
  Write-Host "2. Fuege den obigen Key unter https://github.com/settings/ssh/new ein."
  Write-Host "3. Erstelle ein neues (privates) Repo namens '$RepoName' unter https://github.com/new (ohne README)."
  Write-Host "4. Fuehre danach diesen Befehl aus:"
  Write-Host "   .\scripts\connect-personal-github.ps1 -GitHubUser DEIN_PRIVATER_GITHUB_NAME" -ForegroundColor Cyan
  exit 0
}

$RemoteUrl = "git@github-personal:$GitHubUser/$RepoName.git"
$ExistingRemote = git remote
if ($ExistingRemote -contains "origin") {
  git remote set-url origin $RemoteUrl
} else {
  git remote add origin $RemoteUrl
}

Write-Host "`nRemote 'origin' gesetzt auf: $RemoteUrl" -ForegroundColor Cyan
Write-Host "Pushe 'main' auf deinen privaten GitHub-Account..." -ForegroundColor Yellow
git push -u origin main
Write-Host "`n[FERTIG] TurfClash ist jetzt live auf deinem privaten GitHub! Dein Uni-Git wurde nicht angeruehrt." -ForegroundColor Green
