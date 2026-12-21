import { useMemo, useState } from 'react';
import { t } from '../i18n';
import { useCatalog } from '../lib/catalog';
import { itemHash, navigate } from '../lib/router';
import { search } from '../lib/search';
import synonyms from '../lib/synonyms.json';
import { KindDot } from './ui';

export function CommandPalette({ onClose }: { onClose: () => void }) {
  const { items, index } = useCatalog();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);

  const results = useMemo(
    () => (query.trim() ? search(index, { q: query }, synonyms) : items).slice(0, 8),
    [query, index, items],
  );
  const current = Math.min(active, Math.max(0, results.length - 1));

  const open = (i: number) => {
    const item = results[i];
    if (!item) return;
    onClose();
    navigate(itemHash(item));
  };

  return (
    <div className="palette-backdrop" onClick={onClose}>
      <div className="palette" role="dialog" aria-label={t.palette.label} onClick={(e) => e.stopPropagation()}>
        <div className="palette-head">
          <span className="search-icon">⌕</span>
          <input
            autoFocus
            type="text"
            value={query}
            placeholder={t.palette.placeholder}
            autoComplete="off"
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
                e.preventDefault();
                if (!results.length) return;
                const step = e.key === 'ArrowDown' ? 1 : -1;
                setActive((current + step + results.length) % results.length);
              } else if (e.key === 'Enter') {
                e.preventDefault();
                open(current);
              }
            }}
          />
          <span className="kbd small">{t.palette.esc}</span>
        </div>
        <div className="palette-list">
          {results.length ? (
            results.map((item, i) => (
              <button
                key={item.id}
                type="button"
                className={`palette-item${i === current ? ' active' : ''}`}
                onMouseEnter={() => setActive(i)}
                onClick={() => open(i)}
              >
                <KindDot kind={item.kind} />
                <span style={{ minWidth: 0 }}>
                  <span className="name">{item.displayName}</span>
                  <span className="meta">{item.kind === 'plugin' ? t.kinds.singular.plugin : item.plugin}</span>
                </span>
                <span className="kind">{t.kinds.singular[item.kind]}</span>
              </button>
            ))
          ) : (
            <div className="palette-empty">{t.palette.empty}</div>
          )}
        </div>
      </div>
    </div>
  );
}
