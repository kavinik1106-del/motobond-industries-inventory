export default function Select({ label, error, id, children, className = '', ...props }) {
  return (
    <div className={className}>
      {label && <label className="label" htmlFor={id}>{label}</label>}
      <select
        id={id}
        className={`field ${error ? 'border-danger focus:border-danger focus:ring-danger/15' : ''}`}
        aria-invalid={error ? 'true' : undefined}
        aria-describedby={error && id ? `${id}-error` : undefined}
        {...props}
      >
        {children}
      </select>
      {error && <p id={id ? `${id}-error` : undefined} className="mt-1 text-xs font-medium text-danger">{error}</p>}
    </div>
  );
}
