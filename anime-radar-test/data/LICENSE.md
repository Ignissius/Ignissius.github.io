# Lizenz der TVmaze-Katalogdaten

Die TVmaze-Metadaten in `tvmaze-sample.json`, `tvmaze-preview.json`,
`tvmaze-live-observation.json` und `tvmaze-live-catalog.json`
sind ausgewählte und ins interne Schema umgeformte Quellbestände.
Datenquelle: TVmaze, https://www.tvmaze.com/ (Erfassung: 23.–24.12.2026).
Die konkreten Titel-, Staffel- und Episodenquellen sind in den Zuordnungen
der Katalogdateien verlinkt.

Der abgeleitete Datenbestand steht unter Creative Commons
Attribution-ShareAlike 4.0 International (CC BY-SA 4.0):
https://creativecommons.org/licenses/by-sa/4.0/

TVmaze-Lizenzhinweise: https://www.tvmaze.com/api#licensing

Änderungen: Stichprobe aus zwei Serien, Normalisierung von Quellen-IDs,
Staffel- und Episodennummern, Datumsangaben und Titeln; eigene interne IDs
und geprüfte Aliaszuordnungen ergänzt. Keine Bilddateien, Inhaltsbeschreibungen,
Streamingangebote oder persönliche Nutzerdaten enthalten.

`tvmaze-covers.js` enthält manuell überprüfte Verweise auf drei TVmaze-CDN-Poster.
Die direkte Einbindung wird in https://www.tvmaze.com/api#images ausdrücklich gestattet.
Die Poster selbst bleiben Rechte Dritter; diese Lizenz erklärt keine Übertragung
der Bildrechte. Keine lokale Spiegelung. Die jeweilige TVmaze-Quellseite ist
in den Details verlinkt; bei entfernten Bildern bleibt ein neutraler Titelplatzhalter.
`provider-links.js` enthält nur manuell ausgewählte Links zu öffentlichen Serien-
und Meldungsseiten; keine kopierten Streamingdaten oder Bilder.

Diese Datenlizenz bezieht sich auf die TVmaze-Daten, nicht auf den übrigen
Anwendungscode oder das eigene Header-Artwork.

## Media Arts Database (MADB) — historischer TV-Archivbestand

Datenquelle: メディア芸術データベース (Media Arts Database), https://mediaarts-db.artmuseums.go.jp/ .
Offizielles Dataset-Release 1.2.23 (18.12.2026):
https://github.com/mediaarts-db/dataset/releases/tag/1.2.23 .
Nutzungsbedingungen: https://github.com/mediaarts-db/dataset#12-データセットの権利 .
Die Quellbedingungen erlauben die freie Weiterverwendung der Daten unter Beachtung
etwaiger Rechte Dritter; Quelle, vorgenommene Änderungen und freie Nachnutzbarkeit
kenntlich machen. Dieses Archiv wird separat von den CC-BY-SA-TVmaze-Daten geführt.
Die MADB-Rohdaten werden nicht gespiegelt; die Auswahl und Normalisierung in
`madb/` ist verändert und unter den genannten MADB-Bedingungen frei nachnutzbar.
Enthalten sind ausgewählte TV-Veröffentlichungen, Originaltitel, Lesungen bzw.
Aliasnamen, Quell-IDs, Episodennummern und historische Sendetermine.
Keine Bilder oder Beschreibungen, keine Streamingverfügbarkeiten und keine
personenbezogenen Nutzerdaten. Einzelne geprüfte Folgenzuordnungen korrigiert;
unvollständige bzw. widersprüchliche Einträge ausgeschlossen. Die Originaldaten,
Prüfsummen und Bearbeitung sind über Manifest und Generator nachvollziehbar.

## TVmaze-Refresh (ab v0.4.0)
Ein später erzeugter `tvmaze-live-catalog.json` enthält zusätzlich normalisierte
Metadaten aus der öffentlichen TVmaze-API; die Referenz auf die CC-BY-SA-Lizenz
bleibt unverändert. `tvmaze-refresh-report.json` dokumentiert den Abruf,
ausgewählte/geprüfte Quell-IDs und abgewiesene Konflikte. Neue Poster sind
ausschließlich geprüfte HTTPS-Links auf TVmazes Medium-Portrait-CDN, mit
Serien-/Staffelquelle, keine Bilddateien. Frühere Stichprobe als Regressionstest
unter `tests/fixtures/tvmaze-v021.json` steht unter denselben Datenbedingungen.

Die getrennte Datei `reviewed-season-facts.js` enthält ausschließlich
eigenständig formulierte Einzelfakten und Links auf offizielle Produktions-/
Senderquellen zu genau zugeordneten Staffeln. Sie enthält keine übernommenen
Artikeltexte, Bilder oder Streamingnachweise. Sie ist nicht als TVmaze-Rohdaten
ausgegeben.

## Historische TV-Archivcover (ab 0.5.5)

`madb-cover-links.js` enthält getrennte, geprüfte TVmaze-CDN-Verweise (CC BY-SA
4.0 für die Verweis-Metadaten, Bildrechte bleiben bei Dritten). Verweise sind an
MADB-ID, Originaltitel, Start-/Enddatum und Folgenzahl gebunden. Geprüfte
Serienmotive stammen von den jeweils verlinkten TVmaze-Serienseiten, nicht von
MADB; ein Serienmotiv ist kein Nachweis eines spezifischen Staffelcovers.
Direkte CDN-Einbindung: https://www.tvmaze.com/api#images . Kein Kopieren oder
Spiegeln der Bilddateien. Die visuellen Zuordnungen verändern weder die MADB-
Identität noch Folgen, Streamingangaben oder Nutzerdaten.
