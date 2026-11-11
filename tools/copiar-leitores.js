// Copia as ferramentas de leitura (PDF.js e Tesseract) de node_modules para js/vendor/, para o app
// funcionar sem depender de outro site. Rodar depois de `npm install`: node tools/copiar-leitores.js
import { cpSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const copiar = (de, para) => { mkdirSync(dirname(`${raiz}${para}`), { recursive: true }); cpSync(`${raiz}${de}`, `${raiz}${para}`); console.log(`ok ${para}`); };

copiar('node_modules/tesseract.js/dist/tesseract.min.js', 'js/vendor/tesseract/tesseract.min.js');
copiar('node_modules/tesseract.js/dist/worker.min.js', 'js/vendor/tesseract/worker.min.js');
// Núcleo só LSTM (o modo usado), com e sem SIMD (celulares antigos não têm SIMD).
copiar('node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js', 'js/vendor/tesseract/core/tesseract-core-lstm.wasm.js');
copiar('node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js', 'js/vendor/tesseract/core/tesseract-core-simd-lstm.wasm.js');
copiar('node_modules/@tesseract.js-data/por/4.0.0_best_int/por.traineddata.gz', 'js/vendor/tesseract/lang/por.traineddata.gz');
copiar('node_modules/pdfjs-dist/build/pdf.min.mjs', 'js/vendor/pdfjs/pdf.min.mjs');
copiar('node_modules/pdfjs-dist/build/pdf.worker.min.mjs', 'js/vendor/pdfjs/pdf.worker.min.mjs');
copiar('node_modules/tesseract.js/LICENSE.md', 'js/vendor/tesseract/LICENSE.md');
copiar('node_modules/pdfjs-dist/LICENSE', 'js/vendor/pdfjs/LICENSE');
