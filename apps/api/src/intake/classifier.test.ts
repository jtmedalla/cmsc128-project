import { describe, expect, it, vi } from 'vitest';
import {
  type ClassifiedMessage,
  FallbackClassifier,
  firstOf,
  type MessageClassifier,
  UnavailableClassifier,
} from './classifier.js';

const result = {
  intent: { value: 'incident', confidence: 1 },
} as ClassifiedMessage;
const classifier = (value: ClassifiedMessage | null): MessageClassifier => ({
  classify: vi.fn().mockResolvedValue(value),
});

describe('FallbackClassifier', () => {
  it('uses the next classifier only when one fails', async () => {
    const first = classifier(null);
    const second = classifier(result);
    const third = classifier(result);

    await expect(
      new FallbackClassifier(first, second, third).classify('may sunog'),
    ).resolves.toBe(result);
    expect(third.classify).not.toHaveBeenCalled();
  });

  it('passes the context to each classifier', async () => {
    const first = classifier(null);
    const second = classifier(result);
    await new FallbackClassifier(first, second).classify('x', 'context');
    expect(first.classify).toHaveBeenCalledWith('x', 'context');
    expect(second.classify).toHaveBeenCalledWith('x', 'context');
  });

  it('returns null when every classifier fails', async () => {
    await expect(
      new FallbackClassifier(classifier(null), classifier(null)).classify('x'),
    ).resolves.toBeNull();
  });
});

describe('firstOf', () => {
  it('skips unavailable classifiers', async () => {
    const only = classifier(result);
    expect(firstOf([new UnavailableClassifier(), only])).toBe(only);
    await expect(
      firstOf([new UnavailableClassifier()]).classify('x'),
    ).resolves.toBeNull();
  });
});
