# CarrotClientLauncher für Android

Die Handy-Version startet **Minecraft: Java Edition** direkt auf dem Handy. Sie ist eine erste Testversion (0.1.1)
und hat eine eigene Versionsnummer in `version.properties`. Der Windows-Launcher und seine Updates hängen nicht davon ab.

## Was sie kann

- Startseite, Farben, Schrift und Symbol wie im Windows-Launcher, auf Deutsch und Englisch
- Anmeldung mit Microsoft über einen Code im Browser, mit derselben App-ID wie der Windows-Launcher
- „CarrotClient einrichten“: installiert Fabric, Fabric API, die CarrotClient-Mod und auf Wunsch AppleSkin als eigenes Profil
- Touch-Knöpfe „Carrot“ (Mod-Menü, rechte Umschalttaste) und „Zoom“ (C) in der Standard-Steuerung
- Vom Unterbau: Vanilla, Fabric, Forge, NeoForge, Quilt, Modpacks, Gamepad und frei belegbare Touch-Steuerung

Java wird beim ersten Start passend zur Minecraft-Version heruntergeladen (Java 8, 17, 21 oder 25).

## Stand der Tests

Im Android-Emulator (Android 11) geprüft: Startseite hoch und quer, Anmeldeseite ohne Verbindung, Einstellungen, Touch-Editor
und „CarrotClient einrichten“ für 1.21.11 und 26.4.1 mit Fabric, Fabric API und Mod.
Noch nicht geprüft: Anmeldung mit einem echten Konto, AppleSkin-Download, Java-Download, Spielstart und die Leistung auf echten Handys.

## Unterbau und Lizenz

Die App ist eine veränderte Fassung von [Amethyst](https://github.com/AngelAuraMC/Amethyst-Android), dem Nachfolger von
[PojavLauncher](https://github.com/PojavLauncherTeam/PojavLauncher). Beide stehen unter der **GNU LGPL v3**, und
der Inhalt dieses Ordners ebenfalls (Text in `LICENSE`). Hier liegen nur die Änderungen:

| Pfad | Inhalt |
| --- | --- |
| `upstream.json` | fester Commit von Amethyst und Dateien, die wegfallen |
| `patches/` | Änderungen an vorhandenen Dateien |
| `overlay/` | neue und ersetzte Dateien, eigener Code in `de.carrotclient.mobile` |
| `prepare.cjs` | setzt daraus den vollständigen Quellcode in `android/work` zusammen |

Die Lizenzen der mitgelieferten Bestandteile (OpenJDK, LWJGL, GL4ES, MobileGlues, Mesa, OpenAL Soft und weitere) stehen in der
[README von Amethyst](https://github.com/AngelAuraMC/Amethyst-Android#credits--dependencies). Die Schriften Pixelify Sans
und Silkscreen stehen unter der SIL Open Font License 1.1.

Kein offizielles Minecraft-Produkt, keine Verbindung zu Mojang oder Microsoft.

## Bauen

Nötig sind Node.js, JDK 21, JDK 8, das Android SDK (`ANDROID_HOME`) und Git. Der Pfad darf keine Leerzeichen enthalten.

```bash
cd client-mod && ./gradlew launcherBundle && cd ..   # CarrotClient-Mod, einmal
node android/prepare.cjs
cd android/work
./gradlew :app_pojavlauncher:assembleDebug            # Handys (arm64-v8a)
./gradlew :app_pojavlauncher:assembleDebug -PcarrotAbi=x86_64   # Emulator
```

Die APK liegt danach in `android/work/app_pojavlauncher/build/outputs/apk/debug/`. Für eine signierte Ausgabe
`CARROT_KEYSTORE` und `CARROT_KEYSTORE_PASSWORD` setzen und `assembleRelease` verwenden. Der Schlüssel gehört nie ins Repository.

`android/work` wird bei jedem Lauf von `prepare.cjs` neu erzeugt. Änderungen gehören in `overlay/` oder `patches/`.
