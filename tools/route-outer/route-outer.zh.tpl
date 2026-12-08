/* content/route-outer.zh.js */
/* Northlight — Outer Pelagic（外海）: 简体中文。与 content/route-outer.js 的 id 一一对应；只放这条航线自己的文字。
   文字取自 V3.3 双语字符串表，请勿在此改写；名称按游戏已有写法统一（驾驶台、前甲板、2 号货舱、海底门、Cormorant 号、Meridian 岬、Northlight 研究站、第 N 天）。 */
window.VOYAGE_I18N = { zh: {
  scenes: {
    d24_outer: {
      day: '第 24 天', place: 'Outer Pelagic · 外海', time: '早晨',
      title: { kicker: '第 24 天 · 早晨', text: 'OUTER PELAGIC 外海航线' },
      linger: { caption: '开阔的海面一直延伸到天边。前方看不到陆地。', button: '结束预览' },
      end: { kicker: '试玩预览到此结束', text: '第 24 天', sub: '这一天的工作和结果不在这个版本里。' }
    },
    outer_d24_dawn: { day: '第 24 天', place: '驾驶台', time: '船时 06:15' },
    outer_d24_handover: { day: '第 24 天', place: '驾驶台', time: '船时 07:45' },
    outer_d24_walk_bridge: { day: '第 24 天', place: '驾驶台', time: '船时 08:00',
      hotspots: { outer_board_d24: '打开今天的派工板（09:00）', outer_door_deck: '舱门 · 去前甲板', outer_stairs_mess: '楼梯 · 下到餐厅' } },
    outer_d24_walk_deck: { day: '第 24 天', place: '前甲板', time: '船时 08:00', back: '返回驾驶台',
      hotspots: { outer_claire_sketchbook: 'Claire 的素描本', outer_spot_fulmars: '海面与管鼻鹱' } },
    outer_d24_walk_mess: { day: '第 24 天', place: '餐厅', time: '船时 08:00', back: '回到驾驶台',
      hotspots: { outer_coffee_corner: '咖啡角', outer_wall_d24: '照片墙' } },
    outer_d24_board: { day: '第 24 天', place: '驾驶台', time: '船时 09:00' },
    outer_d24_1030: { day: '第 24 天', place: '驾驶台', time: '船时 10:30', title: { text: '船时 10:30', sub: '内部通话' } },
    outer_d24_1400: { day: '第 24 天', place: '驾驶台', time: '船时 14:00', title: { text: '船时 14:00', sub: '交接' } },
    outer_d24_noon: { day: '第 24 天', place: '驾驶台', time: '船时 12:00', title: { text: '船时 12:00', sub: '风浪加大' } },
    outer_d24_results: { day: '第 24 天', place: '驾驶台', time: '船时 15:45', title: { text: '船时 {{dayResultsTo}}', sub: '工作结果' } },
    outer_d24_summary: { day: '第 24 天', place: '驾驶台', time: '船时 17:45' },
    outer_d24_dusk: { day: '第 24 天', place: '前甲板', time: '黄昏', back: '结束今日，进入夜班交接',
      hotspots: { outer_spot_sunset: '拍下北方日落', outer_sam_camera: '和拿相机的 Sam 聊两句', outer_wall_dusk: '去餐厅看看照片墙' } },
    outer_d25_walk_bridge: { day: '第 25 天', place: '驾驶台', time: '船时 08:00',
      hotspots: { outer_board_d25: '打开今天的派工板（09:00）', outer_door_deck_d25: '舱门 · 去前甲板', outer_stairs_mess_d25: '楼梯 · 下到餐厅' } },
    outer_d25_walk_deck: { day: '第 25 天', place: '前甲板', time: '船时 08:00', back: '返回驾驶台', hotspots: { outer_spot_mist: '清晨海雾与远海' } },
    outer_d25_walk_mess: { day: '第 25 天', place: '餐厅', time: '船时 08:00', back: '回到驾驶台', hotspots: { outer_wall_d25: '照片墙' } },
    outer_d25_evening_mess: { day: '第 25 天', place: '餐厅', time: '傍晚', back: '回到驾驶台', hotspots: { outer_sam_film: 'Sam', outer_wall_eve: '照片墙' } },
    outer_d24_night: { day: '第 24 天', place: '驾驶台', time: '傍晚' },
    outer_d25_morning: { day: '第 25 天', place: '驾驶台', time: '船时 07:30', title: { kicker: 'Outer Pelagic 外海航线', text: '第 25 天', sub: '船时 07:30' } },
    outer_d25_board: { day: '第 25 天', place: '驾驶台', time: '船时 09:00' },
    outer_d25_radio: { day: '第 25 天', place: '驾驶台', time: '船时 11:30', title: { text: '船时 11:30', sub: '通联窗口' } },
    outer_d25_results: { day: '第 25 天', place: '驾驶台', time: '船时 15:45', title: { text: '船时 {{dayResultsTo}}', sub: '工作结果' } },
    outer_d25_evening_bridge: { day: '第 25 天', place: '驾驶台', time: '傍晚',
      hotspots: { outer_jonas_talk: 'Jonas', outer_night_log: '写夜班航行日志', outer_stairs_mess_eve: '楼梯 · 下到餐厅' } },
    outer_d25_log: { day: '第 25 天', place: '驾驶台', time: '傍晚',
      end: { kicker: '这个版本到此为止', text: '第 25 天', sub: '第 26 天还不在这个版本里。航程继续向北。' } }
  },
  notes: {
/*NOTES*/
  },
  dialogues: {
/*DIALOGUES*/
  },
  prompts: {
/*PROMPTS*/
  }
} };
