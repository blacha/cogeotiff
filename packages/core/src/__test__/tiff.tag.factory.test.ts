import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { SourceMemory } from '../__benchmark__/source.memory.js';
import { TiffTag } from '../const/tiff.tag.id.js';
import { TiffTagValueType } from '../const/tiff.tag.value.js';
import { toDataViewOffset } from '../read/data.view.offset.js';
import { TagTiffBigConfig } from '../read/tiff.ifd.config.js';
import { createTag } from '../read/tiff.tag.factory.js';
import { Tiff } from '../tiff.js';

describe('BigTIFF tag values', () => {
  for (const littleEndian of [true, false]) {
    const order = littleEndian ? 'little-endian' : 'big-endian';

    function read(type: TiffTagValueType, value: bigint): unknown {
      const buffer = new ArrayBuffer(TagTiffBigConfig.ifd);
      const view = new DataView(buffer);
      toDataViewOffset(view, 0);
      view.setUint16(0, type === TiffTagValueType.Ifd8 ? TiffTag.SubIFDs : 65000, littleEndian);
      view.setUint16(2, type, littleEndian);
      view.setBigUint64(4, 1n, littleEndian);
      view.setBigInt64(12, value, littleEndian);

      const tiff = new Tiff(new SourceMemory(buffer));
      tiff.ifdConfig = TagTiffBigConfig;
      tiff.isLittleEndian = littleEndian;
      return createTag(tiff, view, 0).value;
    }

    it(`reads a ${order} IFD8 offset beyond 32 bits`, () => {
      assert.equal(read(TiffTagValueType.Ifd8, 0x100000001n), 4294967297);
    });

    it(`reads signed ${order} SLONG8 values without losing precision`, () => {
      assert.equal(read(TiffTagValueType.Int64, -42n), -42);
      assert.equal(read(TiffTagValueType.Int64, -0x100000001n), -4294967297);
      assert.equal(read(TiffTagValueType.Int64, 42n), 42);
      assert.throws(() => read(TiffTagValueType.Int64, -9007199254740993n), /safe integer/i);
    });
  }
});
