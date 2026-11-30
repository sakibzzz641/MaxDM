// PNG icon generator - clean version
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function mkChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crc = crc32(Buffer.concat([Buffer.from(type), data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, Buffer.from(type), data, crcBuf]);
}

function makePNG(width, height) {
  const SIG = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  const ihdrChunk = mkChunk('IHDR', ihdr);

  const scanlineSize = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineSize);
  for (let y = 0; y < height; y++) {
    rawData[y * scanlineSize] = 0;
    for (let x = 0; x < width; x++) {
      const idx = 1 + x * 4;
      rawData[y * scanlineSize + idx] = 30;
      rawData[y * scanlineSize + idx + 1] = 60;
      rawData[y * scanlineSize + idx + 2] = 180;
      rawData[y * scanlineSize + idx + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idatChunk = mkChunk('IDAT', compressed);
  const iendChunk = mkChunk('IEND', Buffer.alloc(0));

  const ihdr2 = Buffer.alloc(13);
  ihdr2.writeUInt32BE(width, 0);
  ihdr2.writeUInt32BE(height, 4);
  ihdr2[8]=8; ihdr2[9]=6; ihdr2[10]=0; ihdr2[11]=0; ihdr2[12]=0;
  const ihdrChunk2 = mkChunk('IHDR', ihdr2);

  return Buffer.concat([Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]), ihdrChunk2, idatChunk, iendChunk]);
}

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    table[i] = c >>> 0;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function mkChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crc = crc32(Buffer.concat([Buffer.from(type), data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, Buffer.from(type), data, crcBuf]);
}

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function makePNG(width, height) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  const ihdrChunk = mkChunk('IHDR', ihdr);

  const scanlineSize = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineSize);
  for (let y = 0; y < height; y++) {
    rawData[y * scanlineSize] = 0;
    for (let x = 0; x < width; x++) {
      const idx = 1 + x * 4;
      rawData[y * scanlineSize + idx] = 30;
      rawData[y * scanlineSize + idx + 1] = 60;
      rawData[y * scanlineSize + idx + 2] = 180;
      rawData[y * scanlineSize + idx + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idatChunk = mkChunk('IDAT', compressed);
  const iendChunk = mkChunk('IEND', Buffer.alloc(0));

  const ihdr2 = Buffer.alloc(13);
  ihdr2.writeUInt32BE(width, 0);
  ihdr2.writeUInt32BE(height, 4);
  ihdr2[8]=8; ihdr2[9]=6; ihdr2[10]=0; ihdr2[11]=0; ihdr2[12]=0;
  const ihdrChunk2 = mkChunk('IHDR', ihdr2);

  return Buffer.concat([Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]), ihdrChunk2, idatChunk, iendChunk]);
}

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function makePNG(width, height) {
  const SIG = Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8]=8; ihdr[9]=6; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;
  const ihdrChunk = mkChunk('IHDR', ihdr);

  const scanlineSize = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineSize);
  for (let y = 0; y < height; y++) {
    rawData[y * scanlineSize] = 0;
    for (let x = 0; x < width; x++) {
      const idx = 1 + x * 4;
      rawData[y * scanlineSize + idx] = 30;
      rawData[y * scanlineSize + idx + 1] = 60;
      rawData[y * scanlineSize + idx + 2] = 180;
      rawData[y * scanlineSize + idx + 3] = 255;
    }
  }

  const compressed = zlib.deflateSync(rawData);
  const idatChunk = mkChunk('IDAT', compressed);
  const iendChunk = mkChunk('IEND', Buffer.alloc(0));

  const ihdr2 = Buffer.alloc(13);
  ihdr2.writeUInt32BE(width, 0);
  ihdr2.writeUInt32BE(height, 4);
  ihdr2[8]=8; ihdr2[9]=6; ihdr2[10]=0; ihdr2[11]=0; ihdr2[12]=0;
  const ihdrChunk2 = mkChunk('IHDR', ihdr2);

  return Buffer.concat([Buffer.from([0x89,0x50,0x4E,0x47,0x0D,0x0A,0x1A,0x0A]), ihdrChunk2, idatChunk, iendChunk]);
}

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const sizes = [16, 32, 48, 128];
const iconsDir = path.join(__dirname, '..', 'public', 'icons');

for (const size of sizes) {
  const png = makePNG(size, size);
  fs.writeFileSync(path.join(iconsDir, 'icon-' + size + '.png'), png);
  console.log('Generated icon-' + size + '.png (' + png.length + ' bytes)');
}
console.log('All icons generated successfully!');