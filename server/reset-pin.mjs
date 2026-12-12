// Forgot your PIN? This removes it (your vehicles and expenses are kept).
// Run "Reset PIN.bat", or: node server/reset-pin.mjs
import { createInterface } from 'node:readline/promises'
import { openDatabase, DEFAULT_DB_PATH } from './db.mjs'
import { clearPin } from './auth.mjs'

const rl = createInterface({ input: process.stdin, output: process.stdout })
console.log(`\n  Garasi: reset PIN\n  Database: ${DEFAULT_DB_PATH}\n`)
const answer = await rl.question('  Remove the current PIN? Your data is kept. Type YES to continue: ')
rl.close()
if (answer.trim().toUpperCase() !== 'YES') {
  console.log('\n  Cancelled. Nothing was changed.\n')
  process.exit(0)
}
const db = openDatabase()
clearPin(db)
db.close()
console.log('\n  Done. Restart Garasi and you will be asked to create a new PIN.\n')
