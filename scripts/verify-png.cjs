// PNG verification script
const fs = require('fs');
const path = require('path');

const sizes = [16, 32, 48, 128];
const iconsDir = path.join(__dirname, '..', '.output', 'chrome-mv3', 'icons');

for (const size of sizes) {
  const filePath = path.join(iconsDir, `icon-${size}.png`);
  const buffer = fs.readFileSync(filePath);

  console.log(`\n=== icon-${size}.png (${buffer.length} bytes) ===`);

  // Check magic bytes
  const magic = buffer.slice(0, 8);
  const expected = Buffer.from([0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A]);
  console.log('Magic bytes:', magic.toString('hex'));
  console.log('Expected:    ', expected.toString('hex'));
  console.log('Magic valid: ', magic.equals(expected));

  if (buffer.length >= 25) {
    // IHDR chunk should start at offset 8
    const chunkLen = buffer.readUInt32BE(8);
    const chunkType = buffer.slice(12, 16).toString('ascii');
    console.log(`Chunk length: ${chunkLen} (0x${chunkLen.toString(16)})`);
    console.log(`Chunk type: "${chunkType}"`);

    if (chunkType === 'IHDR' && chunkLen === 13) {
      const w = buffer.readUInt32BE(16);
      const h = buffer.readUInt32BE(20);
      const bitDepth = buffer[24];
      const colorType = buffer[25];
      console.log(`IHDR: ${w}x${h}, bitDepth=${bitDepth}, colorType=${colorType}`);
    }
  }
}