/* content/prologue.zh.js */
/* content/prologue.zh.js */
/*
 * Voyage Game — 序章中文版（Chinese Localization v1.0）
 *
 * 这份文件只放中文文字，结构与 prologue.js 一一对应：
 *   scenes.<场景 ID>      day / place / time、标题卡 title、热点 hotspots.<热点 ID 或 lkey>、返回按钮 back
 *   dialogues.<对话 ID>   与英文同序的数组；每项可有 text / note / as；
 *                         选项写在 choice.<选项 ID> 里，含 text 和 then（同序数组）
 *   inspects.<ID>         特写的 title / alt / lines
 *   notes.<ID>            heading / text
 *   art.<键>              画面里出现的文字（日志、标签、海图、记录板）
 *   ui.<键>               界面文字
 *   days.prologue         序章在船长手记里的分区名称、卡牌标题和来源说明（2026-10-23 对齐版新增）
 * 某一项缺失时，游戏自动显示英文，不会报错。
 * 人物名和地名保持英文：Claire、Marek、Sam、Cormorant、Terskel、Northlight。
 */
window.VOYAGE_I18N = window.VOYAGE_I18N || {};
window.VOYAGE_I18N.zh = {
  label: '简体中文',

  /* 序章情境提示（引导界面，不是剧情）。V2：p_journal 停用（第 11 天的工作计划会自己打开）。 */
  prompts: {
    p_logbook: '打开桌上的船长手记。',
    p_door: '准备好了，就从驾驶台的门出去。',
    p_strip: '看看那张粉红色的湿度试纸。它会让你想起第 11 天发生的事。'
  },

  scenes: {
    d22_wheelhouse: {
      day: '第 22 天', place: '驾驶台', time: '早晨',
      title: { kicker: '1998 年 7 月，北方海域。', text: '第 22 天', sub: 'Cormorant 号' },
      hotspots: { camera: 'Sam 的即时成像相机', peach_label: '黄桃罐头标签', logbook: '船长手记' }
    },
    d22_logbook: {
      day: '第 22 天', place: '船长日志',
      back: '合上日志',
      hotspots: { humidity_strip: '粉红色湿度测试纸 · 回忆第 11 天' }
    },
    d11_hold: {
      day: '第 11 天', place: '前部货舱', time: '上午',
      title: { kicker: '航程早些时候', text: '第 11 天', sub: '前部货舱' }
    },
    d11_cove: {
      day: '第 11 天', place: 'Terskel 海湾，抛锚中',
      title: { text: 'Terskel 海湾', sub: '第 11 天 · 抛锚' }
    },
    d22_wheelhouse_return: {
      day: '第 22 天', place: '驾驶台', time: '早晨',
      title: { text: '回到第 22 天', sub: '驾驶台' },
      hotspots: { camera: 'Sam 的即时成像相机', peach_label: '黄桃罐头标签', sam_checks: 'Sam 的检查记录板 · 4 号货箱', wheelhouse_door: '驾驶台的门 · 走到甲板上' }
    },
    d22_deck: {
      day: '第 22 天', place: '驾驶台外', time: '早晨'
    },
    d22_watch: {
      day: '第 22 天', place: '驾驶台', time: '船时 21:00',
      title: { kicker: '当天晚上', text: '第 22 天', sub: '船时 21:00 · 交班' }
    }
  },

  dialogues: {
    opening: [
      { text: '别碰舵轮。我把杯子倒得太满了。' },
      { text: '嘶，烫！船长，九成满的一杯咖啡。' },
      { as: 'Marek（传声管）', note: '从传声管里', text: '他又把咖啡洒在楼梯上了？' },
      { text: 'Sam，就那一回。' },
      { note: '把摊开的日志推到你面前', text: '船长，八点的班交给你了。日志已经翻开了。' }
    ],

    logbook_sam: [
      { note: '从你肩后看向日志', text: '已经过去十一天了？我那时候还以为，你会觉得我是在瞎操心呢。' }
    ],

    hold_intro: [
      { note: '举起湿度测试纸', text: '昨天 4 号货箱的湿度还是 45%，现在已经到 70% 了。里面的东西还没受潮，不过 Vance 博士说过，那些传感器不能在潮湿的环境里放太久。' },
      { note: '用手指摸了摸钢制舱壁', text: '船壳没问题。海水变冷了，舱壁就开始凝结水汽。那个通风口也有点渗水。' }
    ],

    reflection: [
      { note: '看了一眼摊开的日志', text: '第十一天？我还是觉得当时能直接开过去。后来海上也没起什么大浪。' },
      { text: '也许吧。不过那张试纸当时已经开始变粉红了。' },
      { text: '航期上还有一点余量。Northlight 可没有备用的医疗物资。' }
    ],

    watch_change: [
      { note: '合上值班日志', text: '二十一点了，船长。早饭前我会把夜班值班日志放在海图桌上。' }
    ]
  },

  inspects: {
    camera: {
      title: 'Sam 的即时成像相机',
      alt: '相机背面的胶带上写着：SAM——不许再拍海鸥了。',
      lines: [{ text: '我想留一张，等我们到 Northlight 研究站那天再拍。' }]
    },
    peach_label: {
      title: '黄桃罐头标签',
      alt: '标签上写着：到达北纬 62° 之前禁止开启。不得用于偿还扑克赌债。',
      lines: [{ text: '再航行五十英里，才能有人来问我要储藏柜的钥匙。' }]
    },
    clipboard_d22: {
      title: 'Sam 的检查记录板 · 第 22 天',
      alt: '从第 11 天在 Terskel 锚泊后到第 22 天的一列勾号：第 11 天 48%，第 16 天 47%，第 21 天 46%，第 22 天 06:00 46%。'
    }
  },

  notes: {
    EV_P_LOG_1130: {
      heading: '船长日志 · 第 11 天',
      text: '11:30 — 转向 Terskel 海湾。接受五小时延误和额外燃油，在进入开阔海域前加固医疗物资并封好通风口。'
    },
    EV_P_CRATE04: {
      heading: '前部货舱 · Sam 的试纸，Marek 的检查 · 第 11 天上午',
      text: '4 号货箱：第 10 天 45%，第 11 天 70%。箱内还没有受潮。\nSam：Vance 博士说过，那些传感器不能在潮湿的空气里放好几天。\nMarek：船壳没问题。海水变冷，舱壁在凝结水汽；通风口也渗进来一点海水。'
    },
    EV_P_OPTIONS: {
      heading: '海图桌 · 船员讨论 · 第 11 天 · 船时 11:00',
      text: '继续原航线：保住航期余量，在通风口下做临时遮挡，每次换班检查货箱。两天后才有避风停靠点——临时遮挡未必撑得住。\n停靠 Terskel 海湾：水面平静，可把货箱移离冷舱壁并封好通风口。代价是约 5 小时、额外燃油和一段好天气。\n当时情况：预报尚可，时间余量不多，没有备用的医疗物资。'
    },
    EV_P_CHECKS: {
      heading: 'Sam 的检查记录板 · 第 11 天至第 22 天的记录 · 第 22 天早晨查看',
      text: '从 Terskel 海湾开始，每四小时检查一次。\n第 11 天锚泊后：48%。第 16 天：47%。第 21 天：46%。\n第 22 天 06:00：46%，仍然干燥。'
    },
    MEM_P_TERSKEL: {
      heading: '驾驶台 · 船员回头看 · 第 22 天早晨',
      text: 'Marek 还是觉得当时能直接过去；后来海况确实挺温和。Sam 记得那张试纸当时已经开始变粉红。Claire：航期上还有一点余量，Northlight 也没有备用的医疗物资。'
    }
  },

  /* 船长手记里的序章分区；开场重构新增“引导重演”练习面板（结构见 prologue.js 的 days.prologue） */
  days: {
    prologue: {
      label: '序章 · 第 22 天早晨',
      crew: {
        MAREK: { name: 'Marek', role: '轮机 · 维修 · 木工' },
        SAM: { name: 'Sam', role: '科学货物 · 仪器' }
      },
      tasks: {
        PROTECT_CARGO: { title: '前部货舱：保护货物', where: '前部货舱 · 锚泊中',
          desc: '在平静的锚地：检查货箱，把货箱从冰冷的舱壁边移开并固定好，再把一直渗进海水的通风口封好。',
          cardDesc: '检查货箱，从冰冷的舱壁边移开并固定，封好通风口。',
          roles: { SAM: '货物与仪器', MAREK: '维修与重活' }, produces: '锚泊期间' }
      },
      ui: {
        tray: '证据与回忆', tray_empty: '还没有记录。',
        when_plan: '第 11 天 · Terskel 海湾，抛锚 · 重演', h_plan: '第 11 天的工作', run: '开工', crew_sub: 'Sam：科研货物与仪器 · Marek：轮机与维修',
        sub_plan: '操作练习：重演抛锚期间的安排。11:30 的决定已记入船长手记，这里的操作不会改动它。',
        rp_fixed_tag: '已经在这项任务上', crew_n: '{n} 人',
        rp_MAREK: '把 Marek 分配到 Sam 旁边的空位。可以拖动人物卡，也可以先选人物、再选空位。',
        rp_slot: '现在点“{task}”上的空位。',
        rp_run: '人不同，活也不同。你派谁去，决定了能做成什么、能报告什么。',
        rp_wrong: '这次重演里，{name}放进“{task}”的空位。',
        rp_fixed: '{name}已经在这项任务上了。',
        when_end: '第 11 天 · Terskel 海湾，抛锚', h_end: '工作报告', sub_end: '工作报告只记录船员实际检查和观察到的情况。',
        commitment: '接下来的安排：{text}', continue: '回到第 22 天',
        history_h: '船长手记 · 第 11 天', history_sub: '来自你的船长日志。这个决定当时已经定了。', kind_LOG: '日志记录', history_go: '继续',
        snap_when: '航程早些时候', snap_h: '第 11 天 · 已经作出的决定', snap_sub: '来自你的船长日志。',
        snap_decision: '改道 Terskel 海湾',
        snap_sum: '你决定停船，把诊所物资箱从冷壁旁挪开，封好通风口，再驶入开阔海面。',
        snap_delay: '延误约 5 小时', snap_fuel: '多耗了燃油', snap_cargo: '货箱已在 Terskel 固定好',
        snap_note: '当时没有备用的诊所物资。',
        snap_more: '查看当时的两个方案', snap_less: '收起当时的方案',
        snap_o1_h: '保持原航向', snap_o1: '保住时间余量。在通风口下临时遮盖，每班检查一次货箱。临时遮盖未必撑得住。',
        snap_o2_h: '停靠 Terskel 海湾', snap_o2: '在平静水域把货箱从冷壁旁挪开，封好通风口。代价是约五小时、额外燃油，以及一段好天气。',
        snap_chosen: '已选', snap_not: '未选',
        snap_map_stay: '保持原航向', snap_map_cove: 'Terskel 海湾', snap_map_note: '示意图，不按比例',
        snap_map_alt: '第 11 天两个方案的示意图。虚线是保持原航向，当时没有选。实线是你选的路线，折向 Terskel 海湾，之后回到原航线。'
      },
      text: {
        res_check: 'Sam 重新读了 4 号货箱：湿度 48%（上午是 70%）。',
        res_crates: '货箱已从冰冷的舱壁边移开并固定好。',
        res_vent: 'Marek 封好了通风口。',
        plan_checks: 'Sam 之后每四小时检查一次 4 号货箱。',
        db_kicker: '第 11 天 · 工作报告', db_where: 'Terskel 海湾 · 抛锚', db_title: '前货舱 — 货物已保护好', db_go: '回到第 22 天',
        db_vent: '通风口已封好。', db_check: '4 号货箱湿度：48%（上午是 70%）。',
        db_sam: '重新读了 4 号货箱', db_marek: '封好了通风口'
      },
      evidence: {
        EV_P_CRATE04: { title: '4 号货箱湿度 · 第 11 天', header: '前部货舱 · Sam 的试纸，Marek 的检查 · 第 11 天上午' },
        EV_P_OPTIONS: { title: '海图桌上的两个方案', header: '海图桌 · 船员讨论 · 第 11 天 · 船时 11:00' },
        EV_P_LOG_1130: { title: '你的日志记录：Terskel 海湾', header: '船长日志 · 你写下的记录 · 第 11 天 · 船时 11:30' },
        EV_P_CHECKS: { title: '离开 Terskel 海湾后的 4 号货箱检查', header: 'Sam 的检查记录板 · 第 11–22 天的记录 · 第 22 天早晨查看' },
        MEM_P_TERSKEL: { title: '十一天后再看 Terskel 海湾', header: '驾驶台 · 船员回头看 · 第 22 天早晨' }
      }
    }
  },

  /* 画面里的文字 */
  art: {
    cork_peaches: '黄桃',
    logbook_lines: ['第 11 天——Terskel 岛附近。', 'Sam 在早晨的货物巡查结束后，', '敲响了驾驶台的门。'],
    strip_label: '湿度 %',
    chart_island: 'TERSKEL 岛',
    chart_cove: 'Terskel 海湾',
    chart_scale: '10 海里',
    camera_tape: 'SAM——不许再拍海鸥了。',
    peach_head: '黄桃',
    peach_lines: ['到达北纬 62° 之前', '禁止开启。', '不得用于偿还扑克赌债。'],
    peach_small: '糖水罐头',
    clip_title: '4 号货箱 — 湿度 %',
    clip_terskel: '第 11 天 · 锚泊后', clip_d22: '第 22 天 · 06:00', chart_log_day: '第 11 天',
    clip_day: '第 {d} 天'
  },

  /* 界面文字 */
  ui: {
    now: '现在', memory: '回忆', memory_tag: '回忆 · {where}',
    look: '查看周围', sound_on: '声音：开', sound_off: '声音：关', settings: '设置', test_data: '测试统计',
    fullscreen: '全屏', fullscreen_enter: '进入全屏', fullscreen_exit: '退出全屏',
    fullscreen_unavailable: '当前窗口无法使用全屏。可以在浏览器标签页中打开游戏后重试。',
    fullscreen_failed: '浏览器未能切换全屏模式。',
    start_kicker: 'Voyage Game · 低保真原型', start_title: '序章',
    start_help: '点击或轻触房间里的物品可以仔细查看。点击、轻触或按空格键推进对白。“查看周围”会显示可以互动的地方。',
    start: '开始', rotate_tip: '提示：把手机横过来，画面会更大',
    history: '对话记录', auto: '自动播放', continue: '继续 ▸', placeholder: '占位内容', close: '关闭', back: '返回',
    you_said: '你：“{t}”', you: '你', your_reply: '你的回答', choose_reply: '请选择回答。',
    language: '语言', text_speed: '文字速度', slow: '慢', normal: '中', fast: '快', instant: '即时',
    auto_advance: '自动播放', off: '关', on: '开', sound: '声音', outlines: '交互描边', breathing: '呼吸', static: '静态',
    facilitator: '测试工具（主持人用）', test_mode: '测试模式',
    test_off_help: '测试模式会在顶部加一个“测试统计”按钮，显示本次游玩的计数和事件记录。玩家测试时请保持关闭。在网址末尾加上 {code} 也能打开测试模式。',
    test_on_help: '本次已记录 {n} 条事件。记录只保存在当前页面里，刷新前请先复制。',
    test_data_btn: '测试统计', copy_log: '复制完整记录', recent_events: '最近事件', restart: '重新开始', copied: '已复制',
    copy_blocked: '这里无法直接复制。请选中下面的文字后手动复制。',
    history_title: '对话记录', history_empty: '还没有对话。',
    sum_title: '测试统计', sum_finished: '序章已完成。', sum_running: '序章仍在进行中。',
    sum_note: '这些数字只描述这位玩家做了什么，不代表学到了多少；打开更多热点也不等于结果更好。',
    playtime: '游玩时长', target: '设计目标约 2–4 分钟', required: '主线交互次数', design_min: '设计最少 {n} 次',
    optional: '可选探索热点', none_opened: '未打开', dialogue: '对白', lines_adv: '推进 {n} 句', early: '{n} 句提前显示完整', median: '每句停留中位数 {s} 秒', auto_n: '{n} 句自动推进',
    reply: '选择的回答', hints: '提示', look_n: '查看周围 ×{n}', nudge_n: '闲置提示 ×{n}', back_btn: '返回按钮', empty_clicks: '空白处点击', lang_used: '使用语言',
    scene: '场景', time: '停留时间', not_started: '尚未开始'
  }
};
