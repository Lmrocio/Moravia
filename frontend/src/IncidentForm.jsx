import { useEffect, useRef, useState } from 'react';
import { motion as Motion, useReducedMotion } from 'motion/react';
import photoIcon from './assets/incidencias/fotografia.svg';
import arrowIcon from './assets/incidencias/desplegar.svg';
import loadingIcon from './assets/incidencias/cargando.svg';
import './incident-form.css';

const categories = [
  ['electricidad', 'Electricidad'],
  ['fontaneria', 'Fontanería'],
  ['cerrajeria', 'Cerrajería'],
  ['ascensor', 'Ascensor'],
  ['limpieza', 'Limpieza'],
  ['zonas_comunes', 'Zonas comunes'],
  ['seguridad', 'Seguridad'],
  ['otros', 'Otros'],
];
const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;
function ExitConfirmation({ onContinue, onDiscard }) {
  const firstButton = useRef(null);
  const lastButton = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    firstButton.current?.focus();
    return () => previous?.focus();
  }, []);
  function handleKey(event) {
    if (event.key === 'Escape') {
      event.preventDefault();
      onContinue();
    }
    if (event.key === 'Tab' && event.shiftKey && document.activeElement === firstButton.current) {
      event.preventDefault();
      lastButton.current?.focus();
    } else if (
      event.key === 'Tab' &&
      !event.shiftKey &&
      document.activeElement === lastButton.current
    ) {
      event.preventDefault();
      firstButton.current?.focus();
    }
  }
  return (
    <div className="incident-modal-backdrop">
      <div
        className="incident-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="incident-exit-title"
        onKeyDown={handleKey}
      >
        <h2 id="incident-exit-title">¿Salir sin enviar la incidencia?</h2>
        <p>
          Si sales ahora, perderás los datos que has introducido y tendrás que empezar de nuevo.
        </p>
        <button ref={firstButton} className="incident-button" type="button" onClick={onContinue}>
          Seguir editando
        </button>
        <button
          ref={lastButton}
          className="incident-button incident-button--danger"
          type="button"
          onClick={onDiscard}
        >
          Descartar incidencia
        </button>
      </div>
    </div>
  );
}

export default function IncidentForm({ onSubmit, onCancel, communityName }) {
  const [values, setValues] = useState({ title: '', category: '', description: '' });
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [photoError, setPhotoError] = useState('');
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const [choosingPhoto, setChoosingPhoto] = useState(false);
  const [confirmExit, setConfirmExit] = useState(false);
  const camera = useRef(null);
  const gallery = useRef(null);
  const reducedMotion = useReducedMotion();
  const sending = busy;

  useEffect(() => {
    if (!photo) {
      setPreview('');
      return undefined;
    }
    const url = URL.createObjectURL(photo);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  function clearPhoto() {
    setPhoto(null);
    setPhotoError('');
    if (camera.current) camera.current.value = '';
    if (gallery.current) gallery.current.value = '';
  }
  function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!allowedTypes.includes(file.type) || file.size > maxImageSize) {
      clearPhoto();
      setPhotoError('Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.');
      return;
    }
    setPhotoError('');
    setPhoto(file);
    setChoosingPhoto(false);
  }
  function update(event) {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: false }));
  }
  async function submit(event) {
    event.preventDefault();
    if (!onSubmit || sending || photoError) return;
    const next = {
      title: values.title.trim().length < 3,
      category: !values.category,
      description: values.description.trim().length < 10,
    };
    setErrors(next);
    if (Object.values(next).some(Boolean)) return;
    setBusy(true);
    setError('');
    setSuccess(false);
    try {
      await onSubmit({
        title: values.title.trim(),
        description: values.description.trim(),
        category: values.category,
        photo,
      });
      setValues({ title: '', category: '', description: '' });
      clearPhoto();
      setSuccess(true);
    } catch (err) {
      setError(
        err.message ||
          'No se ha podido enviar. Tus datos siguen aquí; comprueba tu conexión y vuelve a intentarlo.',
      );
    } finally {
      setBusy(false);
    }
  }
  function requestExit() {
    if (!onCancel) return;
    if (values.title || values.category || values.description || photo) setConfirmExit(true);
    else onCancel();
  }

  return (
    <section className="incident-form-screen" aria-labelledby="incident-title">
      {onCancel && (
        <button type="button" className="incident-text-link" onClick={requestExit}>
          Volver
        </button>
      )}
      <header className="incident-form-intro">
        <h1 id="incident-title">Comunicar incidencia</h1>
        <p>Cuéntanos qué ocurre para que la presidencia de tu comunidad pueda gestionarlo.</p>
      </header>
      {communityName && <p className="incident-community-name">{communityName}</p>}
      <p className="incident-form-note">Todos los campos son obligatorios excepto la fotografía.</p>
      <form className="incident-form" onSubmit={submit} noValidate>
        <label className="incident-field">
          Título de la incidencia
          <input
            name="title"
            value={values.title}
            onChange={update}
            placeholder="Ej. Luz del portal fundida"
            maxLength={100}
            disabled={sending}
            aria-invalid={!!errors.title}
            aria-describedby={errors.title ? 'incident-title-error' : undefined}
          />
        </label>
        {errors.title && (
          <p id="incident-title-error" className="incident-field-error">
            Introduce un título de al menos 3 caracteres.
          </p>
        )}
        <label className="incident-field">
          Categoría
          <span className="incident-select">
            <select
              name="category"
              value={values.category}
              onChange={update}
              disabled={sending}
              aria-invalid={!!errors.category}
              aria-describedby={errors.category ? 'incident-category-error' : undefined}
            >
              <option value="">Selecciona una categoría</option>
              {categories.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <img src={arrowIcon} alt="" />
          </span>
        </label>
        {errors.category && (
          <p id="incident-category-error" className="incident-field-error">
            Selecciona una categoría.
          </p>
        )}
        <label className="incident-field">
          Descripción
          <textarea
            name="description"
            value={values.description}
            onChange={update}
            placeholder="Describe qué ocurre y en qué lugar del edificio se encuentra el problema."
            maxLength={2000}
            rows={4}
            disabled={sending}
            aria-invalid={!!errors.description}
            aria-describedby={errors.description ? 'incident-description-error' : undefined}
          />
        </label>
        {errors.description && (
          <p id="incident-description-error" className="incident-field-error">
            Describe el problema con al menos 10 caracteres.
          </p>
        )}
        <fieldset className="incident-photo" disabled={sending}>
          <legend>Fotografía (opcional)</legend>
          <p>Puedes añadir una fotografía para ayudar a identificar el problema.</p>
          {photo ? (
            <div className="incident-photo-preview">
              {preview ? (
                <img
                  className="incident-photo-thumb"
                  src={preview}
                  alt="Vista previa de la fotografía seleccionada"
                />
              ) : (
                <div className="incident-photo-placeholder">
                  <img src={photoIcon} alt="" />
                </div>
              )}
              <strong>Seleccionada en este dispositivo</strong>
              <span>{photo?.name}</span>
              <div>
                <button
                  type="button"
                  className="incident-text-link"
                  onClick={() => setChoosingPhoto(true)}
                >
                  Sustituir
                </button>{' '}
                ·{' '}
                <button type="button" className="incident-text-link" onClick={clearPhoto}>
                  Eliminar fotografía
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              className="incident-photo-add"
              onClick={() => setChoosingPhoto(!choosingPhoto)}
            >
              <img src={photoIcon} alt="" />
              Añadir fotografía
            </button>
          )}
          {choosingPhoto && (
            <div className="incident-photo-actions">
              <label>
                Usar cámara
                <input
                  ref={camera}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  capture="environment"
                  onChange={choosePhoto}
                />
              </label>
              <label>
                Elegir de la galería
                <input
                  ref={gallery}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={choosePhoto}
                />
              </label>
            </div>
          )}
          {photoError && (
            <p className="incident-field-error" role="alert">
              {photoError}
            </p>
          )}
        </fieldset>
        <p className="incident-form-note">
          Solo tú y la presidencia de tu comunidad podréis consultar esta incidencia y sus mensajes.
        </p>
        {error && (
          <p className="incident-error-banner" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="incident-success-banner" role="status">
            Tu incidencia se ha enviado correctamente.
          </p>
        )}
        {!onSubmit && (
          <p className="incident-form-note">
            El envío de incidencias estará disponible próximamente.
          </p>
        )}
        <button className="incident-button" type="submit" disabled={sending || !onSubmit}>
          {sending && (
            <Motion.span
              className="incident-spinner"
              style={{ transformOrigin: '50% 50%' }}
              initial={{ rotate: 0 }}
              animate={reducedMotion ? { rotate: 0 } : { rotate: [0, 360, 720] }}
              transition={{ duration: 2, times: [0, 0.5, 1], ease: 'linear', repeat: Infinity }}
            >
              <img src={loadingIcon} alt="" />
            </Motion.span>
          )}
          {sending ? 'Enviando incidencia…' : error ? 'Reintentar envío' : 'Enviar incidencia'}
        </button>
        {onCancel && !sending && (
          <button
            type="button"
            className="incident-button incident-button--outline"
            onClick={requestExit}
          >
            Cancelar
          </button>
        )}
        {sending && (
          <span className="incident-sr-only" role="status">
            Enviando los datos y la fotografía. Espera un momento.
          </span>
        )}
      </form>
      {confirmExit && (
        <ExitConfirmation
          onContinue={() => setConfirmExit(false)}
          onDiscard={() => {
            setConfirmExit(false);
            onCancel?.();
          }}
        />
      )}
    </section>
  );
}
