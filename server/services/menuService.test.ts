import { describe, it, expect, afterAll } from 'vitest';
import { writeFileSync, unlinkSync, mkdirSync } from 'node:fs';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { loadMenu, getMenu } from './menuService.ts';

const TMP_DIR = resolve(tmpdir(), 'menuService-test');
mkdirSync(TMP_DIR, { recursive: true });

function writeTempJson(name: string, data: unknown): string {
  const path = resolve(TMP_DIR, name);
  writeFileSync(path, JSON.stringify(data), 'utf-8');
  return path;
}

const tempFiles: string[] = [];

afterAll(() => {
  for (const f of tempFiles) {
    try { unlinkSync(f); } catch { /* ignore */ }
  }
});

describe('server/services/menuService', () => {
  describe('loadMenu', () => {
    it('loads and validates all menu items from the default menu.json', () => {
      const menu = loadMenu();
      expect(Array.isArray(menu)).toBe(true);
      expect(menu.length).toBeGreaterThanOrEqual(5);
    });

    it('returns menu items with all required fields', () => {
      const menu = loadMenu();
      for (const item of menu) {
        expect(item.dishName).toBeTruthy();
        expect(item.description).toBeTruthy();
        expect(item.ingredients.length).toBeGreaterThan(0);
        expect(item.cookingMethods.length).toBeGreaterThan(0);
        expect(item.nutrition).toBeDefined();
        expect(item.nutrition.calories).toBeGreaterThanOrEqual(0);
      }
    });

    it('throws when JSON is not an array', () => {
      const path = writeTempJson('not-array.json', { not: 'array' });
      tempFiles.push(path);
      expect(() => loadMenu(path)).toThrow('Menu JSON must be an array');
    });

    it('throws a descriptive error when a menu item fails validation', () => {
      const path = writeTempJson('bad-item.json', [{ id: 'bad', dishName: '' }]);
      tempFiles.push(path);
      expect(() => loadMenu(path)).toThrow('Menu validation failed');
    });
  });

  describe('getMenu', () => {
    it('returns the loaded menu after loadMenu is called', () => {
      loadMenu(); // loads default menu.json
      const menu = getMenu();
      expect(Array.isArray(menu)).toBe(true);
      expect(menu.length).toBeGreaterThanOrEqual(5);
    });
  });
});
