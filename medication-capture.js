(() => {
  'use strict';

  const examples = {
    'example-a': {letter: 'A', name: '示例药 A（虚构）', formUnit: '片', tint: '#0879aa', light: '#e5f8fc', dark: '#145974'},
    'example-b': {letter: 'B', name: '示例药 B（虚构）', formUnit: '粒', tint: '#c2713e', light: '#fdf0e3', dark: '#924f2a'}
  };
  const prescription = [
    {drugId: 'example-a', dose: 1, unit: '片', times: ['08:00', '20:00'], days: 3},
    {drugId: 'example-b', dose: 1, unit: '粒', times: ['08:00', '13:00', '20:00'], days: 7}
  ];
  const pictures = new Map();
  const maxFileBytes = 20 * 1024 * 1024;

  function canvas(width, height) {
    const paper = document.createElement('canvas');
    paper.width = width;
    paper.height = height;
    return paper;
  }

  function fillPolygon(ctx, color, points) {
    ctx.fillStyle = color;
    ctx.beginPath();
    points.forEach(([x, y], index) => {
      if (index) ctx.lineTo(x, y);
      else ctx.moveTo(x, y);
    });
    ctx.fill();
  }

  function packageImage(drugId, {neutral = false} = {}) {
    if (!Object.hasOwn(examples, drugId)) return '';
    const key = neutral ? drugId + '-neutral' : drugId;
    if (pictures.has(key)) return pictures.get(key);

    const example = examples[drugId];
    const paper = canvas(360, 270);
    const ctx = paper.getContext('2d');
    if (neutral) {
      ctx.fillStyle = '#f3f6f4';
    } else {
      const backdrop = ctx.createLinearGradient(30, 0, 330, 270);
      backdrop.addColorStop(0, example.light);
      backdrop.addColorStop(1, '#f2f4f6');
      ctx.fillStyle = backdrop;
    }
    ctx.fillRect(0, 0, 360, 270);

    ctx.save();
    ctx.translate(175, 143);
    ctx.rotate(-0.055);
    ctx.shadowColor = '#1c344346';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 12;
    fillPolygon(ctx, '#fdfdfd', [[-133, -63], [104, -63], [128, -76], [128, 54], [104, 66], [-133, 66]]);
    ctx.restore();

    ctx.translate(175, 143);
    ctx.rotate(-0.055);
    fillPolygon(ctx, '#fafcff', [[-133, -63], [104, -63], [128, -76], [-109, -76]]);
    fillPolygon(ctx, '#dae1e6', [[104, -63], [128, -76], [128, 54], [104, 66]]);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-133, -63, 237, 129);
    ctx.fillStyle = example.light;
    ctx.fillRect(-133, 36, 237, 30);
    ctx.fillStyle = example.tint;
    ctx.fillRect(-133, -63, 7, 129);
    fillPolygon(ctx, example.dark, [[104, 36], [128, 24], [128, 54], [104, 66]]);
    ctx.fillStyle = example.tint;
    ctx.fillRect(58, -57, 39, 34);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 23px sans-serif';
    ctx.fillText(example.letter, 69, -33);
    ctx.fillStyle = '#182f44';
    ctx.font = '700 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('示例药 ' + example.letter, -111, -5);
    ctx.fillStyle = example.dark;
    ctx.font = '500 16px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('虚构药品', -110, 22);
    ctx.fillStyle = example.dark;
    for (let i = 0; i < 12; i += 1) {
      ctx.fillRect(48 + i * 4, 46, i % 3 === 0 ? 2 : 1, 10);
    }

    const image = paper.toDataURL('image/webp', 0.9);
    pictures.set(key, image);
    return image;
  }

  function prescriptionImage() {
    if (pictures.has('prescription')) return pictures.get('prescription');
    const paper = canvas(520, 390);
    const ctx = paper.getContext('2d');
    ctx.fillStyle = '#edf1f4';
    ctx.fillRect(0, 0, paper.width, paper.height);
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#182f443c';
    ctx.shadowBlur = 12;
    ctx.shadowOffsetY = 5;
    ctx.fillRect(30, 22, 460, 346);
    ctx.restore();

    ctx.fillStyle = '#193850';
    ctx.font = '700 32px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('用药计划单', 60, 77);
    ctx.fillStyle = '#506779';
    ctx.font = '500 19px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.fillText('示例处方', 60, 108);

    prescription.forEach((item, index) => {
      const y = 140 + 102 * index;
      const example = examples[item.drugId];
      ctx.fillStyle = '#e1e9ef';
      ctx.fillRect(60, y - 8, 400, 1);
      ctx.fillStyle = example.dark;
      ctx.font = '700 23px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText(example.name, 60, y + 22);
      ctx.fillStyle = '#223f53';
      ctx.font = '500 19px "PingFang SC", "Microsoft YaHei", sans-serif';
      ctx.fillText('每次 ' + item.dose + ' ' + item.unit + ' · 每日 ' + item.times.length + ' 次 · 共 ' + item.days + ' 天', 60, y + 52);
      ctx.fillText(item.times.join('    '), 60, y + 78);
    });

    const image = paper.toDataURL('image/webp', 0.9);
    pictures.set('prescription', image);
    return image;
  }

  function payloadOf(url) {
    return url.slice(url.indexOf(',') + 1);
  }

  function demoFile(drugId = 'example-a') {
    const url = drugId === 'prescription' ? prescriptionImage() : packageImage(drugId);
    if (!url) return null;
    const mime = url.slice(5, url.indexOf(';'));
    const bytes = Uint8Array.from(atob(payloadOf(url)), character => character.charCodeAt(0));
    const name = drugId === 'prescription' ? '示例处方' : '示例药 ' + examples[drugId].letter;
    return new File([bytes], name + '.' + mime.split('/')[1], {type: mime});
  }

  function problem(code, text) {
    return Object.assign(new Error(text), {code});
  }

  function readImage(file) {
    if (!file || file.size === 0 || (file.type && !file.type.startsWith('image/'))) {
      return Promise.reject(problem('unsupported', '请选择一张药品照片。'));
    }
    if (file.size > maxFileBytes) {
      return Promise.reject(problem('too-large', '照片大小需在 20 MB 以内。'));
    }
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onabort = reader.onerror = () => reject(problem('unreadable', '未能打开照片，请重新选择。'));
      reader.readAsDataURL(file);
    });
  }

  function decode(data) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = () => reject(problem('unreadable', '未能打开这张照片，请重新选择。'));
      image.src = data;
    });
  }

  async function shrink(data) {
    const photo = await decode(data);
    if (!photo.naturalWidth || !photo.naturalHeight) {
      throw problem('unreadable', '无法读取这张照片的尺寸，请重新选择。');
    }
    const scale = Math.min(1, 320 / Math.max(photo.naturalWidth, photo.naturalHeight));
    const paper = canvas(
      Math.max(1, Math.round(photo.naturalWidth * scale)),
      Math.max(1, Math.round(photo.naturalHeight * scale))
    );
    const ctx = paper.getContext('2d');
    ctx.fillStyle = '#f6f8fa';
    ctx.fillRect(0, 0, paper.width, paper.height);
    ctx.drawImage(photo, 0, 0, paper.width, paper.height);
    return paper.toDataURL('image/jpeg', 0.86);
  }

  async function thumbnail(file) {
    return shrink(await readImage(file));
  }

  async function recognize(file) {
    const data = await readImage(file);
    const image = await shrink(data);
    const payload = payloadOf(data);
    if (payload === payloadOf(prescriptionImage())) {
      return {kind: 'prescription', image, items: prescription.map(item => ({
        ...item, times: item.times.slice(), name: examples[item.drugId].name,
        image: packageImage(item.drugId), source: 'ocr'
      }))};
    }
    const drugId = Object.keys(examples).find(id => payloadOf(packageImage(id)) === payload);
    if (!drugId) {
      throw Object.assign(problem('unrecognized', '未识别出用药信息，可换一张照片或手动填写。'), {image});
    }
    const {name, formUnit} = examples[drugId];
    return {name, formUnit, image, source: 'ocr', drugId};
  }

  window.MedicationCapture = {recognize, thumbnail, packageImage, demoFile};
})();
