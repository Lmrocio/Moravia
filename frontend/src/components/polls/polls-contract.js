export const POLL_PRIVACY =
  'Registramos que tu vivienda ha participado para evitar respuestas duplicadas. La opción elegida se guarda por separado de ese registro. Esta separación reduce la vinculación directa, pero no garantiza anonimato absoluto.';

export function parsePoll(value, communityId) {
  const poll = value?.poll ?? value;
  if (
    !poll ||
    typeof poll.id !== 'string' ||
    !poll.id ||
    typeof poll.question !== 'string' ||
    !poll.question.trim() ||
    !['open', 'closed'].includes(poll.status) ||
    ![true, false, null].includes(poll.hasParticipated) ||
    !poll.createdAt ||
    Number.isNaN(Date.parse(poll.createdAt)) ||
    !Array.isArray(poll.options) ||
    poll.options.length < 2 ||
    poll.options.length > 10 ||
    poll.options.some(
      (option) =>
        typeof option.id !== 'string' ||
        !option.id ||
        typeof option.label !== 'string' ||
        !option.label.trim(),
    ) ||
    new Set(poll.options.map((option) => option.id)).size !== poll.options.length ||
    (poll.communityId != null && String(poll.communityId) !== String(communityId))
  ) {
    throw new Error('Respuesta de consulta no válida');
  }
  let results = null;
  if (poll.status === 'closed') {
    if (
      !Array.isArray(poll.results) ||
      poll.results.length !== poll.options.length ||
      poll.options.some(
        (option) =>
          !poll.results.some(
            (result) =>
              result.id === option.id && Number.isSafeInteger(result.count) && result.count >= 0,
          ),
      )
    ) {
      throw new Error('Resultados de consulta no válidos');
    }
    results = poll.options.map((option) => ({
      ...option,
      count: poll.results.find((result) => result.id === option.id).count,
    }));
  }
  return {
    ...poll,
    title: poll.question,
    results,
    totalVotes: results ? results.reduce((sum, option) => sum + option.count, 0) : null,
  };
}
