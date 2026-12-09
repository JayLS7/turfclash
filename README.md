# 🏴 TurfClash

**Real-World Tactical Strategy, Territory Loops (*Paper.io*), 2.5D Map-Native Base Building, Co-op World Bosses, 30m Geo-Capsules & "Fitna" Social Sabotage** — angetrieben durch echte Bewegungs- und Health-Telemetrie.

---

## 🚀 Sofort starten & testen

Im Projektordner (`C:\Users\jayde\.gemini\antigravity\scratch\turfclash`):

```powershell
# Im Browser (sofortiger Desktop-Test inkl. Telemetry Simulator)
npx.cmd expo start --web

# Oder für dein Handy (QR-Code mit Expo Go scannen)
npx.cmd expo start
```

> **Tipp für Antigravity:** Öffne den Ordner `C:\Users\jayde\.gemini\antigravity\scratch\turfclash` links unter **Projects** als **aktiven Workspace**! Dadurch lädt Antigravity automatisch die `AGENTS.md` und den Custom Skill `.agents/skills/turfclash-dev/SKILL.md`.

---

## 🔒 Mit deinem PRIVATEN GitHub verbinden (100 % getrennt vom Uni-Git!)

Dein globales Git (`st204393@stud.uni-stuttgart.com` + Standard-SSH-Key `id_ed25519`) bleibt **komplett unberührt**, damit du jederzeit Uni-Abgaben pushen kannst, ohne dass sich irgendetwas verstellt.

Für **TurfClash** wurde ein **eigener SSH-Key (`id_ed25519_personal_github`)** und der SSH-Alias **`github-personal`** eingerichtet, sowie eine rein **lokale** Git-Konfiguration (`git config --local`) nur in diesem Ordner:

1. **Public Key anzeigen & kopieren:**
   ```powershell
   .\scripts\connect-personal-github.ps1
   ```
   *(Kopiert deinen privaten SSH-Key direkt in die Zwischenablage.)*
2. Im Browser mit deinem **privaten GitHub-Account** einloggen:
   - Key einfügen unter: `https://github.com/settings/ssh/new`
   - Neues privates, leeres Repo **`turfclash`** erstellen unter: `https://github.com/new`
3. **Einmal verbinden & pushen:**
   ```powershell
   .\scripts\connect-personal-github.ps1 -GitHubUser DEIN_PRIVATER_GITHUB_USERNAME
   ```

---

## 💻 Auf deinem zweiten Laptop weitermachen

Auf Laptop 2 richtest du einmalig ebenfalls einen SSH-Key für deinen privaten GitHub-Account ein (oder nutzt `github-personal` in `~/.ssh/config`) und klonst das Projekt:

```powershell
git clone git@github-personal:DEIN_PRIVATER_GITHUB_USERNAME/turfclash.git
cd turfclash
git config --local user.name "Jayden"
git config --local user.email "jayden.personal@users.noreply.github.com"
npm.cmd install
npx.cmd expo start --web
```

Öffne den geklonten Ordner auf Laptop 2 in **Antigravity → Projects** — dank `AGENTS.md` und `.agents/skills/` hat der Agent dort sofort denselben Projekt-Kontext!

**Alltags-Workflow zwischen beiden Laptops:**
- Vor dem Wechsel: `git add -A; git commit -m "Update"; git push`
- Nach dem Wechsel: `git pull`
