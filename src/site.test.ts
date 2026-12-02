import { describe, expect, it } from 'vitest';
import { SITE_CREDIT, officialBlogUrl } from './site';

describe('site credit', () => {
  it('points at the public repository and keeps the blog URL unset', () => {
    expect(SITE_CREDIT.author).toBe('han-ent');
    expect(SITE_CREDIT.repositoryUrl).toBe('https://github.com/han-ent/coffee');
    expect(SITE_CREDIT.blogUrl).toBe('');
    expect(officialBlogUrl()).toBeNull();
  });

  it('hides a blank blog URL and returns a pasted one', () => {
    expect(officialBlogUrl('   ')).toBeNull();
    expect(officialBlogUrl(' https://blog.naver.com/example ')).toBe('https://blog.naver.com/example');
  });
});
