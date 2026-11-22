// Adult-facing strings only (the child UI has no text). Language: navigator.language (ru or en); ?lang=ru|en overrides.
const S = {
  en: {
    gateTitle: 'Parents only', gateQ: 'To exit, solve:', wrong: 'Not quite. Here is a new one.', tooMany: 'Back to play',
    panelTitle: 'Parent settings', back: 'Back to play', volume: 'Volume', mute: 'Mute', auto: 'Change scenes automatically',
    fsOn: 'Enter fullscreen', fsOff: 'Leave fullscreen', exit: 'Unlock & exit', removeOwner: 'Remove kiosk (device owner)',
    removeOwnerAsk: 'Remove device-owner mode? Full kiosk lock will stop working until you set it up again.', ownerRemoved: 'Device owner removed',
    close: 'Close', del: 'Delete', ok: 'Check', lockHint: 'Parents: hold for 3 seconds',
    hubPlay: 'Play', hubLearn: 'Tasks', hubHome: 'Home', hubBack: 'Back', hubReplay: 'Hear it again',
    moreQ: 'Again?', moreYes: 'Yes', moreLater: 'Later',
    restQ: 'Let’s take a little rest.', restHome: 'Home', restMore: 'One more',
    voiceOff: 'Turn off the voice', labels: 'Show word labels', photos: 'Realistic pictures',
    session: 'Rest reminder (minutes)', sessionOff: 'Off', resetLearn: 'Reset task progress',
    progressReset: 'Task progress reset',
  },
  ru: {
    gateTitle: 'Только для взрослых', gateQ: 'Чтобы выйти, решите:', wrong: 'Неверно. Вот новый пример.', tooMany: 'Возвращаемся к игре',
    panelTitle: 'Настройки для родителей', back: 'Вернуться к игре', volume: 'Громкость', mute: 'Без звука', auto: 'Менять сцены автоматически',
    fsOn: 'Полный экран', fsOff: 'Выйти из полного экрана', exit: 'Разблокировать и выйти', removeOwner: 'Снять режим киоска (владелец устройства)',
    removeOwnerAsk: 'Снять режим владельца устройства? Полная блокировка перестанет работать, пока вы не настроите её заново.', ownerRemoved: 'Владелец устройства снят',
    close: 'Закрыть', del: 'Удалить', ok: 'Проверить', lockHint: 'Для взрослых: удерживайте 3 секунды',
    hubPlay: 'Играй', hubLearn: 'Задачки', hubHome: 'Домой', hubBack: 'Назад', hubReplay: 'Ещё раз',
    moreQ: 'Ещё?', moreYes: 'Да', moreLater: 'Потом',
    restQ: 'Давай немного отдохнём.', restHome: 'Домой', restMore: 'Ещё одну',
    voiceOff: 'Выключить голос', labels: 'Подписи словами', photos: 'Реалистичные картинки',
    session: 'Напомнить отдохнуть (минуты)', sessionOff: 'Выкл.', resetLearn: 'Сбросить прогресс задачек',
    progressReset: 'Прогресс задачек сброшен',
  },
};
const q = new URLSearchParams(location.search).get('lang');
export const LANG = (q || navigator.language || 'en').toLowerCase().startsWith('ru') ? 'ru' : 'en';
export const t = (k) => S[LANG][k] ?? S.en[k] ?? k;
export function applyI18n(root = document) {
  document.documentElement.lang = LANG;
  root.querySelectorAll('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll('[data-i18n-label]').forEach((el) => { el.setAttribute('aria-label', t(el.dataset.i18nLabel)); });
}
