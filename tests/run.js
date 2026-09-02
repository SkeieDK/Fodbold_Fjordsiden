// Kører alle tests. Start med:  npm test
const { state } = require('./harness');

const suiter = [
  ['Spillertrup', './spillertrup.test.js'],
  ['Formationer', './formationer.test.js'],
  ['Dansk brugerflade', './dansk.test.js'],
  ['Gemte opstillinger', './opstillinger.test.js'],
  ['Billedeksport', './eksport.test.js'],
  ['Fejlrettelser', './fejlrettelser.test.js']
];

(async () => {
  for (const [navn, fil] of suiter) {
    console.log('\n========== ' + navn + ' ==========');
    await require(fil)();
  }
  console.log(`\n${state.pass} bestået, ${state.fail} fejlet\n`);
  process.exit(state.fail ? 1 : 0);
})().catch(e => {
  console.error('\nTestkørslen brød sammen:\n', e);
  process.exit(1);
});
