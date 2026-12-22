import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, ArrowUpDown } from 'lucide-react';
import { Empty, ErrorState, Skeleton, cx } from './ui.jsx';

/**
 * Sortable table.
 * columns: [{ key, header, render?(row), value?(row) (sort key), align?: 'r', width?, mono?, num? }]
 * Sorting is by `value(row)` or `row[key]`. The caller filters rows before passing them in.
 */
export default function DataTable({ columns, rows, rowKey, caption, loading, error, onRetry, empty, onRowClick, selectedKey, initialSort, dense, limit }) {
  const [sort, setSort] = useState(initialSort || null);
  const [shown, setShown] = useState(limit || Infinity);

  const sorted = useMemo(() => {
    if (!sort) return rows;
    const col = columns.find((c) => c.key === sort.key);
    const val = (r) => (col?.value ? col.value(r) : r[sort.key]);
    return [...rows].sort((a, b) => {
      const x = val(a), y = val(b);
      const d = typeof x === 'number' && typeof y === 'number' ? x - y : String(x ?? '').localeCompare(String(y ?? ''), undefined, { numeric: true });
      return sort.dir === 'asc' ? d : -d;
    });
  }, [rows, sort, columns]);

  const toggle = (key) => setSort((s) => (s?.key === key ? (s.dir === 'asc' ? { key, dir: 'desc' } : null) : { key, dir: 'asc' }));

  if (loading && !rows.length) {
    return <div className="table-skel">{[0, 1, 2, 3, 4].map((i) => <Skeleton key={i} h={32} />)}</div>;
  }
  if (error && !rows.length) return <ErrorState error={error} onRetry={onRetry} />;
  if (!rows.length) return empty || <Empty title="Nothing to show" />;

  return (
    <div className="table-wrap">
      <table className={cx('table', dense && 'dense')}>
        {caption && <caption className="sr-only">{caption}</caption>}
        <thead>
          <tr>
            {columns.map((c) => {
              const on = sort?.key === c.key;
              const Ic = !on ? ArrowUpDown : sort.dir === 'asc' ? ArrowUp : ArrowDown;
              return (
                <th key={c.key} className={cx(c.align === 'r' && 'r')} style={c.width ? { width: c.width } : undefined}
                  aria-sort={on ? (sort.dir === 'asc' ? 'ascending' : 'descending') : c.sortable === false ? undefined : 'none'}>
                  {c.sortable === false ? c.header : (
                    <button type="button" className={cx('th-btn', on && 'on')} onClick={() => toggle(c.key)}>
                      {c.header}<Ic size={11} aria-hidden="true" />
                    </button>
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {sorted.slice(0, shown).map((r) => {
            const k = rowKey(r);
            return (
              <tr key={k} className={cx(onRowClick && 'click', selectedKey === k && 'sel')} aria-selected={selectedKey === k || undefined}
                onClick={onRowClick ? () => onRowClick(r) : undefined}>
                {columns.map((c, i) => {
                  const content = c.render ? c.render(r) : r[c.key];
                  return (
                    <td key={c.key} className={cx(c.align === 'r' && 'r', (c.num || c.align === 'r') && 'num', c.mono && 'mono')}>
                      {onRowClick && i === 0 ? (
                        <button type="button" className="row-btn">{content}</button>
                      ) : content}
                    </td>
                  );
                })}
              </tr>
            );
          })}
        </tbody>
      </table>
      {sorted.length > shown && (
        <div className="table-more">
          <span className="subtle num">Showing {shown} of {sorted.length}</span>
          <button type="button" className="btn sm" onClick={() => setShown(shown + (limit || 25))}>Show more</button>
        </div>
      )}
    </div>
  );
}
