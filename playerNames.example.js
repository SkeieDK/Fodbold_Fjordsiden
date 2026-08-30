// Skabelon for spillerlisten.
//
// De rigtige navne ligger i playerNames.js, som er i .gitignore og derfor
// ikke bliver pushet til GitHub. Skal du sætte projektet op et nyt sted:
// kopiér denne fil til playerNames.js og skriv truppen ind.
//
//   PowerShell:  Copy-Item playerNames.example.js playerNames.js
//
// Felterne:
//   firstName / surName  - vises i navnelisten når man vælger spiller
//   nickname             - vises på trøjen på banen (falder tilbage til navnet)
//   image                - valgfrit spillerbillede (data-URL eller sti)

const playerNameDatabase = [
  { firstName: "Spiller", surName: "1", nickname: "S1", image: "" },
  { firstName: "Spiller", surName: "2", nickname: "S2", image: "" },
  { firstName: "Spiller", surName: "3", nickname: "S3", image: "" }
];

if (typeof window !== 'undefined') {
  window.playerNameDatabase = playerNameDatabase;
}
