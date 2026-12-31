export type SaveState = 'saving' | 'saved' | 'error';

export const SAVE_LABELS: { [state in SaveState]: string } = {
  saving: 'Salvando…',
  saved: 'Salvo.',
  error: 'Não foi possível salvar. Continue digitando para tentar de novo.'
};
