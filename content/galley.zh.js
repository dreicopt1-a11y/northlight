/* content/galley.zh.js */
/* content/galley.zh.js */
window.VOYAGE_I18N = { zh: {
  art: { tea_tin: '茶', cert_title: '海上稳手咖啡师' },
  galley: {
    title: '海上倒水', kicker: '餐厅 · 茶水角',
    intro: '台面防滑护栏里是个小小的茶水角：一台带玻璃壶的滴滤咖啡机、一罐茶包、一盒果汁，还有冷水龙头。哪怕只有轻微的涌浪，想把杯子倒满也得讲究时机。',
    how: '趁船身回平、指针落在“平稳”区间时倒。',
    again: '茶水角随时可用。',
    pick: '倒点什么？',
    drinks: {
      coffee: { name: '咖啡', from: '从保温盘上的玻璃壶里倒。' },
      tea: { name: '茶', from: '热水冲茶包。' },
      juice: { name: '果汁', from: '从长效果汁盒里倒。' },
      water: { name: '清水', from: '接冷水龙头。' }
    },
    gauge: { port: '向左舷倾', level: '平稳', starboard: '向右舷倾', label: '船身横摇', stopped: '停在这里' },
    pour: '倒', wait: '等下一次横摇', step: '一步一步来（指针不自动移动）',
    step_help: '只有按“等下一次横摇”时指针才会移动。',
    another: '再倒一杯', other: '换一种', back: '退回',
    results: { PERFECT: '倒得正好', ACCEPTABLE: '还不错', IMPERFECT: '洒了一点' },
    marks: { PERFECT: '完美！', ACCEPTABLE: '还不错', IMPERFECT: '洒了一点' },
    feedback: {
      coffee: {
        PERFECT: '分毫不差。热咖啡倒到杯口，托盘上一滴都没洒。',
        ACCEPTABLE: '船身微晃，杯沿溅出几滴到托盘里。还是一杯扎实的咖啡。',
        IMPERFECT: '倒到一半甲板斜了一下，一股咖啡洒进了沥水盘。只有半杯，但还能喝。'
      },
      tea: {
        PERFECT: '刚好卡在两道涌浪之间。热水漫过茶包到杯口，台面干干净净。',
        ACCEPTABLE: '水面在杯口晃了一下，台面湿了一点。照样是一杯好茶。',
        IMPERFECT: '你没算准横摇的节拍：一部分水偏出杯口，流进了水槽。只剩浅浅半杯淡茶。'
      },
      juice: {
        PERFECT: '趁船体回稳时利落倒满。液面齐平，台面上半点黏渍都没留。',
        ACCEPTABLE: '船晃时有两滴果汁落在台面上，抹布一擦就干净。',
        IMPERFECT: '冷不防一下横摇顶偏了手肘，果汁洒了一道在沥水盘里。你把台面擦干净才退开。'
      },
      water: {
        PERFECT: '你在甲板回平的那一刻关上龙头。满满一杯，波澜不惊。',
        ACCEPTABLE: '船体倾斜时水槽里溅起一点水花，杯子还差不多是满的。',
        IMPERFECT: '刚拧开龙头船就晃了一下，半股水直接进了排水口。'
      }
    },
    trace: {
      h: '茶水角 · 隐藏成就（仅主持人可见）',
      help: '玩家看不到这些计数、规则或任何进度。只计完成的倒水，打开茶水角不计。',
      made: '倒过的饮品', perfect: '“倒得正好”次数', days: '出现过“倒得正好”的天数', unlocked: '海上稳手咖啡师',
      locked: '未解锁', unlocked_on: '在 {day} 解锁', award: '船上的颁奖',
      award_none: '未到', award_pending: '已到期：留给以后的驾驶台场景（这个版本里没有这样的场景）', award_done: '已出现',
      rule: '本版本规则：“倒得正好”至少 5 次，分布在至少 3 个不同的游戏日。倒水从第 23 天开始，所以最早第 25 天解锁。在这个第 22–23 天的版本里不可能解锁。',
      check_h: '用一份独立的测试记录检查规则（不是这位玩家的）', th_case: '测试情形', th_result: '结果',
      cases: { one: '第 23 天 1 次“倒得正好”', two_days: '第 23、24 天共 5 次“倒得正好”', three_days: '第 23、24、25 天共 5 次“倒得正好”', repeat: '同上，第 26 天再倒 3 次“正好”' },
      res_locked: '不解锁', res_unlocked: '解锁一次（{day}）', res_once: '仍然只解锁一次（不会再颁一次）',
      preview_h: '准备好的颁奖内容（以后的内容，目前不在任何场景里）'
    },
    future: {
      setup: '走进驾驶台时，你发现舱壁上新贴了一张用富余海图纸裁成的方片。Marek 在旁边若无其事地看着仪表，Sam 从笔记本后抬起头，憋着笑。',
      lines: [
        { text: '别看我，船长。我只是在场作证。字是 Sam 写的，胶带是 Marek 找来的。' },
        { text: '不管船怎么晃，你都能倒到杯口，台面一滴不洒。我们觉得这值得上墙。' },
        { text: '省得我们跟在后面擦。继续保持。' }
      ],
      certificate: '“鸬鹚号”· 驾驶台嘉奖\n海上稳手咖啡师\n授予船长\n在颠簸海况下稳稳倒满，餐厅台面滴水未洒。\nC. Lin · M. Kovač · S. Holloway',
      certificate_note: '（角落里，Sam 画了一条倾斜的小船和一只水平如镜的杯子。）',
      memory: { title: '海上稳手咖啡师', text: '船员们贴在驾驶台墙上的一张手写嘉奖，纪念你在摇晃的海面上倒水不洒。Sam 在角落画了一只端平的杯子。' }
    }
  }
} };
