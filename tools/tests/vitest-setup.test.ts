// The setup's typed-array check (tools/vitest-setup.ts) gives the answers vitest's own does.
import { describe, expect, it } from 'vitest';

describe('typed arrays in toEqual', () => {
  it('match only the same kind of array with the same values', () => {
    expect({ t: new Uint8Array([1, 2, 3]) }).toEqual({ t: new Uint8Array([1, 2, 3]) });
    expect(new Int16Array([1, -2])).toStrictEqual(new Int16Array([1, -2]));
    expect(new Uint8Array([1, 2, 3])).not.toEqual(new Uint8Array([1, 2, 4]));
    expect(new Uint8Array([1, 2])).not.toEqual(new Uint8Array([1, 2, 0]));
    expect(new Uint8Array([1, 2])).not.toEqual(new Int8Array([1, 2]));
    expect(new Uint16Array([1, 2])).not.toEqual(new Uint8Array([1, 0, 2, 0]));
    // A view compares what it shows, not the rest of its buffer.
    const whole = new Uint8Array([9, 1, 2, 9]);
    expect(whole.subarray(1, 3)).toEqual(new Uint8Array([1, 2]));
    expect(new Float64Array([0])).not.toEqual(new Float64Array([-0]));
  });
});
