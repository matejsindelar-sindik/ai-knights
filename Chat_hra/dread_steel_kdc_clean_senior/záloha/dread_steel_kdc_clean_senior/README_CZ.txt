DREAD & STEEL – CLEAN FIRST-PERSON DUEL
=======================================

Tato verze je přepracovaný first-person prototyp souboje inspirovaný čitelnějším KCD-like systémem.
Cílem není chaotická fyzika, ale metodický rytmus: nápřah → švih → návrat.

Spuštění:
- Otevři index.html v prohlížeči.
- Klikni na „Vstoupit do arény“.
- Kliknutím do hry se uzamkne myš.

Ovládání:
- WASD: pohyb
- Shift: pomalejší opatrný krok
- Myš: rozhlížení + volba směru gardu
- LMB: útok z aktuálního směru
- RMB: blok / krátké parry okno
- E: bodnutí
- F: klinč z bezprostřední blízkosti
- Q: jednorázový výstřel z kuše s přebitím
- R: restart kola

Hlavní změny proti chaotičtější verzi:
1. Pevný stavový automat útoku:
   - windup: čitelný nápřah,
   - swing: krátké okno zásahu,
   - recovery: návrat zbraně a pauza před dalším útokem.

2. Žádný spam:
   - každý útok stojí staminu,
   - zásah může nastat pouze jednou v přesně daném okně,
   - po zásahu nebo minutí následuje recovery.

3. Čitelná AI:
   - soupeř chodí pomaleji,
   - útok předem telegrafuje,
   - blokuje pouze v určitých reakcích, ne náhodně každým framem.

4. Směrový blok a parry:
   - drž RMB pro blok ve zvoleném směru,
   - krátce po stisku RMB je aktivní parry okno,
   - správné parry otevře ripostu.

5. Stabilnější pohyb:
   - hráč je čistě first-person kamera,
   - soupeř je samostatná postava s omezenou rychlostí,
   - žádná ragdoll fyzika, která by rozbíjela čitelnost souboje.
