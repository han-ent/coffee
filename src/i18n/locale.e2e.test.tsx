import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { App } from '../App';
import { STORAGE_KEY } from '../state';
import { LOCALE_STORAGE_KEY } from './index';

const CANONICAL = 'https://han-ent.github.io/coffee/';

describe('language toggle', () => {
  beforeEach(() => {
    localStorage.clear();
    window.history.replaceState({}, '', '/');
    document.documentElement.lang = 'ko';
    document.title = '카페인 타이머';
    document.querySelector('link[rel="canonical"]')?.remove();
    document.querySelector('meta[property="og:url"]')?.remove();
    const canonical = document.createElement('link');
    canonical.rel = 'canonical';
    canonical.href = CANONICAL;
    document.head.appendChild(canonical);
    const ogUrl = document.createElement('meta');
    ogUrl.setAttribute('property', 'og:url');
    ogUrl.setAttribute('content', CANONICAL);
    document.head.appendChild(ogUrl);
  });

  afterEach(() => {
    window.history.replaceState({}, '', '/');
  });

  it('switches visible copy to English, keeps the choice, and leaves canonical URLs alone', () => {
    const view = render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: '카페인 타이머' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '오늘 기록' })).toHaveTextContent('아직 기록이 없습니다.');
    expect(document.documentElement.lang).toBe('ko');
    expect(document.title).toBe('카페인 타이머');

    fireEvent.click(screen.getByRole('button', { name: /아메리카노 톨 150 mg/ }));
    expect(screen.getByRole('list', { name: '오늘 기록' })).toHaveTextContent('아메리카노 톨');

    fireEvent.click(screen.getByRole('button', { name: 'English' }));

    expect(screen.getByRole('heading', { level: 1, name: 'Caffeine Timer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: "Today's log" })).toHaveTextContent('Tall Americano');
    expect(screen.getByRole('list', { name: "Today's log" })).not.toHaveTextContent('Nothing logged yet.');
    expect(screen.getByText('Planning figures use a Starbucks Tall. Amounts are estimates.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Tall Americano 150 mg/ })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('en');
    expect(document.title).toBe('Caffeine Timer');
    expect(document.querySelector('meta[name="description"]')?.getAttribute('content')).toMatch(/teaching timer/i);
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(localStorage.getItem(STORAGE_KEY)).toContain('아메리카노 톨');
    expect(document.querySelector('link[rel="canonical"]')).toHaveAttribute('href', CANONICAL);
    expect(document.querySelector('meta[property="og:url"]')).toHaveAttribute('content', CANONICAL);
    expect(screen.getByRole('link', { name: 'han-ent' })).toHaveAttribute('href', 'https://github.com/han-ent/coffee');

    fireEvent.click(screen.getByRole('button', { name: 'Custom' }));
    fireEvent.click(screen.getByRole('button', { name: 'Add' }));
    expect(screen.getByRole('status')).toHaveTextContent(/caffeine in mg/i);

    view.unmount();
    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Caffeine Timer' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: "Today's log" })).toHaveTextContent('Tall Americano');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');

    fireEvent.click(screen.getByRole('button', { name: '한국어' }));
    expect(screen.getByRole('heading', { level: 1, name: '카페인 타이머' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: '오늘 기록' })).toHaveTextContent('아메리카노 톨');
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('ko');
    expect(document.documentElement.lang).toBe('ko');
    expect(document.title).toBe('카페인 타이머');
  });

  it('honors ?lang=en and remembers it over a saved Korean choice', () => {
    localStorage.setItem(LOCALE_STORAGE_KEY, 'ko');
    window.history.replaceState({}, '', '/?lang=en');

    render(<App />);

    expect(screen.getByRole('heading', { level: 1, name: 'Caffeine Timer' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Settings' })).toBeInTheDocument();
    expect(localStorage.getItem(LOCALE_STORAGE_KEY)).toBe('en');
    expect(document.documentElement.lang).toBe('en');
  });
});
