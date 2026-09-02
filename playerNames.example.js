// Skabelon for spillerlisten.
//
// De rigtige navne ligger i playerNames.js, som er i .gitignore og derfor
// ikke bliver pushet til GitHub. Skal du sætte projektet op et nyt sted:
// kopiér denne fil til playerNames.js og skriv truppen ind.
//
//   PowerShell:  Copy-Item playerNames.example.js playerNames.js
//
// Felterne:
//   id                   - unikt og uforanderligt. Bruges til at holde styr på hvem
//                          der er på holdet, og hvem der er markeret ikke til rådighed.
//                          Ændrer du et id, mister den spiller sin gemte status.
//   firstName / surName  - vises i navnelisten når man vælger spiller
//   nickname             - vises på trøjen på banen (falder tilbage til navnet)
//   image                - valgfrit spillerbillede (data-URL eller sti)

const playerNameDatabase = [
  { id: "spiller-1", firstName: "Spiller", surName: "1", nickname: "S1", image: "" },
  { id: "spiller-2", firstName: "Spiller", surName: "2", nickname: "S2", image: "" },
  { id: "spiller-3", firstName: "Spiller", surName: "3", nickname: "S3", image: "" }
];

if (typeof window !== 'undefined') {
  window.playerNameDatabase = playerNameDatabase;
}
