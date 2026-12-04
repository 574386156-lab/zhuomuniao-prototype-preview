(() => {
  'use strict';

  const gesture = window.MobileSwipeBack;
  if (!gesture) return;

  function screen() {
    const version = document.body.dataset.activePrototypeVersion;
    if (version === 'v1.7') return document.querySelector('#root .device-screen');
    if (!version || version === 'v1.8') return document.getElementById('patient-upload-app');
    return null;
  }

  gesture.install({
    surface: screen,
    back() {
      const current = screen();
      if (!current) return false;
      const uploadModal = current.querySelector('.pr-modal:not([hidden])');
      if (uploadModal) return gesture.click(uploadModal, '[data-modal-action="close"]');

      const profile = current.querySelector('#patient-my-scene:not([hidden])');
      if (profile?.shadowRoot) return gesture.click(profile.shadowRoot, '.ai-profile-back');

      const registration = current.querySelector('#patient-record-layer');
      if (registration) return gesture.click(registration, '[data-record-back]');

      const assistant = current.querySelector('#ai-assistant-layer');
      if (assistant) {
        const patientProfile = assistant.querySelector('#ai-profile-layer');
        if (patientProfile) return gesture.click(patientProfile, '.ai-profile-back');
        return gesture.click(assistant, '[data-ai-assistant-close]');
      }

      return gesture.click(current, '.pr-head [data-action="back"], .chat-back-button');
    }
  });
})();
