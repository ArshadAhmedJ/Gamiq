export default function PageHeader({ title, sub, actions }) {
  return (
    <header className="pagehead">
      <div className="stack gap-4" style={{ minWidth: 0 }}>
        <h1 className="t-page">{title}</h1>
        {sub && <p className="t-meta">{sub}</p>}
      </div>
      {actions && <div className="row gap-8 wrap">{actions}</div>}
    </header>
  );
}
