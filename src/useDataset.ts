import { useCallback, useEffect, useState } from 'react';
import type { Dataset, Home } from './types';

export type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dataset };

const GIVE_UP_AFTER = 20_000; // ms. Better to offer "Try again" than to load forever on a weak signal.

/** A half-written record would crash the page, so it counts as a list that didn't load. */
const isHome = (home: Partial<Home> | null) =>
  typeof home?.id === 'string' && typeof home.providerName === 'string' && !!home.supportRatings &&
  (home.availableBeds === null || Number.isInteger(home.availableBeds));

async function fetchDataset(): Promise<Dataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/vacancies.json`, {
    cache: 'no-cache', signal: AbortSignal.timeout(GIVE_UP_AFTER),
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as Dataset;
  const dated = !Number.isNaN(Date.parse(data?.source?.publishedOn)) && !Number.isNaN(Date.parse(data.syncedAt));
  if (!dated || !Array.isArray(data.homes) || data.homes.length === 0 || !data.homes.every(isHome)) throw new Error('Unexpected data');
  return data;
}

/** Loads the JSON the pipeline wrote. Call the second value to try again. */
export function useDataset(): [Load, () => void] {
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  const start = useCallback(() => {
    setLoad({ status: 'loading' });
    fetchDataset().then(
      (data) => setLoad({ status: 'ready', data }),
      () => setLoad({ status: 'error' }),
    );
  }, []);
  useEffect(start, [start]);
  return [load, start];
}
