// As artes ficam no repo como texto (.webp.b64) porque o envio ao GitHub
// só aceita arquivos UTF-8. Antes do build/dev, decodifica cada uma para
// o .webp ao lado, que o Vite emite como /assets/<nome>-<hash>.webp.
import { readdirSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../src/assets', import.meta.url).pathname;
let count = 0;
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path);
    else if (name.endsWith('.webp.b64')) {
      const b64 = readFileSync(path, 'utf8').replace(/\s/g, '');
      writeFileSync(path.slice(0, -4), Buffer.from(b64, 'base64'));
      count++;
    }
  }
}
walk(root);
console.log(`decode-assets: ${count} imagens`);
