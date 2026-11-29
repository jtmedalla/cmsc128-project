import { describe, expect, it } from 'vitest';
import { parseTrackingCode } from './tracking-code';

describe('parseTrackingCode', () => {
  it.each([
    ['abc123', 'abc123'],
    ['  abc-123_x  ', 'abc-123_x'],
    ['https://migo.example/status/abc123', 'abc123'],
    ['migo.example/status/abc123?ref=sms#top', 'abc123'],
    ['/status/abc123/', 'abc123'],
    ['', null],
    ['   ', null],
    ['abc 123', null],
    ['https://migo.example/info', null],
  ])('reads %j as %j', (input, expected) => {
    expect(parseTrackingCode(input)).toBe(expected);
  });
});
