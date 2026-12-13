import { useId, useRef, useState } from 'react';
import { FormError } from '../common/Feedback.jsx';

export default function PollForm({ onCreate, onCreated, onCancel }) {
  const id = useId();
  const questionRef = useRef(null);
  const [question, setQuestion] = useState('');
  const [options, setOptions] = useState(['', '']);
  const [closesAt, setClosesAt] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  async function submit(event) {
    event.preventDefault();
    if (sending) return;
    const labels = options.map((option) => option.trim());
    const deadline = closesAt ? new Date(closesAt) : null;
    if (question.trim().length < 5 || question.trim().length > 200) {
      setError('Escribe una pregunta de entre 5 y 200 caracteres.');
      questionRef.current?.focus();
      return;
    }
    if (
      labels.some((label) => !label || label.length > 100) ||
      new Set(labels.map((label) => label.toLocaleLowerCase('es'))).size !== labels.length
    ) {
      setError('Añade entre 2 y 10 opciones diferentes, de hasta 100 caracteres cada una.');
      return;
    }
    if (
      deadline &&
      (Number.isNaN(deadline.getTime()) ||
        deadline <= new Date() ||
        deadline > new Date(Date.now() + 365 * 86400000))
    ) {
      setError('El cierre debe ser una fecha futura dentro del próximo año.');
      return;
    }
    setSending(true);
    setError('');
    try {
      const poll = await onCreate({
        question: question.trim(),
        options: labels,
        ...(deadline && { closesAt: deadline.toISOString() }),
      });
      onCreated(poll);
    } catch (error) {
      setError(
        error.status === 403
          ? 'Solo la presidencia puede publicar consultas.'
          : error.status === 400
            ? 'Revisa la pregunta, las opciones y la fecha de cierre.'
            : 'No se ha podido publicar la consulta. Conservamos el borrador para que puedas reintentar.',
      );
    } finally {
      setSending(false);
    }
  }

  return (
    <section className="polls" aria-labelledby={id + '-heading'}>
      <form className="poll-create" onSubmit={submit} noValidate>
        <h2 id={id + '-heading'}>Crear consulta</h2>
        <p className="poll-info">
          Las consultas son orientativas. Una vez publicada no podrás cambiar la pregunta ni las
          opciones.
        </p>
        <label htmlFor={id + '-question'}>Pregunta</label>
        <textarea
          id={id + '-question'}
          ref={questionRef}
          value={question}
          maxLength={200}
          required
          onChange={(event) => setQuestion(event.target.value)}
          disabled={sending}
          rows={2}
        />
        <fieldset disabled={sending}>
          <legend>Opciones de respuesta</legend>
          {options.map((option, index) => (
            <div className="poll-create-option" key={index}>
              <label htmlFor={id + '-option-' + index}>Opción {index + 1}</label>
              <div>
                <input
                  id={id + '-option-' + index}
                  value={option}
                  maxLength={100}
                  required
                  onChange={(event) =>
                    setOptions((current) =>
                      current.map((value, i) => (i === index ? event.target.value : value)),
                    )
                  }
                />
                {options.length > 2 && (
                  <button
                    className="poll-back"
                    type="button"
                    aria-label={'Eliminar opción ' + (index + 1)}
                    onClick={() =>
                      setOptions((current) => current.filter((_value, i) => i !== index))
                    }
                  >
                    Eliminar
                  </button>
                )}
              </div>
            </div>
          ))}
          {options.length < 10 && (
            <button
              className="poll-back"
              type="button"
              onClick={() => setOptions((current) => [...current, ''])}
            >
              Añadir opción
            </button>
          )}
        </fieldset>
        <label htmlFor={id + '-deadline'}>Fecha de cierre (opcional)</label>
        <input
          id={id + '-deadline'}
          type="datetime-local"
          value={closesAt}
          onChange={(event) => setClosesAt(event.target.value)}
          disabled={sending}
        />
        <p className="poll-muted">
          Usamos tu hora local. Si no indicas fecha, cerrarás la consulta manualmente.
        </p>
        <FormError>{error}</FormError>
        <button className="poll-submit" type="submit" disabled={sending}>
          {sending ? 'Publicando consulta…' : 'Publicar consulta'}
        </button>
        <button className="poll-back" type="button" onClick={onCancel} disabled={sending}>
          Cancelar
        </button>
      </form>
    </section>
  );
}
