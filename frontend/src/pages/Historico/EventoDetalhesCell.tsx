import { formatEventoDetalhes, getEventoDetalheEntries } from "../../utils/eventoLabels";

interface EventoDetalhesCellProps {
  detalhes: Record<string, unknown> | null | undefined;
  expanded?: boolean;
  onToggle: () => void;
}

export default function EventoDetalhesCell({
  detalhes,
  expanded = false,
  onToggle,
}: EventoDetalhesCellProps) {
  const entries = getEventoDetalheEntries(detalhes);

  if (entries.length === 0) {
    return <span className="historico-detalhes-empty">—</span>;
  }

  return (
    <div className="historico-detalhes-cell">
      {expanded ? (
        <dl className="historico-detalhes">
          {entries.map((entry) => (
            <div key={entry.key} className="historico-detalhe-item">
              <dt>{entry.label}</dt>
              <dd title={entry.value}>{entry.value}</dd>
            </div>
          ))}
        </dl>
      ) : (
        <p className="historico-detalhes-resumo">{formatEventoDetalhes(detalhes)}</p>
      )}
      <button
        type="button"
        className="historico-detalhes-toggle"
        aria-expanded={expanded}
        onClick={onToggle}
      >
        {expanded ? "Ocultar detalhes" : "Ver detalhes"}
      </button>
    </div>
  );
}
