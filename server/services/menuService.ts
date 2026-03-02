import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import type { MenuItem } from '../../src/types/index.ts';
import { validateMenuItem } from '../../src/services/menuService.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const DEFAULT_MENU_PATH = resolve(__dirname, '..', 'data', 'menu.json');

let cachedMenu: MenuItem[] | null = null;

export function loadMenu(filePath: string = DEFAULT_MENU_PATH): MenuItem[] {
  const raw = readFileSync(filePath, 'utf-8');
  const parsed: unknown = JSON.parse(raw);

  if (!Array.isArray(parsed)) {
    throw new Error('Menu JSON must be an array of MenuItem objects');
  }

  const errors: string[] = [];

  const items = parsed.map((entry: unknown, index: number) => {
    const result = validateMenuItem(entry);
    if (!result.valid) {
      errors.push(`Menu item at index ${index}: ${result.errors.join(', ')}`);
    }
    return entry as MenuItem;
  });

  if (errors.length > 0) {
    throw new Error(
      `Menu validation failed:\n${errors.join('\n')}`
    );
  }

  cachedMenu = items;
  return items;
}

export function getMenu(): MenuItem[] {
  if (!cachedMenu) {
    throw new Error('Menu has not been loaded. Call loadMenu() first.');
  }
  return cachedMenu;
}
