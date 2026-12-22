import { describe, it, expect } from 'vitest';
import { parseCommit, parseVcs, shortCommit, readRevision } from '../src/core/vcs.js';

describe('parseCommit', () => {
  it('treats empty as not provided', () => {
    expect(parseCommit('')).toEqual({ value: null, error: null });
    expect(parseCommit(undefined)).toEqual({ value: null, error: null });
    expect(parseCommit('   ')).toEqual({ value: null, error: null });
  });
  it('accepts git, perforce and dotted revisions', () => {
    expect(parseCommit(' a1b2c3d ').value).toBe('a1b2c3d');
    expect(parseCommit('123456').value).toBe('123456');
    expect(parseCommit('release-1.2_rc').value).toBe('release-1.2_rc');
  });
  it('rejects unsafe or oversized values', () => {
    for (const bad of ['abc;rm -rf', '../etc', 'a b', '<script>', 'x'.repeat(65), 'sha\u0000']) {
      expect(parseCommit(bad).value).toBeNull();
      expect(parseCommit(bad).error).toMatch(/commit/);
    }
  });
});

describe('parseVcs', () => {
  it('normalises case and accepts known kinds', () => {
    expect(parseVcs('Git').value).toBe('git');
    expect(parseVcs('PERFORCE').value).toBe('perforce');
  });
  it('rejects unknown kinds', () => expect(parseVcs('mercurial').error).toMatch(/vcs must be one of/));
});

describe('shortCommit', () => {
  it('shortens git SHAs only', () => {
    expect(shortCommit('a1b2c3d4e5f6a7b8', 'git')).toBe('a1b2c3d');
    expect(shortCommit('a1b2c3d4e5f6a7b8', null)).toBe('a1b2c3d');
    expect(shortCommit('123456', 'perforce')).toBe('123456');
    expect(shortCommit(null, 'git')).toBe('');
  });
});

describe('readRevision', () => {
  const col = { commit: 0, vcs: 1 };
  it('returns nulls when the columns are absent', () => {
    expect(readRevision({ x: 0 }, [['1']])).toEqual({ commit: null, vcs: null, error: null });
  });
  it('reads a consistent run', () => {
    expect(readRevision(col, [['a1b2c3d', 'git'], ['a1b2c3d', 'git']])).toEqual({ commit: 'a1b2c3d', vcs: 'git', error: null });
  });
  it('rejects mixed values within one run', () => {
    expect(readRevision(col, [['a1b2c3d', 'git'], ['ffff000', 'git']]).error).toMatch(/same on every row/);
  });
  it('rejects an invalid value', () => {
    expect(readRevision(col, [['bad;x', 'git']]).error).toMatch(/commit/);
  });
});
