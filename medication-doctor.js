(() => {
  'use strict';
  const api = window.Medication;
  const $ = id => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const ids = params.getAll('pid');
  const pid = ids.length && ids.every(value => value === ids[0]) ? ids[0].trim() : '';
  const patient = pid ? params.get('patient') || pid : '';
  const inPatientPrototype = params.get('from') === 'patient-prototype' && window.parent !== window;
  $('patient').textContent = patient;
  const back = new URL(params.get('hubView') === 'assistant' ? 'doctor-hub-assistant.html' : 'doctor-hub.html', location.href);
  for (const key of ['pid', 'patient', 'scene', 'projectId', 'doctorId', 'host', 'embedded']) {
    for (const value of params.getAll(key)) back.searchParams.append(key, value);
  }
  $('back').href = back.href;
  if (params.get('from') === 'doctor-hub' || inPatientPrototype) {
    $('back').hidden = true;
    if (!patient) $('back').parentElement.hidden = true;
  }
  let editingId = null;
  let ordering = null;
  let lastSearch = '';
  function node(tag, text, cls) {
    const el = document.createElement(tag);
    if (text !== undefined) el.textContent = text;
    if (cls) el.className = cls;
    return el;
  }
  function button(label, action) {
    const el = node('button', label);
    el.type = 'button';
    el.addEventListener('click', action);
    return el;
  }
  function split(text) {
    return text.split(/[、，,；;\n]+/).map(word => word.trim()).filter(Boolean);
  }
  function medicationCard(drug, query) {
    const card = node('article');
    const heading = node('div', undefined, 'section-head');
    heading.append(node('h3', drug.name));
    if (!query) heading.append(button('编辑资料', () => showEditor(drug)));
    card.append(heading);
    if (query) {
      const matched = [drug.name, ...drug.symptoms].filter(word => query.toLowerCase().includes(word.toLowerCase()));
      card.append(node('p', '匹配依据 · ' + matched.join('、'), 'muted'));
    } else if (drug.symptoms.length) {
      card.append(node('p', drug.symptoms.join('、'), 'muted'));
    }
    const instructions = node('details');
    instructions.open = Boolean(query);
    instructions.append(node('summary', '药品说明书'), node('p', drug.instructions));
    instructions.append(node('p', '每次 ' + drug.dose + ' ' + drug.unit + '，每日 ' + drug.times.join('、'), 'muted'));
    card.append(instructions);
    if (drug.faq.length) {
      const faqs = node('details');
      faqs.append(node('summary', '高频问答（' + drug.faq.length + '）'));
      const list = node('dl');
      drug.faq.forEach(pair => list.append(node('dt', pair.question), node('dd', pair.answer)));
      faqs.append(list);
      card.append(faqs);
    }
    if (query) {
      const actions = node('div', undefined, 'actions');
      if (pid) actions.append(button('模拟购药', () => showOrder(drug)));
      else actions.append(node('p', '从患者工作台进入后可模拟购药。', 'muted'));
      card.append(actions);
    }
    return card;
  }
  function showMatches() {
    const result = $('matches');
    result.replaceChildren();
    if (!lastSearch) return;
    const found = api.match(lastSearch);
    result.append(node('h2', found.length ? '匹配结果（' + found.length + '）' : '未匹配到药品'));
    if (found.length) found.forEach(drug => result.append(medicationCard(drug, lastSearch)));
    else result.append(node('p', '可补充症状描述，或在药品知识库中核对症状词。', 'muted'));
  }
  function showTab(knowledge) {
    $('match-tab').setAttribute('aria-pressed', String(!knowledge));
    $('kb-tab').setAttribute('aria-pressed', String(knowledge));
    $('match-panel').hidden = knowledge;
    $('kb-panel').hidden = !knowledge;
    if (knowledge) $('drugs').replaceChildren(...api.catalog().map(drug => medicationCard(drug, '')));
    else showMatches();
    $('notice').textContent = '';
  }
  $('match-tab').onclick = () => showTab(false);
  $('kb-tab').onclick = () => showTab(true);
  $('search').onsubmit = event => {
    event.preventDefault();
    lastSearch = $('symptom').value.trim();
    showMatches();
  };
  function showOrder(drug) {
    ordering = drug;
    $('order-form').reset();
    $('order-drug').textContent = drug.name;
    $('order-patient').textContent = '患者 · ' + patient;
    $('quantity-label').textContent = '购药总量（' + drug.unit + '）';
    $('rx-label').textContent = '处方每次用量（' + drug.unit + '）';
    $('rx-dose').value = drug.dose;
    $('rx-times').value = drug.times.join('、');
    $('rx-values').disabled = $('rx-values').hidden = true;
    $('order-form').querySelector('.error').textContent = '';
    $('order').showModal();
    $('quantity').focus();
  }
  $('use-rx').onchange = () => {
    $('rx-values').disabled = $('rx-values').hidden = !$('use-rx').checked;
  };
  $('order-form').onsubmit = event => {
    event.preventDefault();
    if (!pid || !ordering) return;
    try {
      const rx = $('use-rx').checked ? {dose: $('rx-dose').value, times: split($('rx-times').value)} : null;
      api.buy(pid, {drugId: ordering.id, quantity: $('quantity').value, prescription: rx});
      ordering = null;
      $('order').close();
      if (inPatientPrototype) {
        window.parent.postMessage('medication-order-created', location.protocol === 'file:' ? '*' : location.origin);
        return;
      }
      const target = new URL('medication-patient.html', location.href);
      target.searchParams.set('pid', pid);
      target.searchParams.set('patient', patient);
      location.assign(target.href);
    } catch (error) {
      $('order-form').querySelector('.error').textContent = error.message;
    }
  };
  function appendFaq(pair = {question: '', answer: ''}) {
    const row = node('div', undefined, 'faq-row');
    const question = node('input');
    question.value = pair.question;
    question.required = true;
    const answer = node('textarea');
    answer.rows = 2;
    answer.value = pair.answer;
    answer.required = true;
    const labelQ = node('label', '问题');
    const labelA = node('label', '回答');
    labelQ.append(question);
    labelA.append(answer);
    row.append(labelQ, labelA, button('移除问答', () => row.remove()));
    $('faqs').append(row);
    return question;
  }
  function showEditor(drug) {
    editingId = drug ? drug.id : null;
    $('drug-form').reset();
    $('drug-form').querySelector('.error').textContent = '';
    $('editor-title').textContent = drug ? '编辑药品资料' : '新增药品';
    $('faqs').replaceChildren();
    if (drug) {
      $('drug-name').value = drug.name;
      $('unit').value = drug.unit;
      $('instructions').value = drug.instructions;
      $('keywords').value = drug.symptoms.join('、');
      $('dose').value = drug.dose;
      $('times').value = drug.times.join('、');
      drug.faq.forEach(appendFaq);
    }
    $('editor').showModal();
    $('drug-name').focus();
  }
  $('new-drug').onclick = () => showEditor(null);
  $('add-faq').onclick = () => appendFaq().focus();
  $('drug-form').onsubmit = event => {
    event.preventDefault();
    try {
      const faq = Array.from($('faqs').children, row => ({
        question: row.querySelector('input').value, answer: row.querySelector('textarea').value
      }));
      api.saveDrug({
        id: editingId, name: $('drug-name').value, unit: $('unit').value, symptoms: split($('keywords').value),
        instructions: $('instructions').value, dose: $('dose').value, times: split($('times').value), faq
      });
      $('editor').close();
      showTab(true);
      $('notice').textContent = '药品资料已保存';
    } catch (error) {
      $('drug-form').querySelector('.error').textContent = error.message;
    }
  };
  document.querySelectorAll('[data-close]').forEach(el => {
    el.onclick = () => el.closest('dialog').close();
  });
  showTab(params.get('tab') === 'knowledge');
})();
