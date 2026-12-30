# CarrotClientLauncher

Ein eigenständiger Minecraft-Java-Launcher für Windows 10/11 (64 Bit), mit deutscher und englischer Oberfläche, eigener Instanzbibliothek, Modrinth-Installation und Profilimport. Aktuelle Version: **0.1.3**.

## Öffnen

**[Windows-Installer herunterladen](https://github.com/juli22292/carrotclientlauncher/releases/latest/download/CarrotClientLauncher-Setup-x64.exe)** und `CarrotClientLauncher-Setup-x64.exe` öffnen. Diese Datei lädt beim Ausführen die aktuelle stabile Version und öffnet den Installationsassistenten. Der Standardordner heißt `%LOCALAPPDATA%\Programs\CarrotClientLauncherApp`.

Die portable EXE bleibt verfügbar. Automatische Installation von Updates ist für die installierte Ausgabe vorgesehen. Instanzen und Profile bleiben beim Wechsel zur installierten Ausgabe im bisherigen Datenordner.

Auf der Startseite **Profil wählen** öffnen. Unter **Microsoft** die Anmeldung auf Microsofts Webseite abschließen oder unter **Cracked / Offline** einen Spielernamen wählen und **Offline-Profil verwenden** drücken. Anschließend **Neue Instanz** wählen, einen Namen, eine Minecraft-Version und Vanilla, Fabric, Forge, NeoForge oder Quilt auswählen. Mit dem Play-Button werden Minecraft und bei Bedarf die passende Java-Laufzeit geladen. Eine Internetverbindung ist dafür nötig. Heruntergeladene Spieldateien und Java werden zwischen Instanzen wiederverwendet.

## CarrotClient-Mods

Der Launcher bringt eigene Client-Mods für **Fabric mit jeder Minecraft-Version von 1.16 bis 26.4.1** mit (Quellcode in `client-mod/`). Auf der Seite **Client-Mods** wählst du eine passende Instanz oder erstellst mit **Neue CarrotClient-Instanz** eine neue, schaltest Funktionen an oder aus und drückst **Installieren**. Fabric API wird automatisch über Modrinth ergänzt. Im Spiel öffnet **Rechtsshift** das Menü, **C** zoomt.

Enthalten sind Fullbright, Zoom, FPS-Anzeige, Koordinaten mit Biom, Rüstungsanzeige, Tastenanzeige und Dauer-Sprinten. Für Hunger und Sättigung installiert der Launcher auf Wunsch die originale [AppleSkin](https://modrinth.com/mod/appleskin)-Mod (gemeinfrei) gleich mit; für 1.16 bis 1.16.3 und 1.17 wurde AppleSkin nie veröffentlicht, dort fehlt nur diese Mod. Die Einstellungen liegen in `config/carrotclient.json` der Instanz. Bei jedem Start einer Instanz ersetzt der Launcher eine ältere CarrotClient-Mod durch die mitgelieferte Version und ergänzt fehlende Abhängigkeiten.

Die Mod wird mit Java 25 und Gradle gebaut. `cd client-mod && ./gradlew launcherBundle` baut alle Dateien (Gradle selbst darf dabei mit Java 17 oder 21 laufen, wenn `JAVA_HOME_25_X64` auf ein JDK 25 zeigt), `./gradlew -Pmc=1.21.2 singleBundle` nur eine. Benachbarte Minecraft-Versionen teilen sich eine Datei: `client-mod/versions/<erste Version>.properties` nennt alle Versionen, für die sie gilt. Der gemeinsame Code liegt in `client-mod/src/main/`. Was sich zwischen Versionen unterscheidet, liegt in `client-mod/src/compat/<Baustein>/<ab Version>/`; beim Bauen wird aus jedem Baustein der neueste passende Ordner genommen.

**Neue Minecraft-Version:** Zuerst die Version in `minecraft_versions` der neuesten `.properties`-Datei ergänzen und im Spiel testen. Startet das Spiel damit nicht, eine eigene `.properties`-Datei anlegen, sie in `gradle.properties` unter `builds` eintragen und nur die geänderten Bausteine als neuen Ordner hinzufügen.

Der Release-Workflow baut sie automatisch und legt sie dem Installer bei; Pull Requests und Pushes auf andere Branches als `main` prüfen den Mod-Build zusätzlich im Workflow „CarrotClient mod“ (temporäre Upload-Branches enthalten nur das Archiv und lösen ihn nicht aus).

## Handy-Version (Android)

Im Ordner `android/` liegt die Version für Android-Handys. Die APK steht bei den [Releases](https://github.com/juli22292/carrotclientlauncher/releases). Sie startet Minecraft: Java Edition direkt auf dem Handy, im Stil dieses Launchers und mit den CarrotClient-Mods. Unterbau ist das Open-Source-Projekt [Amethyst](https://github.com/AngelAuraMC/Amethyst-Android) (LGPL v3). Funktionen, Lizenz und Bauanleitung stehen in [android/README.md](android/README.md).

## Sprache und Darstellung

Oben rechts lässt sich zwischen **Deutsch** und **English** wechseln. Die Änderung gilt sofort für Navigation, Dialoge, Hinweise, Update-Anzeigen und Discord-Aktivität und wird für den nächsten Start gespeichert. Dieselbe Auswahl steht unter **Einstellungen → Sprache & Oberfläche**. Instanznamen, Dateinamen und Inhalte von Modrinth-Autoren bleiben erhalten. Zahlen und Zeitangaben folgen der ausgewählten Sprache.

Das Fenster passt beim Öffnen in den verfügbaren Bildschirmbereich. In kleineren Fenstern wird die Seitenleiste schmaler; die Navigation bleibt über Symbole mit Beschriftung beim Darüberfahren erreichbar. Dialoge besitzen einen eigenen scrollbaren Inhalt sowie feste Titel und Aktionsknöpfe.

## Enthalten

- Eigene Instanzen mit Namen, vier Farben, Vanilla, Fabric, Forge, NeoForge oder Quilt; Versionen ab Minecraft 1.16, mit Vanilla auch ältere Versionen ab 1.8.
- Installation aus den offiziellen Minecraft- und Loader-Metadaten, parallele Downloads, Prüfsummen, Wiederverwendung bereits geprüfter Dateien, eine Warteschlange für mehrere Downloads und Abbrechen einzelner Downloads.
- Automatische, versionsgerechte Java-Laufzeit über Eclipse Temurin oder manuelle Auswahl von `java.exe`.
- Microsoft-Anmeldung mit Lizenz- und Profilprüfung, automatisch erneuerter Sitzung, mehreren gespeicherten Konten mit schnellem Wechsel und Abmeldung; alternativ ein ausdrücklich gewähltes Offline-Profil mit Spielernamen und passender Offline-UUID.
- Das bereitgestellte Flussbild als Standardbild für Instanzen, Seitenleiste und Instanzdialoge.
- Arbeitsspeicher, Java, Startauflösung und zusätzliche JVM-Argumente für alle Instanzen oder einzeln pro Instanz, Snapshot-Auswahl und Minimierung beim Spielen. Nach dem Spielen kommt der Launcher wieder nach vorn.
- Discord Rich Presence: Hauptmenü im Launcher, Modloader und Minecraft-Version beim Spielen und ein Schalter zum Abschalten.
- Der installierte Launcher prüft beim Start und jede Minute auf Updates, lädt sie im Hintergrund und installiert sie mit einem Neustart, sobald das Spiel und laufende Vorgänge beendet sind.
- Live-Suche und direkte Installation von Modrinth-Mods, Shadern und Ressourcenpaketen mit Versionsprüfung und erforderlichen Abhängigkeiten; Mod-Updates und Aktivieren/Deaktivieren.
- `.mrpack`-Modpackimport über Dateiauswahl, Drag-and-drop oder die Modrinth-Suche, einschließlich passender Loader-Version und Client-Overrides.
- Profilimport für Modrinth, Laby, Lunar, NoRisk und Badlion über erkannte Formate bzw. Spielordner/Standardexporte. Formatgrenzen stehen in [IMPORT-FORMATS.md](IMPORT-FORMATS.md).
- Eigene Instanzbilder und Symbole, Beschreibungen, Favoriten und zuletzt gespielte Instanz.
- Automatische Backups vor Mod- und Versionsänderungen, manuelle Sicherungen und Wiederherstellung mit zusätzlichem Rettungsbackup.
- Verständliche Absturzhinweise und bereinigter Diagnoseexport ohne automatischen Upload.
- Eigene Spielordner, gespeicherte Spielzeit, Live-Spielkonsole mit Suche, die Protokolle der letzten zehn Starts und Archivieren von Instanzen mit Erhalt der Welten.

## Navigation und Startseite

Die Seitenleiste ist in drei Gruppen geteilt: **Spielen**, **Instanzen**, **Mods** und **Modpacks** oben, darunter **Aussehen** mit **Skins**, **Ressourcenpaketen** und **Shadern**, und unter **Mehr** die Seiten **Server**, **Screenshots**, **Downloads** und **Einstellungen**. Unten sitzt das Spielprofil mit dem Gesicht des aktuellen Skins.

**Spielen** ist die Startseite: links dein Spieler als drehbare 3D-Vorschau, rechts Spielzeit, Starts und Instanzen, die zuletzt gespielten Instanzen, **Schnell beitreten** für gespeicherte Server und Abkürzungen zum Entdecken. Unten liegt die Spielleiste mit Instanzauswahl, Fortschritt von Download und Start und dem großen **Spielen**-Knopf. Die gewählte Instanz bleibt für den nächsten Start gespeichert.

**Instanzen** ist die Bibliothek. Favoriten und Modpacks lassen sich mit einem Loaderfilter kombinieren. Die Suche findet Namen, Spielversionen und Loader. Ein Klick auf eine Instanz öffnet ihre Verwaltung. Archivieren steht dort unter **Einstellungen**.

## Server

Unter **Server** werden Serveradressen gespeichert (bis zu 50, mit Name und optionalem Port, SRV-Einträge werden aufgelöst). Der Launcher fragt jeden Server wie die Mehrspielerliste nach Status, Beschreibung, Spielerzahl, Version und Ping. **Beitreten** startet die gewählte Instanz und verbindet direkt: ab Minecraft 1.20 über Quick Play, bei älteren Versionen über `--server`/`--port`. Vor jedem Start werden gespeicherte Server, die einer Instanz noch fehlen, an ihre `servers.dat` angehängt; eigene Einträge im Spiel bleiben unverändert. Eine unlesbare `servers.dat` wird nicht angefasst.

## Skins

Die Seite **Skins** zeigt den aktiven Skin und das Cape des Microsoft-Kontos in 3D (Stehen, Gehen, Winken, Drehen). Eigene 64×64- oder 64×32-PNG-Dateien kommen in eine lokale Sammlung im Datenordner unter `skins`, mit klassischem oder schmalem Armmodell. **Anwenden** lädt einen Skin zum Minecraft-Konto hoch, **Zurücksetzen** entfernt ihn, und vorhandene Capes lassen sich auswählen oder ausblenden. Mit einem Offline-Profil funktionieren Sammlung und Vorschau, Änderungen am Konto nicht. Ohne eigenen Skin zeigt der Launcher seinen eigenen Standard-Skin.

## Screenshots

**Screenshots** sammelt die Bilder aus den `screenshots`-Ordnern aller Instanzen (die neuesten 300), mit Filter nach Instanz. Ein Klick öffnet die Großansicht mit Pfeiltasten-Navigation, Kopieren in die Zwischenablage, Öffnen, Anzeigen im Ordner und Löschen. Gelöschte Screenshots landen im Papierkorb.

## Profile, Mods und Sicherungen

**Profile importieren** öffnet die Auswahl der Quell-Launcher. Ein gefundenes Profil auswählen und vor dem Kopieren Version, Loader und Einschränkungen prüfen. Für verschobene Installationen **Ordner auswählen** nutzen. Alternativ eine `.mrpack` auswählen oder ins Fenster ziehen. Die Quelle bleibt erhalten. Kopiert werden unterstützte Spieldaten, keine fremden Anmeldesitzungen oder Java-Startbefehle. Client-eigene Oberflächen und Cosmetics werden nicht konvertiert. Vanilla, Fabric, Forge, NeoForge und Quilt werden ab Minecraft 1.16 gestartet, soweit der jeweilige Loader die gewählte Spielversion unterstützt. Ältere Spielversionen werden abgewiesen.

Ein Klick auf eine Instanz öffnet zuerst **Inhalte**. Dort stehen Mods, Ressourcenpakete und Shader in einer gemeinsamen Tabelle. Suche, Typ-/Statusfilter und Sortierung helfen bei größeren Sammlungen. **Dateien hinzufügen** übernimmt eigene JAR- oder ZIP-Dateien, ohne die Quelle oder vorhandene Dateien zu überschreiben. **Updates suchen** markiert kompatible Mod-Updates direkt an den Dateien. Entfernen fragt vorher nach; automatische Sicherungen richten sich nach der Einstellung im Launcher. Name, Bilder und Versions-/Loader-Wechsel stehen unter **Einstellungen**, Sicherungen unter **Sicherungen**.

**Inhalte entdecken** öffnet die Suche für genau diese Instanz. Minecraft-Version und Loader sowie die Zielinstanz sind festgelegt. Die kompatible Datei und erforderliche Abhängigkeiten werden beim Öffnen des Projekts automatisch geprüft. **Jetzt installieren** übernimmt sie direkt in dieses Profil. Ressourcenpakete und Shader können bei laufendem Minecraft hinzugefügt und anschließend im Spiel ausgewählt oder neu geladen werden. Sobald eine Installation Mods enthält, muss das Spiel dafür beendet werden. Automatische Inhaltsbackups sichern nur die betroffenen Inhaltsordner und ihre Projektzuordnungen.

Neue Modpacks werden unter **Entdecken → Modpacks** global gesucht. Ein einzelner Dialog enthält den Namen der neuen Instanz, Paketversion und optionale Client-Dateien. Ein Modpack erhält seinen eigenen Spielordner und wird nach der Installation direkt geöffnet. Es wird nicht innerhalb einer bestehenden Instanz installiert. Die Suche in einer bestehenden Instanz bietet deshalb nur Mods, Ressourcenpakete und Shader an.

**Einstellungen → Sicherungen → Automatische Backups** ist standardmäßig aktiv. Die letzten fünf automatischen Sicherungen werden behalten; manuelle Sicherungen werden nicht automatisch entfernt. Sicherungen liegen im Launcher-Datenordner unter `backups`. Ein Backup auf demselben Laufwerk ersetzt keine separate Sicherung gegen Laufwerksausfall. Diagnoseprotokolle vor dem Weitergeben trotz Filterung auf weitere private Inhalte prüfen.

## Launcher-Updates

Der universelle Installer und der installierte Launcher beziehen Dateien aus den [Releases dieses Repositorys](https://github.com/juli22292/carrotclientlauncher/releases). Die Website kann dauerhaft auf den Installer verlinken. Für den Download und die Updates ist kein GitHub-Konto erforderlich.

Der Launcher prüft beim Start und danach alle 60 Sekunden. Er lädt die neuere stabile Version automatisch herunter. Das Update wird nach einer kurzen Ruhezeit installiert und der Launcher neu gestartet. Solange Minecraft läuft, ein Dialog offen ist oder Änderungen gespeichert werden müssen, wartet der Launcher. Vor einem Update prüft er die Signatur der Versionsdatei sowie Größe und SHA-512 des vollständigen Installers.

Launcher bis einschließlich 0.1.3 suchen Updates noch im früheren Download-Repository, das es nicht mehr gibt. Wer eine dieser Versionen installiert hat, lädt den Installer einmal neu herunter; danach kommen alle Updates aus diesem Repository.

## Microsoft-Anmeldung

Im Microsoft-Modus wird ein Microsoft-Konto mit aktiver Berechtigung für Minecraft: Java Edition und einem eingerichteten Java-Profil benötigt. Ohne ein ausdrücklich gewähltes Microsoft- oder Offline-Profil wird kein Spiel gestartet.

Die öffentliche Anwendungs-ID deiner eigenen App-Registrierung ist fest in `electron/config.cjs` hinterlegt: `2d4bee70-d128-4d81-9f2a-693b76ee6aab`. Sie ist kein Client-Geheimnis; Nutzer müssen keine eigene ID eintragen. Die Registrierung unterstützt persönliche Microsoft-Konten. Unter **Authentifizierung → Erweiterte Einstellungen → Öffentliche Clientflows zulassen** muss der Device-Code-Flow erlaubt sein. Für diesen Ablauf werden kein Client-Geheimnis und keine Redirect-URI benötigt. Die Objekt- und Verzeichnis-ID der Registrierung dienen der Zuordnung im Portal; die Anmeldung verwendet weiterhin den für persönliche Konten vorgesehenen `consumers`-Endpunkt.

1. Auf **Mit Microsoft anmelden** klicken. Microsofts Anmeldeseite öffnet sich im Standardbrowser.
2. Den im Launcher angezeigten Code kopieren und auf Microsofts Webseite eingeben.
3. Mit dem Konto anmelden, dem Minecraft gehört, und die Anmeldung für CarrotClientLauncher bestätigen.
4. Der Launcher prüft über Xbox und Minecraft Services die Java-Lizenz und das Profil. Erst danach wird das Konto verbunden.

Refresh- und Zugriffstokens werden nur lokal mit Electron `safeStorage` über den Windows-Schlüsselspeicher verschlüsselt gespeichert und nicht an die Oberfläche gegeben. Beim Spielen wird eine ablaufende Sitzung erneuert und die Berechtigung erneut geprüft. Abmelden entfernt die gespeicherte Sitzung. Ältere lokale Profilnamen und konfigurierbare Anwendungs-IDs werden bei der Migration entfernt; Instanzen und Welten bleiben erhalten.

### Freigabe und Anmeldeprüfung

Die API-Freigabe der eigenen Anwendungs-ID liegt laut Projektbetreiber vor. Die Konfiguration und der Anmeldeablauf werden mit kontrollierten Testantworten geprüft. Für die neue eigene Client-ID wurde kein Live-Anmeldeversuch ausgeführt. Die vollständige Kontobestätigung und die nachfolgenden Xbox-/Minecraft-Schritte erfordern die interaktive Anmeldung des Kontoinhabers auf dem gewünschten PC und stehen noch aus.

Neue Launcher-IDs benötigen zusätzlich eine Freigabe für Minecraft Services. Falls nach der Browser-Anmeldung die Meldung **„Minecraft verweigert dieser Launcher-App den Zugriff … HTTP 403“** erscheint, prüfe den Antrag für genau diese Client-ID unter [Mojangs App-ID-Prüfung](https://aka.ms/mce-reviewappid). Ein Microsoft-Anmeldecode allein bestätigt diese Freigabe noch nicht. Die Genehmigung ist ein externer Schritt; der Launcher kann sie nicht selbst erteilen.

## Cracked / Offline

Im Profildialog den Tab **Cracked / Offline** öffnen, einen Spielernamen mit 3 bis 16 Buchstaben, Ziffern oder Unterstrichen eingeben und **Offline-Profil verwenden** wählen. Das Profil wird gespeichert und beim nächsten Öffnen wieder ausgewählt. Seine Offline-UUID lässt sich im Dialog kopieren. Sie wird nach Minecraft-Konvention als UUID Version 3 aus `OfflinePlayer:<Spielername>` berechnet. Name und Groß-/Kleinschreibung bestimmen die UUID; Änderungen führen zu einer anderen Spieleridentität.

Diese Profile verwenden keine Microsoft-Zugriffstokens und keine Online-UUID. Sie eignen sich für Einzelspieler und Server, die Offline-Profile akzeptieren. Server mit aktivierter Microsoft-Authentifizierung und Realms benötigen weiterhin eine gültige Microsoft-Sitzung. Der Offline-Modus wird ausdrücklich ausgewählt; bei einer fehlgeschlagenen Microsoft-Anmeldung erfolgt kein automatischer Wechsel. Über den Tab **Microsoft** lässt sich zurückwechseln. Ein bereits gespeichertes Microsoft-Konto bleibt beim Moduswechsel erhalten; **Abmelden** entfernt beide gespeicherten Profile.

Für den ersten Download von Minecraft und Java ist auch mit Offline-Profil eine Internetverbindung erforderlich. Die separate Mojang-Freigabe betrifft weiterhin die Anmeldung bei Minecraft Services mit der eigenen Client-ID.

## Discord-Aktivität

Die eigene Discord-Anwendung **CarrotClientLauncher** mit der öffentlichen Application ID `1565491737235947671` ist bereits hinterlegt. Der Launcher verbindet sich lokal mit der laufenden Discord-Desktop-App. Bot-Token, Client Secret oder eine zusätzliche Discord-Anmeldung im Launcher werden nicht benötigt.

- Launcher geöffnet, ohne laufendes Spiel: **Aktiv im Hauptmenü**.
- Minecraft-Prozess gestartet: **Spielt {Loader} {Version}**, beispielsweise **Spielt Vanilla 1.21.1** oder **Spielt Fabric 1.21.1**.
- Spiel beendet oder abgestürzt: zurück zum Hauptmenü. Bei mehreren laufenden Spielen wird die zuletzt gestartete, noch laufende Instanz angezeigt.
- Launcher geschlossen oder **Einstellungen → Spiel & Launcher → Discord-Aktivität anzeigen** ausgeschaltet: Die Launcher-Aktivität wird entfernt.

Downloads und das Öffnen eines Instanzdialogs gelten noch nicht als Spielstart. Die Anzeige enthält keine Spielernamen, Instanznamen, Serveradressen oder Anmeldedaten. Das bereits hinterlegte Discord-App-Icon wird als Bild verwendet. Die Verbindung wird nach einem Discord-Neustart oder beim späteren Öffnen von Discord automatisch wiederhergestellt. Ohne Discord funktioniert der Launcher weiter.

In Discord muss das Teilen der Aktivität erlaubt sein; die Sichtbarkeit richtet sich nach den dortigen Privatsphäre-Einstellungen. Änderungen können einige Sekunden benötigen. Referenzen: [Discord Rich Presence](https://github.com/discord/discord-api-docs/blob/main/developers/discord-social-sdk/development-guides/setting-rich-presence.mdx), [Aktivitätseinstellungen](https://support.discord.com/hc/en-us/articles/7931156448919-Activity-Sharing-on-Discord-FAQ).

## Speicherort

`%APPDATA%\CarrotClientLauncher`

Unter **Einstellungen → Deine Dateien → Ordner öffnen** erreichbar. Jede Instanz besitzt `saves`, `mods`, `resourcepacks`, `shaderpacks` und `launcher-game.log`. Fabric-Instanzen benötigen für viele Mods zusätzlich die zur Spielversion passende Fabric API. Mods lassen sich über die Inhaltssuche, den Dateiimport oder den Instanzordner hinzufügen. Welten archivierter Instanzen bleiben im Unterordner `archive` erhalten.

## Entwicklung

Node.js 22.12 oder neuer wird benötigt; getestet mit Node.js 24.

```powershell
npm install
npm run dev
```

Falls die lokale npm-Konfiguration den Electron-Installationsschritt blockiert:

```powershell
node node_modules/electron/install.js
```

```powershell
npm test                 # Anmeldung, Lizenzprüfung, Instanzen, Spielprozesse und Discord-IPC
node scripts/shell-smoke.cjs # Navigation, Startseite, Server mit lokalem Testserver, Skins und Screenshots
node scripts/smoke.cjs    # Native UI mit kontrollierten Anmeldeantworten, ohne echte Kontoanmeldung
node scripts/localization-smoke.cjs # Deutsch/Englisch, kleine Fenster, Dialoge und Sprachspeicherung
node scripts/portable-test.cjs # Die gebaute Windows-EXE prüfen
npm run dist             # Setup, portable EXE und Update-Metadaten bauen
node scripts/verify-release.cjs # Dateien und Prüfsummen des Releases prüfen
```

Die Tests verwenden getrennte temporäre Datenordner und verändern keine Benutzerinstanzen. Die Authentifizierungstests verwenden kontrollierte Antworten der Microsoft-, Xbox- und Minecraft-Dienste, um Erfolg, fehlende Berechtigung, Ablehnung, Ablauf, Abbruch und Token-Erneuerung zu prüfen. Auch der native UI-Test verwendet standardmäßig kontrollierte Microsoft-Antworten und öffnet keinen externen Browser. Mit `CARROT_LIVE_LOGIN_TEST=1` kann optional die echte Erstellung eines Microsoft-Anmeldecodes geprüft werden; auch dabei wird kein Konto angemeldet. Ein vollständiger Live-Test mit lizenziertem Konto und Spielstart steht bis zur interaktiven Anmeldung aus. Offline-Namensprüfung, UUID-Berechnung, Speichern und Wechsel der Profile sowie die tatsächlichen Startargumente werden mit kontrollierten Spielprozessen geprüft.

Die Discord-Tests verwenden einen eigenen lokalen IPC-Testserver und kontrollierte Spielprozesse. Sie prüfen Statuswechsel einschließlich Absturz und paralleler Instanzen, verspäteten Discord-Start, Wiederverbindung, fragmentierte Nachrichten, Fehler, Zeitüberschreitungen und das Entfernen der Aktivität. Die UI- und EXE-Tests deaktivieren Discord über `CARROT_DISABLE_DISCORD=1`, damit diese Tests keine Aktivität im echten Discord-Konto veröffentlichen.

Die Tests prüfen den Minutentakt, automatische Downloads, die Installation nach einer Ruhezeit, Fehler und Wiederholungen sowie die Sperre bei laufendem Spiel. Bootstrap-Tests prüfen Versionswechsel, Signatur, Dateigröße und Prüfsumme. UI- und EXE-Tests isolieren die Nutzerdaten.

## Neue Version veröffentlichen

Quellcode wird nicht direkt auf `main` gepusht. `node scripts/upload-source.cjs --message "<Nachricht>"` lädt ihn als Archiv auf einen temporären Branch `upload/…` hoch. Der Workflow „Unpack launcher source“ prüft und entpackt das Archiv, veröffentlicht es als Commit von `github-actions[bot]` auf `main` und löscht den temporären Branch wieder. Danach lokal `node scripts/upload-source.cjs --sync` ausführen.

Ist dabei die Versionsnummer in `package.json` gestiegen, startet der Workflow anschließend den Windows-Release. Er baut und testet die Version, erstellt mit dem eingebauten `GITHUB_TOKEN` einen Release-Entwurf in diesem Repository, lädt alle Dateien hoch und markiert den vollständigen Release als aktuell.

Jeder Release enthält `CarrotClientLauncher-Setup-x64.exe`, den vollständigen Installationsassistenten, die portable EXE, `latest.json`, `latest.json.sig`, die Update-Metadaten und die Prüfsummen.

Für das Veröffentlichen ist keine zusätzliche GitHub App nötig; der Workflow nutzt das automatisch bereitgestellte `GITHUB_TOKEN` mit `contents: write`.

Das Actions-Secret `UPDATE_SIGNING_KEY` enthält den privaten RSA-Schlüssel. Installer und Launcher enthalten den öffentlichen Schlüssel `installer/update-public.pem`. Das Signieren läuft in einem eigenen CI-Schritt nach dem Build. Der private Schlüssel braucht eine gesicherte Backup-Kopie. Eine Änderung des Vertrauensschlüssels erfordert eine geplante Migration.

Für Version 0.2.2 hat zusätzlich die installierte Discord-Desktop-App die Hauptmenü-Aktivität mit der eigenen Application ID und dem konfigurierten Bild bestätigt. Die Anzeige beim Spielen wurde mit kontrollierten Spielprozessen geprüft; ein echter Minecraft-Start benötigt weiterhin das lizenzierte Konto auf dem Ziel-PC.

## Gestaltung und Technik

Electron, React und Vite, mit isoliertem Renderer und schmaler IPC-Schnittstelle. Aufbau:

- `electron/main.cjs` startet Fenster und Dienste, `electron/preload.cjs` gibt eine feste Liste von Anfragen an die Oberfläche.
- `electron/core/` enthält die Dienste ohne Fensterbezug: Instanzen (`store`), Installation und Start (`engine`, `loaders`), Inhalte, Importe und Sicherungen, Anmeldung, Updates, Discord sowie `servers`, `serverping`, `nbt`, `skins` und `screenshots`.
- `electron/ipc/` verbindet diese Dienste nach Bereichen (Launcher, Konten, Instanzen, Inhalte, Server, Skins, Screenshots) über eine gemeinsame, geprüfte Brücke.
- `src/pages/` enthält die Seiten, `src/components/` Rahmen, Seitenleiste, Titelleiste, Dialog und 3D-Skinvorschau, `src/modals/` die Dialoge, `src/lib/` Übersetzung und Hilfsfunktionen und `src/styles/` die Stylesheets.

Die 3D-Vorschau nutzt die Bibliothek skinview3d (MIT). Das Startseitenbanner verwendet den bereitgestellten Minecraft-Screenshot (`public/home-landscape.webp`), der proportional auf die vorhandene Bannergröße zugeschnitten wird. Das neue Flussbild für Instanzen liegt unter `public/instance-landscape.webp`. Das Karottenlogo ist eine eigene SVG-Grafik. Inter und Space Grotesk liegen lokal bei; die Oberfläche benötigt keinen externen Font-Dienst. Logo und Icon lassen sich mit `node scripts/art.cjs` und `node scripts/icon.cjs` neu generieren. Das Icon-Skript benötigt `sharp` (in der Codex-Umgebung mitgeliefert).

Unabhängiges Community-Projekt. Nicht mit Mojang, Microsoft oder Modrinth verbunden. Minecraft wird nicht mitgeliefert.
