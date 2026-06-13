DREAD & STEEL: FIRST PERSON KCD COMBAT MERGE
=============================================

Samostatná first-person větev prototypu. Tato verze navazuje na předchozí KCD-like prototyp a implementuje použitelné prvky z dodaného DeepSeek návrhu: směrovou růžici, staminový štít, klinč, master-strike/parry logiku, kombo čitelnost a skóre kol.

SPUŠTĚNÍ
--------
Otevři soubor index.html v prohlížeči. Three.js se načítá z CDN, takže při prvním spuštění je vhodné být online.

OVLÁDÁNÍ
--------
WASD             pohyb
Myš              pohled + výběr směru gardu
LMB podrž         nápřah
LMB pusť          útok ze zvoleného směru
RMB podrž         blok ve zvoleném směru
E                bodnutí
F                klinč / odstrčení, když jsi těsně u soupeře
Q                jednorázová kuše s dlouhým přebitím
R                restart souboje

HLAVNÍ MECHANIKY
----------------
1. Čtyři směry seku + bodnutí
   - sek shora, zprava, zdola, zleva a bodnutí.
   - směr se vybírá pohybem myši a ukazuje ho růžice uprostřed obrazovky.

2. Feint / klamání směru
   - během nápřahu můžeš změnit směr útoku.
   - feint stojí trochu staminy a může zmást AI blok.

3. Stamina jako obranná vrstva
   - dokud má bojovník výdrž, většina zásahu jde do staminy.
   - při nízké stamině jde zásah přímo do zdraví.

4. Master strike / parry
   - RMB drží blok ve směru gardu.
   - první krátký okamžik po stisku RMB je parry okno.
   - správný blok v tomto okně vyvede soupeře z tempa a otevře ripostu.

5. Metodičtější tempo
   - útok má nápřah, aktivní fázi a recovery.
   - spamování útoků snižuje sílu rány a bere výdrž.
   - útok bez staminy je záměrně slabý.

6. Klinč
   - když jsi moc blízko soupeře, stisk F může soupeře odstrčit a otevřít jeho gard.

7. Skóre kol
   - vítězství/prohra se počítá v horním HUDu.

POZNÁMKA
--------
DeepSeek kód nebyl vložen slepě. Některé části byly nápadově dobré, ale původní návrh obsahoval problematické části pro Three.js objektové pozice a byl spíše kompletní alternativní prototyp. Tato verze proto zachovává stabilnější základ předchozího souboru a implementuje z něj použitelné herní mechaniky.
