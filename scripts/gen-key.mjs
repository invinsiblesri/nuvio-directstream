import { randomBytes } from "node:crypto";

const key = randomBytes(32).toString("base64");
console.log(`HEADERS_ENCRYPTION_KEY=base64:${key}`);
console.log("");
console.log("Treat this key like a password. Changing it makes saved headers unreadable.");
