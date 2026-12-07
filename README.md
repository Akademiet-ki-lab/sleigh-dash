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

- `index.html` – hele spillet (canvas, lyd og grafikk i én fil)
- `fonts/` – pikselfonten Silkscreen (SIL Open Font License), hostet lokalt

## Teknisk

- Verdenen tegnes i lav oppløsning (480×252), snappes til en fast fargepalett og skaleres opp uten utjevning.
- Musikken og lydeffektene lages med Web Audio, uten lydfiler.
