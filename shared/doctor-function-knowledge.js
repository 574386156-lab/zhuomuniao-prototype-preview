// The directory and the assistant use the same entries and destination identifiers.
(function () {
  'use strict';
  const entries = [
    {
      id: 'profile', name: '患者档案', group: '患者服务', icon: 'folder',
      caption: '查病历和报告',
      description: '查看病历、检查和健康记录',
      answer: '打开患者档案，在病历时间轴里查看已经上传的资料。',
      questions: ['之前上传的病历在哪里', '我想查一下检查报告', '上次就诊记录在哪看'],
      terms: ['病历', '档案', '报告', '化验', '检验', '指标', '检查结果', '健康记录', '就诊记录', '病史', '手机号', '联系方式', '患者资料', '基本信息']
    },
    {
      id: 'summary', name: 'AI 小结', group: '患者服务', icon: 'summary',
      caption: '回顾近期进展',
      description: '梳理患者近期的服务情况',
      answer: '打开 AI 小结，查看这位患者近期沟通和服务记录的摘要。',
      questions: ['帮我把最近聊的情况整理一下', '快速了解这位患者最近怎么样', '上次和患者聊了什么'],
      terms: ['小结', '总结', '摘要', '整理', '概括', '聊了什么', '聊过什么', '最近怎么样', '沟通情况', '近期情况']
    },
    {
      id: 'handoff', name: '患者交接', group: '患者服务', icon: 'handoff',
      caption: '查看接待记录',
      description: '查看当前接待人和转接记录',
      answer: '打开患者交接，可以看到当前由谁接待，以及之前的转出理由和交接记录。',
      questions: ['现在是谁在接待这位患者', '为什么把患者转给我', '我想查转人工的原因'],
      terms: ['交接', '接待', '接手', '接管', '转人工', '转接', '转给', '转出', '转医助', '转医生']
    },
    {
      id: 'todos', name: '我的待办', group: '日常工作', icon: 'todo',
      caption: '处理转接与随访',
      description: '处理转接待办和随访任务',
      answer: '打开我的待办，点对应任务的“去处理”。随访任务可以在这里填写跟进结果。',
      questions: ['还有哪些事等我处理', '快超时的任务在哪里', '今天有什么事情需要我处理', '我刚给患者打了电话，想记一下结果', '随访后在哪写备注'],
      terms: ['待办', '代办', '待处理', '要处理', '等我处理', '未完成', '超时', '任务', '待接手', '随访', '跟进', '回访', '联系结果', '打了电话']
    },
    {
      id: 'quick-replies', name: '快捷回复', group: '日常工作', icon: 'chat',
      caption: '查找常用话术',
      description: '查找常用话术和宣教素材',
      answer: '进入快捷回复，找到需要的话术或素材，就可以在当前会话中使用。',
      questions: ['把经常发的话存起来', '想给患者发一段宣教素材', '常用话术在哪里'],
      terms: ['快捷回复', '话术', '素材', '常用回复', '经常发', '常用语', '宣教', '模板']
    },
    {
      id: 'personal-tags', name: '标签管理', group: '日常工作', icon: 'tag',
      caption: '维护个人标签',
      description: '维护个人标签及分类',
      answer: '打开标签管理，可以新增个人标签、修改名称或调整分类顺序。',
      questions: ['想给我的标签改名', '怎么调整标签分类', '新增个人标签'],
      terms: ['个人标签', '标签分类', '标签改名', '新增标签', '标签管理', '分类顺序', '标签']
    }
  ];
  const overviewDescriptions = {
    profile: '集中查看患者基础信息、病历时间轴、健康指标趋势、随访进度与用药方案',
    summary: 'AI 依据健康档案与近期对话自动总结患者近况与沟通重点',
    handoff: '查看交接时间轴、管理 AI 托管状态与当前接待人',
    todos: '查看当前及历史待办任务',
    'quick-replies': '查看推送个人/租户/平台话术，支持自建并分组管理',
    'personal-tags': '管理个人标签，支持三级标签与新增标签'
  };
  // Same markdown shape as the assistant model output for "有哪些功能" questions.
  function overviewOutput(available = entries) {
    const lines = [`目前医生端共支持以下 ${available.length} 个核心功能模块：`, ''];
    for (const entry of available) {
      lines.push(`* ${entry.name}：${overviewDescriptions[entry.id] || entry.description} 📌【${entry.name}占位】`);
    }
    if (available.length === entries.length) {
      lines.push('', '💡 使用建议：看患者详情用患者档案，想快速抓重点用 AI小结，日常沟通效率靠快捷回复与标签管理。');
    }
    return lines.join('\n');
  }
  const guides = [
    {
      id: 'quick-patient-overview',
      questions: [
        '怎么快速了解患者的情况',
        '怎么快速了解患者信息',
        '如何快速了解患者的情况',
        '如何快速了解患者信息',
        '接诊前怎么了解患者'
      ],
      patterns: [
        /(?:怎么|如何|怎样)?(?:快速|全面)?了解患者(?:的)?(?:情况|信息|状态|全貌)/,
        /接诊前.*(?:了解|查看|看)患者/
      ],
      // The assistant model answers in this markdown shape; the UI parses it into cards.
      output: [
        '系统为您提供了以下两种快速了解患者情况的方式：',
        '',
        '* AI小结：AI 依据患者健康档案与近期对话自动生成的近况摘要，包含标签、诊断、当前关注进度及依从性等画像信息 📌【AI小结占位】',
        '* 患者档案：集中呈现患者基础信息、病历时间轴、各项健康指标趋势、随访进度与用药方案 📌【患者档案占位】',
        '',
        '💡 使用建议：想快速掌握患者近况和沟通重点，优先看 AI小结；需要核对具体病历与指标细节时，再看患者档案。'
      ].join('\n')
    }
  ];
  function normalize(text) {
    return text.toLowerCase().replace(/[\s\p{P}]+/gu, '');
  }
  function findGuide(text) {
    const query = normalize(text);
    if (!query) return null;
    for (const guide of guides) {
      const matchedQuestion = guide.questions.some(question => {
        const q = normalize(question);
        return query.includes(q) || (query.length >= 6 && q.includes(query));
      });
      const matchedPattern = guide.patterns.some(pattern => pattern.test(query));
      if (matchedQuestion || matchedPattern) return guide;
    }
    return null;
  }
  // Parse "名称：描述" bullets + trailing 💡 tip from the model's markdown answer.
  // The 📌【…占位】 markers are dropped; each name is resolved to a directory entry for its action.
  function parseStructuredAnswer(text, available = entries) {
    const lines = String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean);
    const intro = [];
    const items = [];
    let tip = '';
    for (const line of lines) {
      if (line.startsWith('💡') || line.startsWith('使用建议')) {
        tip = tip ? tip + '\n' + line : line;
        continue;
      }
      const bullet = /^[*•·-]\s*(.+)$/.exec(line);
      if (!bullet) {
        if (!items.length) intro.push(line);
        continue;
      }
      const pair = /^(?:\*\*)?([^*：:]{1,30}?)(?:\*\*)?\s*[：:]\s*(.+)$/.exec(bullet[1]);
      if (!pair) continue;
      const name = pair[1].replace(/\*+/g, '').trim();
      const description = pair[2].replace(/📌\s*【[^】]*】/g, '').replace(/\s+/g, ' ').trim();
      if (!name || !description) continue;
      const entry = find(name, available)[0];
      items.push({name, description, feature: entry ? entry.id : ''});
    }
    if (!items.length) return null;
    return {intro: intro.join('\n'), items, tip};
  }
  function asksForOverview(text) {
    const query = normalize(text);
    return /(?:有哪些|有什么|有啥|支持哪些|支持什么|提供哪些|提供什么|能用哪些|可用哪些)(?:功能|服务)/.test(query) ||
      /(?:功能|服务)(?:有哪些|有什么|有啥)/.test(query) ||
      /(?:能|可以)(?:帮我)?(?:做什么|做些什么|办什么|干什么)[呢吗呀]?$/.test(query) ||
      /(?:介绍|看看|查看|列出)(?:一下|下)?(?:目前|当前|现在)?(?:的)?(?:所有|全部)?(?:功能|功能入口|功能目录|功能列表)$/.test(query) ||
      /^(?:功能介绍|功能目录|功能列表|全部功能)$/.test(query);
  }
  function find(text, available = entries) {
    const query = normalize(text);
    if (!query) return [];
    const scored = available.map(entry => {
      const words = [entry.name, ...entry.terms].map(normalize);
      const signals = [...new Set(words)].filter(word => query.includes(word));
      const example = entry.questions.some(question => {
        const q = normalize(question);
        return query.includes(q) || (query.length >= 5 && q.includes(query));
      });
      const score = signals.reduce((sum, word) => sum + Math.min(5, word.length), 0) + (example ? 9 : 0);
      return {entry, score};
    }).filter(hit => hit.score > 0).sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map(hit => hit.entry);
  }
  window.DoctorFunctionKnowledge = {entries, find, findGuide, parseStructuredAnswer, overviewOutput, asksForOverview};
})();
