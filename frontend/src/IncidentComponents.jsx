export const incidentStatuses = [
  ['pendiente', 'Pendiente'],
  ['en_tramite', 'En trámite'],
  ['resuelta', 'Resuelta'],
];

export const categoryLabels = {
  electricidad: 'Electricidad',
  fontaneria: 'Fontanería',
  cerrajeria: 'Cerrajería',
  ascensor: 'Ascensor',
  limpieza: 'Limpieza',
  zonas_comunes: 'Zonas comunes',
  seguridad: 'Seguridad',
  otros: 'Otros',
};

export function IncidentStatus({ status }) {
  return (
    <span className={`incident-badge incident-badge--${status}`}>
      {incidentStatuses.find(([value]) => value === status)?.[1] || status}
    </span>
  );
}

export function IncidentFilters({
  open,
  onToggle,
  status,
  onStatusChange,
  category,
  onCategoryChange,
  categories,
}) {
  return open ? (
    <div className="incident-filter-panel" id="incident-filter-panel">
      <button
        type="button"
        className="incident-filter-heading"
        onClick={onToggle}
        aria-expanded="true"
        aria-controls="incident-filter-panel"
      >
        Filtrar incidencias
      </button>
      <span className="incident-filter-label">Estado</span>
      <div className="incident-status-filters" aria-label="Filtrar por estado">
        {[['todas', 'Todos'], ...incidentStatuses].map(([value, label]) => (
          <button
            key={value}
            type="button"
            aria-pressed={status === value}
            onClick={() => onStatusChange(value)}
          >
            {label}
          </button>
        ))}
      </div>
      <label className="incident-category-filter">
        Categoría
        <select value={category} onChange={(event) => onCategoryChange(event.target.value)}>
          <option value="todas">Todas</option>
          {categories.map((value) => (
            <option key={value} value={value}>
              {categoryLabels[value] || value}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="incident-link"
        onClick={() => {
          onStatusChange('todas');
          onCategoryChange('todas');
        }}
      >
        Limpiar filtros
      </button>
    </div>
  ) : (
    <button
      type="button"
      className="incident-filter-toggle"
      onClick={onToggle}
      aria-expanded="false"
    >
      <strong>Filtrar incidencias</strong>
      <span>Estado y categoría</span>
    </button>
  );
}

export function IncidentCard({ item, onOpen, children }) {
  const date = new Date(item.createdAt).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return (
    <article className="incident-card">
      <button type="button" className="incident-card-open" onClick={() => onOpen(item)}>
        {item.title}
      </button>
      <div className="incident-card-heading">
        <span>{categoryLabels[item.category] || item.category}</span>
        <IncidentStatus status={item.status} />
      </div>
      <p className="incident-card-date">Comunicada el {date}</p>
      <p className="incident-card-author">
        {item.author.name}
        {item.author.dwelling ? ` · ${item.author.dwelling}` : ''}
      </p>
      {children}
    </article>
  );
}
