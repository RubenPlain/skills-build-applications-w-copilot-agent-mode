import { useEffect, useState, type ReactNode } from 'react';
import { getJson } from '../api/client.js';

type Props<T> = {
  title: string;
  description: string;
  path: string;
  dataKey: string;
  emptyMessage: string;
  renderItem: (item: T) => ReactNode;
};

export function CapabilityCard<T>({
  title,
  description,
  path,
  dataKey,
  emptyMessage,
  renderItem,
}: Props<T>) {
  const [items, setItems] = useState<T[]>();
  const [error, setError] = useState<string>();

  useEffect(() => {
    let active = true;
    getJson<Record<string, T[]>>(path)
      .then((response) => {
        const result = response[dataKey];
        if (!Array.isArray(result)) {
          throw new Error(`Unexpected response for ${title.toLowerCase()}.`);
        }
        if (active) setItems(result);
      })
      .catch((cause: unknown) => {
        if (active) {
          const reason = cause instanceof Error ? cause.message : 'Please try again.';
          setError(`Unable to load ${title.toLowerCase()}: ${reason}`);
        }
      });

    return () => {
      active = false;
    };
  }, [dataKey, path, title]);

  return (
    <section className="card h-100">
      <div className="card-body">
        <h2 className="h4">{title}</h2>
        <p>{description}</p>
        {error ? (
          <p role="alert">{error}</p>
        ) : items === undefined ? (
          <p role="status">Loading {title.toLowerCase()}...</p>
        ) : items.length === 0 ? (
          <p>{emptyMessage}</p>
        ) : (
          <ul>
            {items.map((item, index) => <li key={index}>{renderItem(item)}</li>)}
          </ul>
        )}
      </div>
    </section>
  );
}
