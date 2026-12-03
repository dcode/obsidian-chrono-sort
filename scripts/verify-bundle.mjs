import { readFileSync } from "node:fs";
import process from "node:process";

const bundlePath = "main.js";
const content = readFileSync(bundlePath, "utf8");
const sizeBytes = Buffer.byteLength(content, "utf8");

// Ensure moment.js was not bundled into the output.
const forbiddenSignatures = [
  "use moment.updateLocale",
  "moment.js",
  "Deprecation warning: value provided is not in a recognized RFC2822 or ISO format",
];

for (const signature of forbiddenSignatures) {
  if (content.includes(signature)) {
    console.error(`Bundle verification failed: found bundled moment.js signature "${signature}".`);
    process.exit(1);
  }
}

// Sanity check: compiled plugin without moment.js should remain compact (< 100 KB).
const maxExpectedBytes = 100 * 1024;
if (sizeBytes > maxExpectedBytes) {
  console.error(
    `Bundle verification failed: ${bundlePath} is ${sizeBytes} bytes (expected <= ${maxExpectedBytes} bytes).`,
  );
  process.exit(1);
}

console.log(`Bundle verified: ${bundlePath} (${sizeBytes} bytes, no bundled moment.js).`);
