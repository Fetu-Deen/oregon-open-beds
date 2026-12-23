import { expect, test, type Page } from '@playwright/test';
import type { Dataset, Home } from '../../src/types';
import { DATASET, HOMES, home } from './sample';

const open = async (page: Page, { path = '/', data = DATASET as unknown } = {}) => {
  await page.route('**/data/vacancies.json', (route) => route.fulfill({ json: data }));
  await page.goto(path);
  await expect(page.locator('.card').first()).toBeVisible();
};
const count = (page: Page) => page.locator('.count');
const box = (page: Page) => page.locator('.filters').getByRole('searchbox');
const tab = (page: Page, name: string) => page.getByRole('group', { name: 'Type of home' }).getByRole('button', { name });
const names = (page: Page) => page.locator('.card h3').allInnerTexts();

test.beforeEach(({ page }) => {
  page.on('pageerror', (error) => { throw error; });
});

test.describe('home page', () => {
  test('shows the right totals and keeps the dates apart', async ({ page }) => {
    const problems: string[] = [];
    page.on('console', (message) => message.type() === 'error' && problems.push(message.text()));
    page.on('response', (response) => response.status() >= 400 && problems.push(response.url()));
    await open(page);
    await expect(page.locator('.total')).toContainText('11');
    await expect(page.locator('.dates')).toHaveText('State list: Dec 11, 2026Last synced: Dec 21, 2026');
    await expect(page.locator('.board li')).toHaveText([/^4Multnomah.*2 homes with room/, /^4Clackamas/, /^2Washington/, /^1Other counties/]);
    await expect(page.locator('.types .beds')).toHaveText(['11 open beds', '7 open beds', '7+ open beds']);
    await expect(count(page)).toHaveText('11 open beds in 5 homes.');
    await expect(page.locator('.card').first()).toContainText('Reported Dec 9, 2026');
    expect(problems).toEqual([]);
  });

  test('loads nothing from other companies', async ({ page }) => {
    const outside: string[] = [];
    page.on('request', (request) => new URL(request.url()).hostname !== 'localhost' && outside.push(request.url()));
    await open(page);
    await page.evaluate(() => document.fonts.ready);
    expect(outside).toEqual([]);
  });

  test('does not jump when the list arrives late', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.route('**/data/vacancies.json', async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 500));
      await route.fulfill({ json: { ...DATASET, homes: [...HOMES, home({ availableBeds: 300 })] } }); // three digits, like the real total
    });
    await page.goto('/');
    const form = page.getByRole('search', { name: 'Quick search' });
    await page.evaluate(() => document.fonts.ready);
    const before = await form.boundingBox();
    await expect(page.locator('.card').first()).toBeVisible();
    expect(Math.abs((await form.boundingBox())!.y - before!.y)).toBeLessThan(3);
  });
});

test.describe('types of homes', () => {
  test('each type shows only its own homes and totals', async ({ page }) => {
    await open(page);
    await tab(page, 'Adult foster homes').click();
    await expect(count(page)).toHaveText('7 open beds in 2 homes.');
    await expect(page.locator('.total')).toContainText('7open bedsAdult foster homes');
    expect((await names(page)).sort()).toEqual(['Foster Elm', 'Foster Oak']);
    await tab(page, 'Supported living').click();
    await expect(count(page)).toHaveText('At least 7 open beds in 2 homes. 1 home didn’t say how many.');
    await expect(tab(page, 'Supported living')).toHaveAttribute('aria-pressed', 'true');
    await expect(tab(page, 'Adult foster homes')).toHaveAttribute('aria-pressed', 'false');
  });

  test('switching keeps the search, but drops what the new type does not have', async ({ page }) => {
    await open(page);
    await box(page).fill('Gresham');
    await tab(page, 'Adult foster homes').click();
    await expect(box(page)).toHaveValue('Gresham');
    expect(await names(page)).toEqual(['Foster Oak']);

    await page.getByRole('button', { name: 'Reset filters' }).click();
    await tab(page, '24-hour group homes').click();
    await page.getByLabel('Language').selectOption('Amharic');
    await page.getByLabel('County').selectOption('hood-river');
    await tab(page, 'Adult foster homes').click();
    await expect(count(page)).toHaveText('7 open beds in 2 homes.');
    await expect(page.locator('.chip')).toHaveCount(0);
    expect(new URL(page.url()).hash).toBe('');
    await tab(page, '24-hour group homes').click(); // and they don't come back
    await expect(count(page)).toHaveText('11 open beds in 5 homes.');
  });

  test('a type card shows as many beds as it promises', async ({ page }) => {
    await open(page);
    await box(page).fill('faith');
    await page.locator('.types button').nth(1).click();
    await expect(count(page)).toHaveText('7 open beds in 2 homes.');
  });
});

test.describe('search and filters', () => {
  test('the two search boxes stay in step', async ({ page }) => {
    await open(page);
    await page.locator('.board').getByRole('searchbox').fill('faith llc');
    await page.locator('.board').getByRole('button', { name: 'Search' }).click();
    await expect(box(page)).toHaveValue('faith llc');
    expect(await names(page)).toEqual(['Faith, LLC - Oak']);
    await box(page).fill('');
    await expect(count(page)).toHaveText('11 open beds in 5 homes.');
  });

  test('filters combine, clear one at a time, and reset', async ({ page }) => {
    await open(page);
    await page.getByLabel('County').selectOption('multnomah');
    await expect(count(page)).toHaveText('4 open beds in 2 homes.');
    await page.getByLabel('Home for').selectOption('F');
    await page.getByLabel('Experience with').selectOption('behavior');
    await page.getByLabel('Language').selectOption('Amharic');
    await page.getByLabel('Fully accessible homes only').check();
    await expect(count(page)).toHaveText('3 open beds in 1 home.');
    await expect(page.locator('.chip')).toHaveCount(5);
    await page.getByRole('button', { name: 'Remove filter: Behavior' }).click();
    await expect(page.locator('.chip')).toHaveCount(4);
    await expect(page.getByLabel('Language')).toHaveValue('Amharic');
    await page.getByRole('button', { name: 'Reset filters' }).click();
    await expect(page.locator('.chip')).toHaveCount(0);
    await expect(count(page)).toHaveText('11 open beds in 5 homes.');
  });

  test('sorting keeps every home', async ({ page }) => {
    await open(page);
    const before = (await names(page)).sort();
    await page.getByLabel('Sort by').selectOption('beds');
    expect((await names(page))[0]).toBe('Clackamas One');
    expect((await names(page)).sort()).toEqual(before);
  });

  test('nothing found: says so and offers a way back', async ({ page }) => {
    await open(page);
    await box(page).fill('zzz');
    await expect(count(page)).toHaveText('No homes match.');
    await page.getByRole('button', { name: 'Clear search and filters' }).click();
    await expect(page.locator('.card')).toHaveCount(5);
  });

  test('"See all homes" really shows all homes', async ({ page }) => {
    await open(page);
    await box(page).fill('faith');
    await page.getByRole('button', { name: 'See all homes' }).click();
    await expect(page.locator('.card')).toHaveCount(5);
  });

  test('county links work, and unknown ones are ignored', async ({ page }) => {
    await open(page, { path: '/#Hood%20River' });
    expect(await names(page)).toEqual(['River House']);
    await page.evaluate(() => { window.location.hash = '#nowhere'; });
    await expect(page.locator('.card')).toHaveCount(5);
  });

  test('"Show more" adds the rest, and the keyboard lands on the first new home', async ({ page }) => {
    const many = Array.from({ length: 25 }, (_, index) => home({ providerName: `Home ${String(index + 1).padStart(2, '0')}` }));
    await open(page, { data: { ...DATASET, homes: many } });
    await expect(page.locator('.card')).toHaveCount(20);
    await page.getByRole('button', { name: /^Show 5 more/ }).press('Enter');
    await expect(page.locator('.card')).toHaveCount(25);
    await expect(page.getByRole('button', { name: 'View details: Home 21' })).toBeFocused();
  });
});

test.describe('home details', () => {
  test('opens, closes with Escape, and returns to the same card', async ({ page }) => {
    await open(page);
    const button = page.getByRole('button', { name: 'View details: River House' });
    await expect(page.locator('.card', { hasText: 'River House' }).getByText('New')).toBeVisible();
    await button.press('Enter');
    const dialog = page.getByRole('dialog', { name: 'River House' });
    await expect(dialog).toContainText('Hood River County');
    await expect(dialog).toContainText('Licensed for 3 beds');
    await expect(dialog.locator('dl div').filter({ hasText: 'Medical' })).toHaveText('MedicalUnder 2 years');
    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(button).toBeFocused();
  });

  test('says what is missing, and never prints null or undefined', async ({ page }) => {
    await open(page);
    await tab(page, 'Supported living').click();
    await page.getByRole('button', { name: 'View details: Open Living' }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog.locator('dl div').filter({ hasText: 'Languages' })).toHaveText('LanguagesRomanian');
    await expect(dialog.locator('dl div').filter({ hasText: 'Nurse' })).toHaveText('Nurse on staffNot reported');
    await expect(dialog).toContainText('No report date');
    expect(await page.locator('body').innerText()).not.toMatch(/undefined|null|NaN|Invalid Date/);
  });

  test('a click outside closes it, but selecting text does not', async ({ page }) => {
    await open(page);
    await page.locator('.card button').first().click();
    const dialog = page.getByRole('dialog');
    const title = (await dialog.getByRole('heading', { level: 2 }).boundingBox())!;
    await page.mouse.move(title.x + 20, title.y + 10);
    await page.mouse.down();
    await page.mouse.move(20, 300, { steps: 4 });
    await page.mouse.up();
    await expect(dialog).toBeVisible();
    await page.mouse.click(20, 300);
    await expect(dialog).toBeHidden();
  });
});

test.describe('when the list is unavailable', () => {
  const broken = { ...DATASET, homes: [...HOMES, { id: 'half', providerName: 'Half' }] };
  for (const [what, answer] of Object.entries({
    'the server has an error': { status: 500, body: 'error' },
    'the file is cut off': { body: JSON.stringify(DATASET).slice(0, 500) },
    'a web page comes back instead': { contentType: 'text/html', body: '<!DOCTYPE html>' },
    'the list is empty': { json: { ...DATASET, homes: [] } },
    'a record is half written': { json: broken },
    'the date is unreadable': { json: { ...DATASET, source: { ...DATASET.source, publishedOn: 'soon' } } },
  })) {
    test(`${what}: explains, shows no numbers, and can try again`, async ({ page }) => {
      let good = false;
      await page.route('**/data/vacancies.json', (route) => route.fulfill(good ? { json: DATASET } : answer));
      await page.goto('/');
      await expect(page.getByRole('alert')).toContainText('The list didn’t load.');
      await expect(page.locator('.total b')).toHaveText('–');
      await expect(page.locator('.board li')).toHaveCount(0);
      good = true;
      await page.getByRole('button', { name: 'Try again' }).click();
      await expect(count(page)).toHaveText('11 open beds in 5 homes.');
    });
  }
});

for (const width of [320, 375, 390, 430, 768, 1024, 1440]) {
  test(`fits a ${width}px screen`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await open(page);
    await page.evaluate(() => document.fonts.ready);

    const misfits = () => page.evaluate(() => {
      const wide = document.documentElement.clientWidth;
      const seen = [...document.querySelectorAll<HTMLElement>('body *')].filter((element) => element.checkVisibility({ visibilityProperty: true }));
      const name = (element: HTMLElement) => `${element.tagName}.${element.className} ${element.innerText.slice(0, 30)}`;
      const outside = seen.filter((element) => element.getBoundingClientRect().right > wide + 1);
      const controls = seen.filter((element) => element.matches('button, select, a.solid, input[type=search]'));
      // The text must stay inside the padding, not only inside the edge.
      const cramped = controls.filter((element) => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return element.matches('.solid, .outline, .tabs button') && range.getBoundingClientRect().right > element.getBoundingClientRect().right - 3;
      });
      const small = controls.filter((element) => element.getBoundingClientRect().height < 44);
      return { page: document.documentElement.scrollWidth - wide, outside: outside.map(name), cramped: cramped.map(name), small: small.map(name) };
    });
    const fine = { page: 0, outside: [], cramped: [], small: [] };
    expect(await misfits()).toEqual(fine);

    const filters = page.getByRole('button', { name: /^Filters/ });
    if (width <= 900) {
      await expect(page.getByLabel('County')).toBeHidden();
      await filters.click();
      await page.getByLabel('County').selectOption('washington');
      expect(await misfits()).toEqual(fine);
      await page.getByRole('button', { name: 'Show 1 home' }).click();
      await expect(page.getByLabel('County')).toBeHidden();
      await expect(filters).toContainText('1');
    } else {
      await expect(filters).toBeHidden();
      await page.getByLabel('County').selectOption('washington');
    }
    await expect(count(page)).toHaveText('2 open beds in 1 home.');

    await page.locator('.card button').first().click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((element) => element.scrollWidth - element.clientWidth)).toBe(0);
  });
}

test('the published list: every total on the page matches a separate count', async ({ page, request }) => {
  const { homes } = (await (await request.get('/data/vacancies.json')).json()) as Dataset;
  await page.goto('/');
  for (const [category, label] of [['adult-24-hour', '24-hour group homes'], ['adult-foster-home', 'Adult foster homes'], ['supported-living', 'Supported living']] as const) {
    // Counted here from scratch, on purpose, without the site's own functions.
    const counties = new Map<string, Home[]>();
    let beds = 0, listed = 0, silent = 0;
    for (const one of homes) {
      if (one.category !== category || one.availableBeds === 0) continue;
      listed += 1;
      beds += one.availableBeds ?? 0;
      if (one.availableBeds === null) silent += 1;
      counties.set(one.county ?? '', [...(counties.get(one.county ?? '') ?? []), one]);
    }
    await tab(page, label).click();
    await expect(count(page)).toContainText(new RegExp(`(^| )${beds} open beds? in ${listed} homes?\\.`));
    await expect(page.locator('.total b')).toHaveText(`${beds}${silent ? '+' : ''}`);

    const rows = await page.locator('.board li .tile').allInnerTexts();
    expect(rows.reduce((sum, text) => sum + (parseInt(text, 10) || 0), 0)).toBe(beds);

    for (const [county, here] of counties) {
      if (!county) continue;
      const known = here.reduce((sum, one) => sum + (one.availableBeds ?? 0), 0);
      const blank = here.filter((one) => one.availableBeds === null).length;
      const text = blank === here.length ? 'Ask' : `${known}${blank ? '+' : ''}`;
      await expect(page.getByLabel('County').locator('option', { hasText: `${county} (` })).toHaveText(`${county} (${text})`);
    }
  }
});
