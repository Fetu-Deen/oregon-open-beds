import { useCallback, useEffect, useState } from 'react';
import type { Dataset } from './types';

export type Load = { status: 'loading' } | { status: 'error' } | { status: 'ready'; data: Dataset };

async function fetchDataset(): Promise<Dataset> {
  const response = await fetch(`${import.meta.env.BASE_URL}data/vacancies.json`, { cache: 'no-cache' });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data = (await response.json()) as Dataset;
  if (!Array.isArray(data.homes) || !data.source?.publishedOn) throw new Error('Unexpected data');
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
