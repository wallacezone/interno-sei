// Ambiente reale: la versione pubblica. Salva solo nel browser e non registra niente di quello che fa chi gioca.
const niente = () => {};
export const N = { disponibile: () => false, collegata: () => false, collega: async () => {}, salva: niente, dimentica: niente };
export const Diario = null;
