# Sleigh Dash

Et lite pikselspill i nettleseren: fly sleden over natthimmelen og slipp gaver ned i skorsteinene.

## Spille

Åpne `index.html` i en nettleser. Ingen installasjon eller server trengs.

| Tast | Handling |
| --- | --- |
| Space / Enter / klikk / trykk | Slipp en gave (og start i menyen) |
| ↑ / ↓ | Velg i menyen |
| M | Lyd av/på |
| Esc | Tilbake til menyen |

Mål: lever 24 gaver, men du har **maks 28 gaver totalt** – du kan altså bomme på 4. Går du tom før alle husene er levert, er runden over. Husene har ulik høyde og skorsteinen står på ulik side av taket, så timingen må tilpasses hvert hus.

## Filer

- `src/index.html` – siden (HTML + CSS)
- `src/game.js` – hele spillet (lesbar kildekode, canvas/lyd/grafikk)
- `src/fonts/` – pikselfonten Silkscreen (SIL Open Font License), hostet lokalt
- `build.mjs` – bygger den publiserte versjonen til `public/`
- `vercel.json` – Vercel kjører `npm run build` og publiserer `public/`

## Utvikle og bygge

Under utvikling: åpne `src/index.html` direkte i nettleseren (skriptet er en vanlig ekstern fil).

```
npm install
npm run build   # lager public/ med obfuskert, hashet script
```

I `public/` ligger **ingen inline-kode**: `game.js` er flyttet ut i `g-<hash>.js`, obfuskert (strenger RC4-kodet, identifikatorer forkortet). Kilden i `src/` publiseres ikke.

Den bygde siden er også låst mot endring: `<script>` og CSS har **SRI-hasher** (`integrity="sha384-…"`), så nettleseren nekter å bruke filene hvis innholdet er endret, og obfuskeringen har **selvforsvar** slik at formatert eller redigert kode slutter å virke. I tillegg forbyr CSP all inline-kode.

> Obfuskering er ikke kryptering: nettleseren må kunne kjøre koden, så den kan alltid leses med nok innsats. Den gjør bare kopiering og tukling mye vanskeligere. Spillet har ingen hemmeligheter i koden.

## Teknisk

- Verdenen tegnes i lav oppløsning (480×252), snappes til en fast fargepalett og skaleres opp uten utjevning.
- Musikken og lydeffektene lages med Web Audio, uten lydfiler.
