/**
 * 화면 하단에 보이는 출처.
 *
 * blogUrl 에는 공식 네이버 블로그 주소만 넣습니다.
 * 빈 문자열이면 링크를 그리지 않아서, 아직 없는 주소가 깨진 링크처럼 보이지 않습니다.
 * README 의 공식 블로그 자리에도 같은 주소를 적어 주세요.
 */
export const SITE_CREDIT = {
  author: 'han-ent',
  repositoryUrl: 'https://github.com/han-ent/coffee',
  blogUrl: '',
};

/** 비어 있거나 공백만 있는 블로그 주소는 화면에 올리지 않습니다. */
export function officialBlogUrl(value = SITE_CREDIT.blogUrl): string | null {
  const url = value.trim();
  return url.length > 0 ? url : null;
}
