(function (root) {
  'use strict';

  const emojis = ['😀', '😄', '😊', '🙂', '😉', '😍', '🥰', '😎', '🤔', '😅', '😂', '🥲',
    '🙌', '👍', '👌', '👏', '🙏', '💪', '🤝', '👋', '❤️', '💙', '💚', '💛', '🧡', '💜',
    '🌹', '🎉', '✨', '⭐', '✅', '💯', '🍀', '☀️', '🌙', '🔥', '🎁', '🍎', '💊', '🏥'];

  function closeAll(except) {
    root.document.querySelectorAll('[data-emoji-panel]').forEach(panel => {
      if (panel !== except) {
        panel.hidden = true;
        const toggle = root.document.querySelector('[data-emoji-toggle="' + panel.dataset.emojiPanel + '"]');
        if (toggle) toggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  function insert(target, emoji) {
    const start = target.selectionStart ?? target.value.length;
    const end = target.selectionEnd ?? start;
    target.value = target.value.slice(0, start) + emoji + target.value.slice(end);
    target.selectionStart = target.selectionEnd = start + emoji.length;
    target.focus();
    target.dispatchEvent(new Event('input', { bubbles: true }));
  }

  root.document.addEventListener('click', event => {
    const toggle = event.target.closest('[data-emoji-toggle]');
    if (toggle) {
      event.preventDefault();
      const id = toggle.dataset.emojiToggle;
      const panel = root.document.querySelector('[data-emoji-panel="' + id + '"]');
      if (!panel) return;
      closeAll(panel);
      panel.hidden = !panel.hidden;
      toggle.setAttribute('aria-expanded', String(!panel.hidden));
      return;
    }
    const choice = event.target.closest('[data-emoji]');
    if (choice) {
      event.preventDefault();
      const target = root.document.getElementById(choice.dataset.emojiTarget);
      if (target) insert(target, choice.dataset.emoji);
      return;
    }
    if (!event.target.closest('.moment-emoji-field')) closeAll();
  });

  root.document.addEventListener('keydown', event => {
    if (event.key === 'Escape') closeAll();
  });

  function picker(id) {
    return '<button type="button" class="moment-emoji-toggle" data-emoji-toggle="' + id +
      '" aria-label="选择表情" aria-expanded="false" title="选择表情">😊</button>' +
      '<div class="moment-emoji-panel" data-emoji-panel="' + id + '" role="dialog" aria-label="选择表情" hidden>' +
      emojis.map(emoji => '<button type="button" data-emoji="' + emoji + '" data-emoji-target="' + id +
        '" aria-label="插入表情 ' + emoji + '">' + emoji + '</button>').join('') + '</div>';
  }

  root.MomentsEmoji = { picker };
})(window);
