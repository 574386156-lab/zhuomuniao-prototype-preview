(() => {
  'use strict';

  const target = location.protocol === 'file:' ? '*' : location.origin;
  function send(type, data = {}) { if (parent !== window) parent.postMessage({type, ...data}, target); }

  window.patientMiniappUpload = {back() { send('patient-miniapp:record-back'); }};
  window.savePatientEventRecord = record => {
    const id = globalThis.crypto?.randomUUID?.() || 'upload-' + Date.now() + '-' + Math.random().toString(36).slice(2);
    const saved = {...record, id, summaryStatus: 'processing'};
    const exported = {id, submittedAt: saved.submittedAt, files: saved.files.map(file => ({id:file.id, name:file.name})), summaryStatus: saved.summaryStatus};
    const originals = saved.files.filter(file => file.original).map(file => ({id:file.id, blob:file.original}));
    send('patient-miniapp:record-saved', {record: exported, originals});
    const finish = () => {
      if (saved.summaryStatus !== 'processing') return;
      saved.summaryStatus = saved.files.some(file => file.size === 0) ? 'failed' : 'completed';
      send('patient-miniapp:record-saved', {record: {...exported, summaryStatus: saved.summaryStatus}});
      window.dispatchEvent(new Event('patient-record-background-change'));
    };
    window.patientMiniappUpload.back = () => { finish(); send('patient-miniapp:record-back'); };
    setTimeout(finish, 1800);
    return saved;
  };
})();
