import { nextQueueNumber } from './queue.rules';

describe('nextQueueNumber', () => {
  it('starts at 1 when a doctor has no visits that day', () => {
    expect(nextQueueNumber([])).toBe(1);
  });

  it('continues after the highest number taken, in booking order', () => {
    expect(nextQueueNumber([1, 2, 3])).toBe(4);
  });

  it('does not reuse a gap, because a cancelled visit keeps its number', () => {
    expect(nextQueueNumber([1, 3])).toBe(4);
  });

  it('ignores the order the numbers are given in', () => {
    expect(nextQueueNumber([3, 1, 2])).toBe(4);
  });
});
