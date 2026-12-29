// Prints PRIVATE_READER_PASSWORD_HASH for .env; the password is read from the argument or stdin.
// Usage: node scripts/private-reader-hash.ts 'your-password'
import { createInterface } from "node:readline";
import { hashPassword } from "../modules/private-reader/backend/auth.ts";

const argument = process.argv[2];
if (argument) {
  console.log(hashPassword(argument));
} else {
  const rl = createInterface({ input: process.stdin, output: process.stderr });
  rl.question("Password: ", (answer) => {
    rl.close();
    console.log(hashPassword(answer));
  });
}
