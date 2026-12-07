import test from 'node:test';
import assert from 'node:assert/strict';
import { buildZipArchive, computeCrc32 } from './zipBuilder';

test('computeCrc32 matches standard IEEE 802.3 test vector', () => {
  const bytes = new TextEncoder().encode('123456789');
  assert.equal(computeCrc32(bytes), 0xcbf43926);
});

test('buildZipArchive emits valid local headers, central directory, and EOCD', () => {
  const archive = buildZipArchive([
    { path: 'TrayHide/TrayHide.sln', content: 'Microsoft Visual Studio Solution File' },
    { path: 'TrayHide/src/Program.cs', content: 'Console.WriteLine("ok");' },
  ]);

  const view = new DataView(archive.buffer);
  // Starts with Local File Header signature PK\x03\x04
  assert.equal(view.getUint32(0, true), 0x04034b50);

  // Ends with 22-byte End of Central Directory record PK\x05\x06
  const eocdOffset = archive.length - 22;
  assert.equal(view.getUint32(eocdOffset, true), 0x06054b50);
  assert.equal(view.getUint16(eocdOffset + 10, true), 2); // 2 total entries

  // Central directory starts with PK\x01\x02 at recorded offset
  const centralOffset = view.getUint32(eocdOffset + 16, true);
  assert.equal(view.getUint32(centralOffset, true), 0x02014b50);

  // Raw stored content is intact inside the archive
  const decoded = new TextDecoder().decode(archive);
  assert.ok(decoded.includes('TrayHide/TrayHide.sln'));
  assert.ok(decoded.includes('Console.WriteLine("ok");'));
});

test('buildZipArchive preserves binary Uint8Array PNG payload bytes verbatim', () => {
  const pngMagic = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const archive = buildZipArchive([
    { path: 'TrayHide/src/TrayHide/Assets/trayhide-eye.png', content: pngMagic },
  ]);

  const view = new DataView(archive.buffer);
  const nameLen = view.getUint16(26, true);
  const dataOffset = 30 + nameLen;
  const storedBytes = archive.slice(dataOffset, dataOffset + pngMagic.length);
  assert.deepEqual(storedBytes, pngMagic);
});
