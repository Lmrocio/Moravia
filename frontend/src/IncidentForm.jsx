import { useEffect, useRef, useState } from 'react';
import './incident-form.css';

const categories = ['Fontanería', 'Cerrajería', 'Electricidad', 'Limpieza'];
const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
const maxImageSize = 5 * 1024 * 1024;

export default function IncidentForm({ onSubmit }) {
  const [photo, setPhoto] = useState(null);
  const [preview, setPreview] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const camera = useRef(null);
  const gallery = useRef(null);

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
    if (camera.current) camera.current.value = '';
    if (gallery.current) gallery.current.value = '';
  }

  function choosePhoto(event) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (!allowedTypes.includes(file.type) || file.size > maxImageSize) {
      clearPhoto();
      setError('Selecciona una imagen JPEG, PNG o WebP de hasta 5 MB.');
      return;
    }
    setError('');
    setPhoto(file);
  }

  async function submit(event) {
    event.preventDefault();
    if (!onSubmit || busy) return;
    const form = event.currentTarget;
    const data = new FormData(form);
    setError('');
    setSuccess(false);
    const title = data.get('title').trim();
    const description = data.get('description').trim();
    if (!title || !description) {
      setError('Escribe un título y una descripción.');
      return;
    }
    setBusy(true);
    try {
      await onSubmit({
        title,
        description,
        category: data.get('category'),
        photo,
      });
      form.reset();
      clearPhoto();
      setSuccess(true);
    } catch (err) {
      setError(err.message || 'No se ha podido enviar la incidencia. Inténtalo de nuevo.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="card incident-card" aria-labelledby="incident-title">
      <p className="eyebrow">INCIDENCIAS</p>
      <h2 id="incident-title">Comunicar una incidencia</h2>
      <p className="incident-description">Cuéntanos qué ocurre y añade una foto si lo necesitas.</p>
      <form className="form incident-form" onSubmit={submit}>
        <label>
          Título
          <input name="title" maxLength={100} required disabled={busy} />
        </label>
        <label>
          Descripción
          <textarea name="description" rows="4" maxLength={2000} required disabled={busy} />
        </label>
        <fieldset className="incident-categories" disabled={busy}>
          <legend>Categoría</legend>
          <div className="incident-category-grid">
            {categories.map((category) => (
              <label className="incident-category" key={category}>
                <input type="radio" name="category" value={category} required />
                <span>{category}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <fieldset className="incident-photo" disabled={busy}>
          <legend>Fotografía opcional</legend>
          <p>JPEG, PNG o WebP. Máximo 5 MB.</p>
          <div className="incident-photo-actions">
            <label className="secondary incident-file">
              Usar cámara
              <input
                ref={camera}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                capture="environment"
                onChange={choosePhoto}
              />
            </label>
            <label className="secondary incident-file">
              Elegir de la galería
              <input
                ref={gallery}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={choosePhoto}
              />
            </label>
          </div>
          {photo && preview && (
            <div className="incident-preview">
              <img src={preview} alt="Vista previa de la fotografía seleccionada" />
              <span>{photo.name}</span>
              <button type="button" className="text-button" onClick={clearPhoto}>
                Eliminar fotografía
              </button>
            </div>
          )}
        </fieldset>
        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}
        {success && (
          <p className="notice" role="status">
            Tu incidencia se ha enviado correctamente.
          </p>
        )}
        {!onSubmit && (
          <p className="incident-unavailable">
            El envío de incidencias estará disponible próximamente.
          </p>
        )}
        <button className="primary" type="submit" disabled={busy || !onSubmit}>
          {busy ? 'Enviando incidencia…' : 'Enviar incidencia'}
        </button>
        {busy && (
          <p className="incident-progress" role="status">
            Enviando los datos y la fotografía. Espera un momento.
          </p>
        )}
      </form>
    </section>
  );
}
