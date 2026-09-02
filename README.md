# Holdopstilling – Fjordsiden

Værktøj til at sætte holdet op før kamp, vise det til spillerne og dele det
videre. Ren HTML, CSS og JavaScript — ingen byggeproces og ingen server.

## Kom i gang

Spillertruppen ligger i `playerNames.js`, som **ikke** er i git, fordi det er
rigtige spilleres navne. Første gang:

```powershell
Copy-Item playerNames.example.js playerNames.js
```

Skriv truppen ind i filen og åbn `formation.html` i en browser. Det er det hele.

Hver spiller skal have et `id`, der er unikt og aldrig ændres — det er nøglen
appen bruger til at holde styr på hvem der er på holdet, og hvem der er
markeret ikke til rådighed. Ændrer du et id, mister den spiller sin status.

## Sådan bruges det

Træk spillere fra **Spillertrup** ud på banen, bænken eller reserverne.
Slip en spiller tilbage i Spillertrup-panelet for at tage hende af holdet.
Dobbeltklik på en spiller for at skifte navn, kælenavn, nummer eller billede.

Spillere der allerede er på holdet vises nedtonet med et grønt flueben og kan
ikke trækkes ind igen. Det lille ✕ i hjørnet af et spillerkort markerer hende
**ikke til rådighed** — er hun på holdet, bliver hun samtidig taget af pladsen.
Den markering huskes i browseren, indtil du fjerner den igen.

Bænken har tre pladser, svarende til seriefodbold.

Egne sponsorlogoer lægges ind under **Logoer** og vises i banens nederste
venstre hjørne, bag spillerne. **Fjern logoer** ruller tilbage til
`billeder/sponsor.png`.

## Gem en opstilling per kamp

Skriv et navn — fx `Freja ude` — og tryk **Gem**. Bruger du et navn der findes
i forvejen, skifter knappen til **Overskriv**, og du bliver spurgt inden den
gamle erstattes. Henter du en opstilling frem, står navnet allerede i feltet,
så du kan rette holdet og gemme oven i den samme.

Hele holdkortet gemmes:
de elleve på banen, bænken, reserverne, formationen, banestilen, trøjefarven
og sponsorlogoerne. Der kan ligge så mange opstillinger du vil, én per kamp,
og de vises med den nyeste øverst.

**Eksportér** lægger dem alle i en JSON-fil, som en anden træner kan hente ind
med **Importér**. Det er indtil videre måden at flytte opstillinger mellem to
computere — de gemmes ellers kun i den browser du sidder ved.

## Download billede til Messenger og Facebook

Udfyld modstander, dato, kampstart, mødetid og sted under **Kamp**, og tryk
**Download billede**. Du får en færdig grafik på 1080 × 1350 — det format
Facebook og Instagram viser størst — med kampinfo øverst, opstillingen på
banen, og bænk, reserver og sponsor nederst. Kontrolpanelet kommer ikke med.

Kampinfoen gemmes sammen med opstillingen, så en hentet kamp har det hele med.

Under **Logoer** slår du sponsor og klublogo til og fra hver for sig — slå dem
begge fra, og opstillingen laves helt uden logo. Vil du bruge andre logoer end
klubbens, uploader du dem under **Egne**; de lægger sig i banens nederste
venstre hjørne, bag spillerne, og **Fjern egne** ruller tilbage til
standardlogoet. Også dette valg gemmes med opstillingen.

Billedet tegnes af browseren selv, uden internet og uden eksterne biblioteker.
Én ting at vide: åbner du siden direkte som en fil (`file://`), spærrer
browseren for at bruge billeder fra disken i sådan en tegning. Så kommer klub-
og sponsorlogo ikke med, og appen siger det til dig. Det løses enten ved at
uploade logoerne under **Logoer**, eller ved at åbne siden gennem en lokal
webserver:

```powershell
npx serve .
```

## Tilføj en formation

Formationerne står i `formations.js`. En ny formation er én linje, hvor
`lines` beskriver holdet bagfra og frem — første tal er målmanden. Summen
skal være 11:

```js
{ key: '4231', label: '4-2-3-1', lines: [1, 4, 2, 3, 1] },
```

Dropdownen og optegningen følger automatisk med.

Skal spillerne i en kæde ikke stå på snorlige række, kan `finjuster` rykke
dem enkeltvis. Nøglen er pladsen talt fra målmanden (0), og der angives et ryk
i procent af banen — `dy > 0` trækker tilbage mod eget mål, `dx > 0` rykker
til højre. Se `4-3-3 (6-8-10)` som eksempel.

## Tests

```powershell
npm install
npm test
```

Testene starter appen i en jsdom-browser og klikker sig igennem den, præcis
som en bruger ville. `npm install` henter kun jsdom, som bruges til test —
selve appen kører uden afhængigheder.

## Filerne

| Fil | Indhold |
| --- | --- |
| `formation.html` | Siden og kontrolpanelet |
| `lineup.js` | Al logik: optegning, træk og slip, spiller-editor, gem/hent |
| `formations.js` | Formationerne og hvor spillerne står på banen |
| `eksport.js` | Tegner opstillingen som billede |
| `playerNames.js` | Spillertruppen (ikke i git) |
| `styles.css` | Udseende |
| `billeder/sponsor.png` | Sponsorlogo — læg et nyt billede med samme navn for at skifte |
| `tests/` | Testsuiten |
