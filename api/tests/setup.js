import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const bufferModule = require('buffer');

// Node.js 26 removed buffer.SlowBuffer, which older jsonwebtoken transitive deps (buffer-equal-constant-time) read on load.
if (!bufferModule.SlowBuffer) {
  bufferModule.SlowBuffer = bufferModule.Buffer;
}
