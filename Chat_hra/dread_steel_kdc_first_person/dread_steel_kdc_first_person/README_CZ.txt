DREAD & STEEL: FIRST PERSON DUEL
================================

Samostatná first-person větev prototypu. Ovládání a logika jsou inspirované taktickým směrovým soubojem ve stylu Kingdom Come: Deliverance, ne čistou ragdoll fyzikou Exanimy.

SPUŠTĚNÍ
--------
Otevři soubor index.html v prohlížeči. Soubor používá Three.js z CDN, takže při prvním spuštění je vhodné být online.

OVLÁDÁNÍ
--------
WASD             pohyb
Myš             pohled + výběr směru gardu
LMB podrž        nápřah
LMB pusť         útok ze zvoleného směru
RMB podrž        blok ve zvoleném směru
E               bodnutí
F               klinč / odstrčení, když jsi těsně u soupeře
Q               jednorázová kuše s dlouhým přebitím
R               restart souboje

HLAVNÍ MECHANIKY
----------------
1. Čtyři směry seku + bodnutí
   - sek shora, zprava, zdola, zleva a bodnutí.
   - směr se vybírá pohybem myši.

2. Feint / klamání směru
   - během nápřahu můžeš změnit směr útoku.
   - soupeř se může nechat zmást a blokovat původní směr.

3. Stamina jako obranná vrstva
   - dokud má bojovník výdrž, většina zásahu jde do staminy.
   - při nízké stamině jde zásah přímo do zdraví.

4. Blok a parry
   - RMB drží blok ve směru gardu.
   - včasný správný blok vyvolá parry a dá krátký bonus k ripostě.

5. Metodičtější tempo
   - útok má nápřah, aktivní fázi a recovery.
   - rychlé spamování vytváří slabé rány a rychle bere staminu.

6. Klinč
   - když jsi moc blízko soupeře, stisk F může soupeře odstrčit a otevřít jeho gard.

POZNÁMKA
--------
Toto je prototyp bojové logiky, ne hotová hra. Cílem je ověřit pocit první osoby, směrový útok, obranu, výdrž a tempo souboje.
