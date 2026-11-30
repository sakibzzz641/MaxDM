// Generate valid PNG icons for MaxDM extension
// Pure Node.js - no external dependencies

const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

function crc32(buf) {
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

function createChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crc = crc32(Buffer.concat([Buffer.from(type), data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, Buffer.from(type), data, crcBuf]);
}

function makePNG(width, height) {
  const SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const ihdrChunk = makeChunk('IHDR', ihdr);

  // Create image data
  const pixelData = Buffer.alloc(width * height * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      pixelData[idx] = Math.floor(30 + (x / width) * 100);
      pixelData[idx + 1] = Math.floor(60 + (y / height) * 100);
      pixelData[idx + 2] = Math.floor(180 + (x / width) * 75);
      pixelData[idx + 3] = 255;
    }
  }

  // Draw "M" in white
  const centerX = Math.floor(width / 2);
  const centerY = Math.floor(height / 2);
  const scale = Math.min(width, height) / 128;
  const mWidth = Math.floor(40 * Math.min(width, height) / 128);
  const mHeight = Math.floor(60 * Math.min(width, height) / 128);
  const startX = Math.floor(width / 2) - Math.floor(mWidth / 2);
  const startY = Math.floor(height / 2) - Math.floor(mHeight / 2);

  for (let y = 0; y < mHeight; y++) {
    const py = startY + y;
    if (py < 0 || py >= height) continue;
    for (let x = 0; x < mWidth; x++) {
      const px = startX + x;
      if (px < 0 || px >= width) continue;

      const relX = x / mWidth;
      const relY = y / mHeight;
      let inM = false;
      if (relX < 0.2) inM = true;
      if (relX > 0.8) inM = true;
      if (relX >= 0.2 && relX <= 0.5 && relY >= (0.5 - relX) * 2) inM = true;
      if (relX >= 0.5 && relX <= 0.8 && relY >= (relX - 0.5) * 2) inM = true;

      if (inM) {
        const idx = (py * width + px) * 4;
        pixelData[idx] = 255;
        pixelData[idx + 1] = 255;
        pixelData[idx + 2] = 255;
        pixelData[idx + 3] = 255;
      }
    }
  }

  // Create scanlines with filter byte (0 = none)
  const scanlineSize = width * 4 + 1;
  const rawData = Buffer.alloc(height * scanlineSize);
  for (let y = 0; y < height; y++) {
    rawData[y * scanlineSize] = 0;
    const rowStart = y * width * 4;
    pixelData.copy(rawData, y * scanlineSize + 1, rowStart, rowStart + width * 4);
  }

  // Compress with zlib
  const compressed = zlib.deflateSync(rawData);
  const idatChunk = makeChunk('IDAT', compressed);

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0));

  const SIGNATURE = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);

  // IHDR chunk
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;
  const ihdrChunk = makeChunk('IHDR', ihdr);

  return Buffer.concat([SIGNATURE, ihdrChunk, idatChunk, iendChunk]);
}

function makeChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type);
  const crc = crc32(Buffer.concat([Buffer.from(type), data]));
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc, 0);
  return Buffer.concat([len, Buffer.from(type), data, crcBuf]);
}

function crc32(buf) {
  const table = [];
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let j = 0; j < 8; j++) {
      c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    }
    table[i] = c >>> 0;
  }
  let crc = 0xFFFFFFFF;
  for (let i = 0; i < buf.length; i++) {
    crc = (crc >>> 8) ^ table[(crc ^ buf[i]) & 0xFF];
  }
  return (crc ^ 0xFFFFFFFF) >>> 0;
}

const fs = require('fs');
const path = require('path');
const iconsDir = path.join(__dirname, '..', 'public', 'icons');
const sizes = [16, 32, 48, 128];

for (const size of sizes) {
  const png = makePNG(size, size);
  fs.writeFileSync(path.join(iconsDir, 'icon-' + size + '.png'), png);
  console.log('Generated icon-' + size + '.png (' + png.length + ' bytes)');
}

console.log('All icons generated successfully!');