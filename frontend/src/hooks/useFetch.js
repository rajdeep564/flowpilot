import { useCallback, useEffect, useRef, useState } from 'react';
import { getErrorMessage } from '@/utils/errors';

// Loads data when the page opens or `key` changes. `reload` loads it again
// without hiding what is already on screen.
export function useFetch(fetchData, key) {
  const [state, setState] = useState({ data: null, error: '', isLoading: true });
  const latestRequest = useRef(0);
  const fetchRef = useRef(fetchData);

  useEffect(() => {
    fetchRef.current = fetchData;
  });

  const reload = useCallback(async () => {
    latestRequest.current += 1;
    const request = latestRequest.current;
    // Ignores an old reply that arrives after a newer request.
    const update = (next) => request === latestRequest.current && setState(next);
    try {
      const data = await fetchRef.current();
      update({ data, error: '', isLoading: false });
    } catch (err) {
      update((current) => ({ ...current, error: getErrorMessage(err), isLoading: false }));
    }
  }, []);

  useEffect(() => {
    reload();
    return () => {
      latestRequest.current += 1;
    };
  }, [key, reload]);

  return { ...state, reload };
}
