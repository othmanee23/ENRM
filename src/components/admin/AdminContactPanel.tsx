'use client';

import { useCallback, useEffect, useState } from 'react';
import { RefreshCw } from 'lucide-react';

type Submission = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  created_at: string;
  read_at: string | null;
};

const dateFormat = new Intl.DateTimeFormat('fr-MA', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Africa/Casablanca',
});

export function AdminContactPanel() {
  const [active, setActive] = useState(false);
  const [page, setPage] = useState(1);
  const [rows, setRows] = useState<Submission[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState<string | null>(null);

  useEffect(() => {
    const sync = () => setActive(window.location.hash.slice(1).split('?')[0] === 'contact');
    sync();
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);

  const refresh = useCallback(
    async (signal?: AbortSignal) => {
      setLoading(true);
      try {
        const response = await fetch(`/api/admin/contact?page=${page}`, {
          cache: 'no-store',
          signal,
        });
        if (!response.ok) throw new Error('Boîte de réception indisponible. Réessayez.');
        const data = (await response.json()) as { submissions: Submission[]; total: number };
        setRows(data.submissions);
        setTotal(data.total);
        setError('');
      } catch (cause) {
        if (!signal?.aborted)
          setError(cause instanceof Error ? cause.message : 'Chargement impossible.');
      } finally {
        if (!signal?.aborted) setLoading(false);
      }
    },
    [page],
  );

  useEffect(() => {
    if (!active) return;
    const controller = new AbortController();
    void refresh(controller.signal);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh(controller.signal);
    }, 30000);
    const onFocus = () => void refresh(controller.signal);
    window.addEventListener('focus', onFocus);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      window.removeEventListener('focus', onFocus);
    };
  }, [active, refresh]);

  async function setRead(row: Submission) {
    try {
      const response = await fetch('/api/admin/contact', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: row.id, read: !row.read_at }),
      });
      if (!response.ok) throw new Error();
      const updated = (await response.json()) as Pick<Submission, 'id' | 'read_at'>;
      setRows((current) =>
        current.map((item) =>
          item.id === updated.id ? { ...item, read_at: updated.read_at } : item,
        ),
      );
      setError('');
    } catch {
      setError('Impossible de modifier le statut. Réessayez.');
    }
  }

  if (!active) return null;
  const pages = Math.max(1, Math.ceil(total / 25));
  return (
    <main>
      <div className="page-heading">
        <div>
          <p className="eyebrow">VOTRE ACTIVITÉ</p>
          <h1>Messages de contact</h1>
          <p>Les demandes envoyées depuis le formulaire du site.</p>
        </div>
        <div className="actions">
          <button className="btn" type="button" onClick={() => void refresh()} disabled={loading}>
            <RefreshCw aria-hidden="true" /> Actualiser
          </button>
        </div>
      </div>
      <section className="panel" aria-label="Messages reçus">
        {error && (
          <p role="alert" className="settings-body">
            {error}
          </p>
        )}
        {loading && !rows.length && (
          <p role="status" className="settings-body">
            Chargement des messages…
          </p>
        )}
        {!loading && !error && !rows.length && (
          <div className="empty-state">
            <h3>Aucun message</h3>
            <p>Les nouvelles demandes apparaîtront ici.</p>
          </div>
        )}
        {rows.map((row) => (
          <article className="contact-inbox-item" key={row.id}>
            <button
              type="button"
              className="contact-inbox-toggle"
              aria-expanded={expanded === row.id}
              onClick={() => setExpanded(expanded === row.id ? null : row.id)}
            >
              <span>
                <strong>{row.name}</strong>
                <small>{row.email}</small>
              </span>
              <span>
                <span className={`badge ${row.read_at ? '' : 'blue'}`}>
                  {row.read_at ? 'Lu' : 'Non lu'}
                </span>
                <small>{dateFormat.format(new Date(row.created_at))}</small>
              </span>
            </button>
            {expanded === row.id && (
              <div className="contact-inbox-detail">
                <p>
                  <a href={`mailto:${row.email}`}>{row.email}</a>
                  {row.phone && (
                    <>
                      {' '}
                      · <a href={`tel:${row.phone.replace(/[^+\d]/g, '')}`}>{row.phone}</a>
                    </>
                  )}
                </p>
                <p className="contact-inbox-message">{row.message}</p>
                <button className="btn" type="button" onClick={() => void setRead(row)}>
                  {row.read_at ? 'Marquer comme non lu' : 'Marquer comme lu'}
                </button>
              </div>
            )}
          </article>
        ))}
        <div className="table-foot">
          <span>
            {total} message{total === 1 ? '' : 's'}
          </span>
          <div className="pagination">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => {
                setRows([]);
                setExpanded(null);
                setPage(page - 1);
              }}
              aria-label="Page précédente"
            >
              ←
            </button>
            <span>
              {page} / {pages}
            </span>
            <button
              type="button"
              disabled={page >= pages}
              onClick={() => {
                setRows([]);
                setExpanded(null);
                setPage(page + 1);
              }}
              aria-label="Page suivante"
            >
              →
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
