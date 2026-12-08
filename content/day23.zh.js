/* content/day23.zh.js */
/* content/day23.zh.js */
/*
 * Voyage Game — 第 23 天中文版（Day 23 Chinese, 与 content/day23.js 一一对应）
 *
 *   scenes.<场景 ID>      day / place / time、标题卡 title（d23_1730 另有 title_wx；d23_1800 另有 end_outer / end_inner 结束卡）、热点 hotspots、返回按钮 back
 *   dialogues.<对话 ID>   与英文同序的数组；每项可有 text / note / as（as：说话人名字，用于船长）；选项写在 choice.<选项 ID> 里，含 text 和 then
 *   notes.<ID>            文件和证据卡的 heading / text
 *   art.<键>              画面里的文字
 *   ui.<键>               引擎界面文字
 *   day23.*               海图桌、船长手记、18:00 选航线和决策记录用到的文字
 * 某一项缺失时自动显示英文。人物名、船名和地名保持英文：Claire、Marek、Sam、Jonas、Cormorant、Northlight、
 * Meridian、Sherrard、Outer Pelagic、Haldor、Northern Star、44-North。
 * 2026-10-24 理解度修订：决策相关的台词改成不需要航海背景也能听懂的说法；2 号货舱按规格书写成约 6 毫米的左右晃动；
 * 海底门分两步（清洗滤网、检查冷却水流量）。
 */
window.VOYAGE_I18N = window.VOYAGE_I18N || {};
window.VOYAGE_I18N.zh = {
  prompts: {
    d23_photo_photo_d23_morning_watch: '清晨的甲板',
    d23_wall_empty: '软木板上只留着几枚空图钉与一张旧航线备忘条。',
    d23_tour: '九点开工前，你可以在船上走动，和船员交谈。',
    'd23_tour:door_deck': '去前甲板和 2 号货舱',
    'd23_tour:stairs_mess': '下到餐厅',
    'd23_tour:claire_talk': '可以和船员交谈',
    'd23_tour:chart_table': '准备好了，在这里安排今天的工作',
    'd23_deck_tour:hold2_below': '下到 2 号货舱',
    'd23_deck_tour:hold2_hatch': '检查记录',
    'd23_deck_tour:sam_talk': '和 Sam 交谈',
    d23_journal: '准备好了，就打开船长手记，安排今天的工作。'
  },
  label: '简体中文',

  scenes: {
    d23_brief: {
      day: '第 23 天', place: '驾驶台', time: '船时 08:00',
      title: { kicker: 'Cormorant 号 · 距离 Northlight 还有五天', text: '第 23 天', sub: '船时 08:00 · 晨间简报' }
    },
    d23_bridge: {
      day: '第 23 天', place: '驾驶台', time: '船时 08:30',
      title: { text: '船时 08:30', sub: '九点前还有一点时间' },
      hotspots: {
        chart_table: '船长手记 · 今天的工作', desk_chart: '海图 · 打开航海图', night_log: '夜班值班日志 · Jonas', claire_talk: 'Claire',
        weather_fax: '气象传真', camera: 'Sam 的相机', peach_label: '黄桃罐头标签', door_deck: '舱门 · 去前甲板',
        stairs_mess: '楼梯 · 下到餐厅'
      }
    },
    d23_mess: {
      day: '第 23 天', place: '餐厅', time: '船时 08:30',
      back: '回到驾驶台',
      hotspots: { mess_door_wheelhouse: '舱门 · 返回驾驶台', mess_coffee_corner: '茶水角 · 倒一杯', marek_talk: 'Marek', mess_thermos: 'Marek 的保温壶', d23_wall: '照片墙' }
    },
    d23_deck: {
      day: '第 23 天', place: '前甲板', time: '船时 08:30',
      back: '返回驾驶台',
      hotspots: { horizon: '眺望海平线', hold2_hatch: '2 号货舱舱口 · 检查记录', hold2_below: '下到 2 号货舱', sam_talk: 'Sam', d23_spot_morning_watch: '拍照 · 清晨的甲板' }
    },
    // d24_outer / d24_inner: content/route-outer.zh.js and content/route-inner.zh.js
    d23_hold2: {
      day: '第 23 天', place: '2 号货舱 · 甲板下层', time: '船时 08:30',
      back: '回到前甲板',
      hotspots: { h2_racks: '货架', h2_supports: '支撑架', h2_record: '2 号货舱检查记录 · 再看一遍', h2_pouch: '文件袋', h2_ladder: '梯子 · 回到前甲板' }
    },
    d23_chart: {
      day: '第 23 天', place: '海图桌', time: '船时 09:00',
      title: { text: '开工', sub: '船时 09:00 → 14:00' }
    },
    d23_1400: {
      day: '第 23 天', place: '驾驶台', time: '船时 14:00',
      title: { text: '船时 14:00', sub: '报告' }
    },
    d23_1730: {
      day: '第 23 天', place: '驾驶台', time: '船时 17:30',
      title: { text: '船时 17:30', sub: '结果' },
      title_wx: { text: '船时 17:45', sub: '天气情况' }
    },
    d23_1800: {
      day: '第 23 天', place: '驾驶台', time: '船时 18:00',
      title: { kicker: '船时 18:00', text: 'MERIDIAN 岬', sub: '选择航线' },
      end_outer: { kicker: '船时 18:00 · Meridian 岬', text: 'OUTER PELAGIC 外海航线', sub: '已转向开阔海面 · 第 23 天结束' },
      end_inner: { kicker: '船时 18:00 · Meridian 岬', text: 'SHERRARD 海峡', sub: '已转向内侧水道 · 第 23 天结束' }
    }
  },

  dialogues: {
    obs_horizon: [{ text: '灰色的海一直铺到天边。眼前看不出明天会怎样。' }],
    d23_photo_morning_watch: [
      { choice: {
          take: { text: '拍一张留念（共用相纸余 {{sharedFilmRemaining}} 张）' },
          no_film: { text: '相纸已用完（静静看一会儿）' },
          skip: { text: '先不拍，返回甲板' }
        } }
    ],
    obs_h2_racks: [{ text: '过道两侧的仪器箱都用绑带固定在货架上。' }],
    obs_h2_supports: [{ text: '支架和固定件都在这儿。牢不牢靠，光看一眼还说不准。' }],
    obs_h2_pouch: [{ text: '放货舱文件的袋子。检查记录挂在上面的舱口。' }],
    obs_thermos: [{ text: 'Marek 的保温壶放在杯子旁边。' }],
    briefing: [
      { text: '早，船长。今晚六点到 Meridian 岬，到那里就得定航线。' },
      { text: '走外海更快，但遇上大浪没有遮挡；走 Sherrard 海峡避风，不过起雾会拖慢我们。另外，今天活儿多，人手不够。' },
      { text: 'Jonas 昨晚听到前面有敲击声。我想查一下 2 号货舱。' },
      { text: '海水进水口的检查也拖着没做。已经列在今天的工作里了。' }
    ],

    ask_claire: [
      { prompt: '问 Claire',
        choice: {
          night: { text: '昨晚的敲击声你听到了吗？', then: [{ text: '没有，我在船尾睡觉。不过 Jonas 记得很仔细，夜班值班日志就在海图桌上。' }] },
          weather: { text: '这次的天气，我们有多大把握？', then: [{ text: '不太有把握。气压在慢慢往下掉，44-North 号浮标从昨天起就没动静了。在外面有人报告之前，我们手里只有一份过时的预报和一种感觉。' }] },
          fax: { text: '电台旁那张气象传真有用吗？', then: [
            { text: '那张是 Haldor 南部海区的，不是我们现在所在的海区，而且警报第 21 天就过期了。' },
            { text: '旧预报能看出坏天气之前往哪儿走，别拿它当今天的天气就行。' }] },
          jonas: { text: 'Jonas 最近怎么样？', then: [{ text: '挺好的。他说只有值夜班的时候，才没人打断他说话。' }] },
          leave: { text: '先不聊了' }
        } }
    ],

    go_plan: [
      { prompt: '海图桌',
        choice: {
          now: { text: '现在就安排今天的工作。', then: [{ text: '你把海图摊开。快九点了。' }] },
          later: { text: '先不急，我再四处看看。', then: [{ text: '离九点还有一点时间。' }] }
        } }
    ],

    ask_sam: [
      { prompt: '问 Sam',
        choice: {
          hold2: { text: '2 号货舱，你担心的是什么？', then: [
            { note: '朝舱口点了点头', text: '3 号货架最重，放的是光谱仪外壳。要是有什么东西会移位，就是它。' },
            { text: '检查记录挂在舱口上。第 16 天以后我就没下去过。' }] },
          knock: { text: 'Jonas 说的敲击声，你怎么看？', then: [
            { text: '前面、甲板下面？那要么是我的货架，要么是锚链。锚链舱就在 2 号货舱正前方。' },
            { text: '在上面我说不准是哪一个。' }] },
          camera: { text: '说说你的相机……', then: [
            { text: '船长，我把即时成像相机带来了。剩下的航程我们一共有十张相纸，一起用。' },
            { text: '要是看到什么值得留念的，就拍张照片吧。每张照片用掉一张相纸。' },
            { text: '拍好的照片可以贴在餐厅里。等这趟航程结束，也能留下一些回忆。' }] },
          camera_left: { text: '相纸还剩多少？', then: [{ text: '船长，十张相纸还剩 {{sharedFilmRemaining}} 张。每张照片用掉一张。' }] },
          leave: { text: '先不聊了' }
        } }
    ],
    ask_marek: [
      { prompt: '问 Marek',
        choice: {
          strainers: { text: '主机的活儿要多久？', then: [
            { note: '用抹布擦着手', text: '滤网不太脏的话，一上午。检查冷却水流量要一下午。' },
            { text: '2 号货舱是 Sam 的事。等到需要扳手的时候，才轮到我。' }] },
          knock: { text: '你听到敲击声了吗？', then: [
            { text: '什么都没听见。机舱比前面任何地方都吵。' },
            { text: '遇上长涌，锚链在锚链舱里就会这么响。从第 3 天起一直这样。' },
            { text: '也可能是别的东西。Jonas 不是会瞎编的人。' }] },
          peaches: { text: '黄桃罐头已经空了啊。', then: [{ text: '二十点整过的北纬 62 度，二十点半就吃光了。有些传统得守着。' }] },
          leave: { text: '先不聊了' }
        } }
    ],

    /* 14:00 · 2 号货舱的报告（每种合法安排恰好一段） */
    mid_h2_unchecked: [
      { text: 'Sam 在海图桌旁停下脚步。' },
      { text: '2 号货舱的支架我们还没好好检查过。我说不准它们有没有松。' }
    ],
    mid_hold2_slack: [
      { text: 'Sam 两步并作一步爬上梯子。' },
      { text: '船长，我在 2 号货舱发现一个货物支架有 6 毫米的间隙。船一摇晃，它就左右挪动。' },
      { text: '检查设备我在行，但重活得靠 Marek。没有他，我没法把那个支架完全固定好。' }
    ],
    d23_h2_chalk: [
      { text: '我也在甲板上标了 H2-01 现在的位置。之后要是动了，至少有个对照。' }
    ],
    mid_hold2_slack_capt: [
      { text: '13:50，2 号货舱。Sam 用手电筒沿着 3 号货架照过去，停在其中一个支架上。' },
      { text: '就是这儿。6 毫米的间隙。船每摇一下，它就左右挪一下。' },
      { text: '重活得靠 Marek。没有他，我们没法把那个支架完全固定好。' }
    ],
    /* 14:00 · 额外工作分支（Marek 09:00 没有主要任务）：Sam 讲发现和理由，Marek 回应。不重复细节，也不说日常工作被机制性推迟。 */
    mid_extra_slack: [
      { text: 'Sam 两步并作一步爬上梯子。' },
      { text: '有一个货物支架有 6 毫米的间隙。我能拧紧的都拧紧了，但得用 Marek 的工具。' },
      { note: '在机舱电话里', text: '船长，今天没给我安排主要工作，不过我的日常巡检还得做。' },
      { note: '在机舱电话里', text: '不过要是那个支架在动，最好在遇上大浪之前处理好。你来定。' }
    ],
    mid_extra_slack_capt: [
      { text: '13:50，2 号货舱。Sam 用手电筒沿着 3 号货架照过去，停在其中一个支架上。' },
      { text: '就是这儿。6 毫米的间隙。我们能拧紧的都拧紧了，但得用 Marek 的工具——得让他下来替你。' },
      { note: '在机舱电话里', text: '船长，今天没给我安排主要工作，不过我的日常巡检还得做。' },
      { note: '在机舱电话里', text: '不过要是那个支架在动，最好在遇上大浪之前处理好。你来定。' }
    ],
    mid_hold2_ok: [
      { text: 'Sam 从驾驶台门口探身进来。' },
      { text: '2 号货舱的支架都很牢。我检查了每个固定点，看不出有松动。' },
      { text: '不过这还是说明不了 Jonas 昨晚到底听到了什么。' }
    ],
    mid_hold2_ok_capt: [
      { text: '12:30，2 号货舱。你拿着手电筒，Sam 把 3 号货架的每个支架都检查了一遍。' },
      { text: '没有松动。每个固定点上的支架都很牢。' },
      { text: '不过这还是说明不了 Jonas 昨晚到底听到了什么。' }
    ],
    mid_h2_team_slack: [
      { text: 'Sam 和 Marek 从前甲板上来，Marek 还提着工具包。' },
      { text: '我们发现一个货物支架有 6 毫米的间隙。船一摇晃，它就左右挪动。' },
      { text: '两条绑带松了，一个甲板固定件也松了。我把固定件重新拧紧，我们又拧紧了绑带，还加了一道绑扎。' },
      { text: '暂时固定住了，仪器看起来也没受损。' }
    ],
    mid_h2_team_ok: [
      { text: 'Sam 和 Marek 从前甲板上来，Marek 还提着工具包。' },
      { text: '2 号货舱的支架都很牢。我们检查了每个固定点，看不出有松动。' },
      { text: '甲板固定件也都是紧的。' },
      { text: '所以这还是说明不了 Jonas 昨晚听到了什么。' }
    ],
    mid_h2_marek_slack: [
      { text: 'Marek 一边擦手一边走上来。' },
      { text: '2 号货舱，3 号货架。两条绑带松了，一个支架下面的甲板固定件也松了，左右能晃大约 6 毫米。' },
      { text: '固定件已经拧紧，绑带也紧了。仪器箱我没打开，那得 Sam 来决定。' }
    ],
    mid_h2_marek_ok: [
      { text: 'Marek 一边擦手一边走上来。' },
      { text: '3 号货架的固定件和绑带都是紧的，没有东西在动。' },
      { text: '仪器箱我没打开，那得 Sam 来决定。' }
    ],

    /* 14:00 · 唯一一次条件调整：调走 Marek 的代价，以及之后的口头确认 */
    mid_marek_cost: [
      { note: '在机舱电话里', text: '滤网我已经清好了，但冷却水流量还没查。现在把我叫走，主机的活儿就只做了一半。' }
    ],
    rev_moved: [
      { as: '船长', text: '主机的活儿先放一放，Marek。Sam 需要你帮忙固定货物。' },
      { note: '在机舱电话里', text: '明白。不过要是走内侧水道，别忘了还有活儿没做完。' }
    ],
    rev_moved_capt: [
      { as: '船长', text: '主机的活儿先放一放，Marek。Sam 需要你帮忙固定货物。' },
      { note: '在机舱电话里', text: '明白。不过要是走内侧水道，别忘了还有活儿没做完。' },
      { text: '你把 2 号货舱的位置交给 Marek，回到驾驶台做日常值班。' }
    ],
    rev_kept: [
      { as: '船长', text: '把主机的活儿做完，Marek。Sam，继续盯着那个货物支架。' },
      { text: '我会盯着的。但那个支架还是没有固定好。' }
    ],
    rev_extra_accept: [
      { as: '船长', text: 'Marek，今天下午你去 2 号货舱。那个支架还需要加固。' },
      { note: '在机舱电话里', text: '行。不过日常巡检得往后延，海水进水口那边也还悬着。' },
      { text: '我跟你一起下去。' }
    ],
    rev_extra_accept_capt: [
      { as: '船长', text: 'Marek，今天下午你去 2 号货舱。那个支架还需要加固。' },
      { note: '在机舱电话里', text: '行。不过日常巡检得往后延，海水进水口那边也还悬着。' },
      { text: '你把 2 号货舱的位置交给 Marek，回到驾驶台做日常值班。' }
    ],
    rev_extra_decline: [
      { as: '船长', text: '先放着吧，Marek。选航线的时候，我会把这事算进去。' },
      { note: '在机舱电话里', text: '明白。只是别把它当成已经修好了。' },
      { text: '今天下午我会盯着它。' }
    ],


    /* 17:30 · 额外工作分支：只说已经确定的加固工作，没有新的检查或测量 */
    end_extra_done: [
      { text: 'Marek 和 Sam 一起从楼梯走上来。' },
      { text: '绑带拧紧了，甲板固定件也紧固好了，支架上还加了一道绑扎。海水进水口还是早上的样子。' }
    ],
    end_extra_declined: [
      { text: '今天下午我们发现那个支架在动。我能拧紧的都拧紧了，但它还没有真正加固。' }
    ],

    /* 17:30 · 主机的活儿实际做到了哪一步 */
    end_sc_done: [
      { text: 'Marek 从楼梯走上来。' },
      { text: '滤网清好了，冷却水流量也查过了。主机的活儿做完了。' }
    ],
    end_sc_interrupted: [
      { text: 'Marek 从楼梯走上来。' },
      { text: '滤网清好了，但冷却水流量还没查。主机的活儿没做完。' }
    ],
    end_sc_none: [
      { text: 'Marek 从楼梯走上来。' },
      { text: '今天没人碰过海水进水口。滤网和冷却水流量都还是早上的样子。' }
    ],

    evening: [
      { text: '17:30。离 Meridian 岬还有半小时。水壶又烧上了。' },
      { text: '六点到 Meridian 岬，船长。到那时我们知道多少，就凭多少来决定。' }
    ],

    /* 17:45 · Claire 只汇总今天实际拿到的天气信息 */
    wx_full: [
      { text: '我们有自己的气压记录，还有我跟 Northern Star 号的那通电话，船长。我都摊在海图桌上了。' },
      { text: '我们有自己的气压记录，还有你跟 Northern Star 号的那通电话，船长。我都摊在海图桌上了。' }
    ],
    wx_log_coast: [
      { text: '我们自己的气压记录，还有 Sam 抄下来的岸台广播。都在海图桌上。' }
    ],
    wx_log_only: [
      { text: '今天只有我们自己的气压记录，外面没联系上任何人。你看看。' },
      { text: '今天只有 Sam 记的气压，外面也没联系上任何人。你看看。' }
    ],
    wx_ns_only: [
      { text: '今天我们自己没记气压，船长。只有我跟 Northern Star 号的那通电话，都在这儿。' },
      { text: '今天我们自己没记气压，船长。只有你跟 Northern Star 号的那通电话，都在这儿。' }
    ],
    wx_coast_only: [
      { text: '今天没记气压，Sam 也没联系上任何船。只有他抄下来的岸台广播。' }
    ],
    wx_none: [
      { text: '我们用的还是过时的天气报告，船长。今天没有记录到、也没有听到新的情况。' }
    ],

    route_base: [
      { text: '到 Meridian 岬了，船长。该做决定了。' },
      { text: 'Outer Pelagic 外海航线更快，能多留点时间余量，但外海风浪可能更大。' },
      { text: 'Sherrard 海峡水面更平静，但雾可能拖慢我们，浑浊的水也会让主机更吃力。' }
    ],
    route_cargo_unsecured: [{ text: '我们发现一个货物支架松了，到现在还没完全固定好。海浪大的话，情况可能更糟。' }],
    route_cargo_resecured: [{ text: '支架已经固定好了。这能降低风险，但大浪还是可能损坏设备。' }],
    route_cargo_resecured_marek: [{ text: 'Marek 把支架固定好了。这能降低风险，不过仪器本身我还没看过。' }],
    route_cargo_ok: [{ text: '支架检查过了，没问题。这样稳妥不少，但大浪对精密仪器还是很伤。' }],
    route_cargo_ok_marek: [{ text: 'Marek 说支架都是紧的。这样稳妥不少，不过仪器我还没看过，大浪对它们来说也很伤。' }],
    route_cargo_unknown: [{ text: '我们还是不知道支架有没有松。要是去开阔海面，这又多了一个不确定因素。' }],
    route_engine_done: [{ text: '冷却系统已经检查过了。走内侧水道我们准备得更充分，不过什么都不能打包票。' }],
    route_engine_open: [{ text: '主机的维护还没做完。要是走内侧水道，记着这一点。' }],
    route_radio: [{ text: '不管走哪条，Northern Star 号明早六点半都会在电台上等我们。' }],
    route_go_outer: [
      { as: '船长', text: '好。按新航向转舵。' },
      { text: 'Cormorant 号转离海岸，驶向开阔的海面。' }
    ],
    route_go_inner: [
      { as: '船长', text: '好。按新航向转舵。' },
      { text: 'Cormorant 号转向陆地，驶向 Sherrard 海峡的入口。' }
    ]
  },

  notes: {
    EV_BRIEFING: { heading: '船长笔记 · 08:00 简报',
      text: '第 23 天。Northlight 交货期限：第 28 天。\n18:00 到 Meridian 岬：选择航线。外海（Outer Pelagic）或内侧水道（Sherrard 海峡）。\n外海航线：更快，但更容易受大浪影响。Sherrard 海峡：相对避风，但起雾可能拖慢我们。明天的情况现在还说不准。\n天气：最新的报告已经过时。44-North 号浮标从昨天起没有数据。可能要变天，具体在哪里、什么时候不清楚。\nJonas：前部、甲板下方有敲击声，约 03:10 至 03:40。来源不明。\nSam：想检查 2 号货舱。仪器精密；支架上次检查是第 16 天。\nMarek：主机的海水滤网（海底门）早该清理，冷却水流量也没查。只能由他来做。走内侧水道时，泥沙可能堵住滤网，加重主机冷却的负担。\nClaire 可以用电台联系更远处的船。驾驶台这边可以有人记下我们自己的气压读数。\n今天每人一件主要工作。' },
    EV_NIGHT_LOG: { heading: '夜班值班日志 · 第 22–23 天 · Jonas',
      text: '23:00  西北风 4 级。轻浪。气压表 1018。航行灯正常。\n01:30  左舷远处有一艘船，向南行驶。未联系。\n03:10  西北长涌，约 2 米。前部甲板下方有敲击声，只在大幅横摇时出现。像是金属声。大概十几次，可能更多。\n03:25  拿手电筒去前面看了。甲板上没有松动的东西，舱口都关着。分不清声音从哪里来。\n03:40  停了。涌浪减弱。\n05:00  气压表 1016。烧上水壶。  — J.' },
    EV_HOLD2_TAG: { heading: '2 号货舱舱口 · 检查记录',
      text: '2 号货舱 — 科学仪器\n检查记录\n第 16 天 · 已检查支架、绑带和紧固器。全部紧固。 — Sam\n\n下面用铅笔写着：3 号货架很重 — 每周检查紧固器',
      card: { kicker: '2 号货舱 · 检查记录', source: '第 16 天 · Sam', foundLabel: '当时的发现', finding: '全部紧固',
        detail: 'Sam 检查了支架、绑带和紧固器，没有发现松动。',
        pencilLabel: '铅笔备注', pencil: '3 号货架：很重。每周检查紧固器。',
        artAlt: '2 号货舱货物支撑架的铅笔线稿：立柱、交叉斜撑和货箱。' } },
    EV_OLD_FAX: { heading: '气象传真 · 贴在电台旁边',
      text: '大风警报\nHALDOR 南部海区\n发布时间  第 20 天 0600Z\n有效期至  第 21 天 1800Z\n预计稍后有 8 级西南大风。\n海况：大浪，局部巨浪。\n\n（这份传真上没有接收时间。）',
      inspect: {
        hint: '点一下传真上的某一行，可以看得更清楚。',
        close: '把传真放回去',
        regions: {
          area: { label: '海区', note: '这份警报只写了一个海区：HALDOR 南部海区。晨会上今天的计划：18:00 到达 Point Meridian。' },
          issued: { label: '发布时间', note: '第 20 天 0600Z 发布（Z 指协调世界时 UTC；传真上没有船时）。今天是第 23 天。' },
          valid: { label: '有效期', note: '有效期到第 21 天 1800Z。今天是第 23 天。' },
          forecast: { label: '预报与海况', note: '预计稍后有 8 级西南大风；海况大浪，局部巨浪。这是针对上面印的海区和时段的预报。' },
          receipt: { label: '接收时间', note: '这份传真没有写明是什么时候在船上收到的。' }
        }
      } },
    NOTE_CAMERA: { heading: 'Sam 的相机', text: 'SAM——不许再拍海鸥了。\nSam 的即时成像相机，就放在电台旁边。' },
    NOTE_PEACH: { heading: '黄桃罐头标签', text: '到达北纬 62° 之前禁止开启。不得用于偿还扑克赌债。\n新添的铅笔字：20:00 越过北纬 62°。20:30 罐头已空。 — M.' },

    EV_WX_CLAIRE: { heading: '气压记录 · 第 23 天 · Claire',
      text: '观察到\n09:00  气压 1015.6 百帕 · 湿度 79%\n11:00  1014.7 百帕 · 83%\n13:00  1013.8 百帕 · 86%\n西北风 4 级，到 13:00 增强到 5 级。\n\n估计\n气压稳定下降，每两小时略少于 1 百帕。天气系统在靠近。\n\n未知\n最糟的天气会在哪里、什么时候到。44-North 号浮标仍然没有数据。 — C.' },
    EV_WX_CAPTAIN: { heading: '气压记录 · 第 23 天 · 船长',
      text: '观察到\n09:00  气压 1015.6 百帕 · 湿度 79%\n11:00  1014.7 百帕 · 83%\n13:00  1013.8 百帕 · 86%\n西北风 4 → 5 级。\n\n未知\n最糟的天气会在哪里、什么时候到。' },
    EV_WX_SAM: { heading: '气压记录 · 第 23 天 · Sam',
      text: '观察到\n09:00  气压 1015.6 百帕 · 湿度 79%\n11:00  漏记了，抱歉\n11:40  1014.4 百帕 · 84%\n13:00  1013.8 百帕 · 86%\n风好像变大了？ — S.' },
    EV_RADIO_CLAIRE: { heading: '电台 · 13:10 · 渔船 Northern Star 号 · Claire',
      text: 'Northern Star 号报告\n在我们西北方约 60 海里处起网。\n西北涌浪，目前 2 米。对方船长估计明天傍晚外海会到 3 米。\n他们的气压表从黎明起降了 4 百帕。\n\n约定\n明天船时 06:30 电台联络。 — C.' },
    EV_RADIO_CAPTAIN: { heading: '电台 · 13:10 · 渔船 Northern Star 号 · 船长',
      text: 'Northern Star 号报告\n在我们西北方约 60 海里处。\n西北涌浪，目前 2 米，还在增大。\n他们的气压表从黎明起一直在降。\n对方船长忙着起网，没时间再约下次通话。' },
    EV_RADIO_SAM: { heading: '电台 · 12:40 · 岸台 · Sam',
      text: '没联系上任何船。\n岸台例行广播：“中浪，外海稍后转大浪。能见度良好。”\n没说“稍后”是什么时候。 — S.' },
    EV_HOLD2_FOUND: { heading: '2 号货舱 · 13:50 · Sam',
      text: '观察到\n3 号货架的一个支架，船摇晃时会左右挪动约 6 毫米。\n两个绑带紧固器松了；支架下面的甲板固定件在松动。\n紧固器已用手拧紧。甲板固定件需要工具。还没有完全固定。\n仪器箱干燥，未见损伤。\n\n可能的后果\n大幅摇晃时，科学设备可能移位。\n\n未知\n货物是否真的会受损。' },
    EV_HOLD2_FOUND_CAPT: { heading: '2 号货舱 · 13:50 · Sam 和船长',
      text: '观察到\n3 号货架的一个支架，船摇晃时会左右挪动约 6 毫米。\n两个绑带紧固器松了；支架下面的甲板固定件在松动。\n紧固器已用手拧紧，并在 3 号货架上横加一道绑扎。甲板固定件需要工具。还没有完全固定。\n仪器箱干燥，未见损伤。\n\n可能的后果\n大幅摇晃时，科学设备可能移位。\n\n未知\n货物是否真的会受损。' },
    EV_D23_H2_CRATE_REFERENCE: { heading: '2 号货舱 · 第 23 天 · Sam',
      text: '参照标记\n在甲板上沿 H2-01 号箱现在的位置画了一道粉笔线。\n检查支架时画的，留着以后对照。\n\n不是测量值\n这道线只表示箱子今天放在哪里。它和 3 号货架支架的晃动是两条记录。' },
    EV_HOLD2_MAREK: { heading: '2 号货舱 · 13:30 · Marek',
      text: '观察到\n3 号货架：两个绑带紧固器松了，一个支架下面的甲板固定件在松动。左右能晃约 6 毫米。\n\n已完成\n甲板固定件已重新紧固，紧固器已重新拧紧。晃动消除了。\n没打开仪器箱。那得 Sam 来决定。\n\n未知\n箱子里仪器的状况。' },
    EV_HOLD2_TEAM: { heading: '2 号货舱 · 12:20 · Sam 和 Marek',
      text: '观察到\n3 号货架的一个支架原先能左右晃约 6 毫米：两个绑带紧固器松了，甲板固定件在松动。\n\n已完成\n甲板固定件已重新紧固，紧固器已重新拧紧，3 号货架加了一道绑扎。\n仪器箱干燥，未见损伤。\n\n可能的后果\n加固降低了风险。大幅摇晃仍可能让精密设备受力。\n\n未知\n遇到大浪时是否会有损伤。' },
    EV_HOLD2_OK: { heading: '2 号货舱 · 12:30 · Sam',
      text: '观察到\n支架看起来固定良好。绑带张力正常；没有任何移动。\n仪器箱干燥。\n\n可能的后果\n大幅摇晃仍可能影响精密设备。\n\n未知\nJonas 夜里听到的敲击声从哪里来。' },
    EV_HOLD2_OK_CAPT: { heading: '2 号货舱 · 12:30 · Sam 和船长',
      text: '观察到\n支架看起来固定良好。绑带张力正常；没有任何移动。\n仪器箱干燥。\n\n可能的后果\n大幅摇晃仍可能影响精密设备。\n\n未知\nJonas 夜里听到的敲击声从哪里来。' },
    EV_HOLD2_OK_TEAM: { heading: '2 号货舱 · 11:50 · Sam 和 Marek',
      text: '观察到\n支架看起来固定良好。绑带张力正常，甲板固定件紧固；没有任何移动。\n仪器箱干燥。\n\n可能的后果\n大幅摇晃仍可能影响精密设备。\n\n未知\nJonas 夜里听到的敲击声从哪里来。' },
    EV_HOLD2_OK_MAREK: { heading: '2 号货舱 · 11:20 · Marek',
      text: '观察到\n3 号货架：甲板固定件和绑带紧固器都是紧的。没有东西在动。\n没打开仪器箱。那得 Sam 来决定。\n\n未知\n箱子里仪器的状况，以及 Jonas 听到的敲击声从哪里来。' }
  },

  /* 画面里的文字 */
  art: {
    cork_peaches: '黄桃', log_closed: '日志', journal_closed: '手记', nightwatch: '夜班',
    // [opening redesign] moved from the parked day22.zh.js: the Day 23 mess art still uses them
    mess_sign: '驾驶台 ↑', tin_label: '黄桃', night_log: '夜班日志',
    chart_island: 'TERSKEL 岛', chart_cove: 'Terskel 海湾', chart_scale: '10 海里'
  },

  /* 引擎界面文字 */
  ui: {
    now: '现在', memory: '回忆', memory_tag: '回忆 · {where}',
    look: '查看周围', sound_on: '声音：开', sound_off: '声音：关', settings: '设置', test_data: '测试统计',
    fullscreen: '全屏', fullscreen_enter: '进入全屏', fullscreen_exit: '退出全屏',
    fullscreen_unavailable: '当前窗口无法使用全屏。可以在浏览器标签页中打开游戏后重试。',
    fullscreen_failed: '浏览器未能切换全屏模式。',
    start_kicker: 'Voyage Game · 第 23 天原型', start_title: '第 23 天',
    start_help: '先在船上四处看看、和船员聊聊，再到海图桌安排今天的工作。点击或轻触物品可以仔细查看；点击、轻触或按空格键推进对白。',
    start: '开始', rotate_tip: '提示：把手机横过来，画面会更大',
    history: '对话记录', auto: '自动播放', continue: '继续 ▸', placeholder: '占位内容', close: '关闭', back: '返回',
    you_said: '你：“{t}”', you: '你', your_reply: '你的回答', choose_reply: '请选择回答。',
    language: '语言', text_speed: '文字速度', slow: '慢', normal: '中', fast: '快', instant: '即时',
    auto_advance: '自动播放', off: '关', on: '开', sound: '声音', outlines: '交互描边', breathing: '呼吸', static: '静态',
    facilitator: '测试工具（主持人用）', test_mode: '测试模式',
    test_off_help: '测试模式会在顶部加上“测试统计”和“决策记录”两个按钮：本次游玩的计数、事件记录、隐藏的世界状态和多次游玩的对比。玩家测试时请保持关闭。在网址末尾加上 {code} 也能打开测试模式。',
    test_on_help: '本次已记录 {n} 条事件。记录只保存在当前页面里，刷新前请先复制。',
    test_data_btn: '测试统计', copy_log: '复制完整记录', recent_events: '最近事件', restart: '重新开始第 23 天', copied: '已复制',
    copy_blocked: '这里无法直接复制。请选中下面的文字后手动复制。',
    history_title: '对话记录', history_empty: '还没有对话。',
    sum_title: '测试统计', sum_finished: '第 23 天切片已完成。', sum_running: '第 23 天切片仍在进行中。',
    sum_note: '这些数字只描述这位玩家做了什么，不代表学到了多少；打开更多热点也不等于结果更好。',
    playtime: '游玩时长', target: '尚未设定设计目标', required: '主线交互次数', design_min: '设计最少 {n} 次',
    optional: '可选探索热点', none_opened: '未打开', dialogue: '对白', lines_adv: '推进 {n} 句', early: '{n} 句提前显示完整', median: '每句停留中位数 {s} 秒', auto_n: '{n} 句自动推进',
    reply: '选择的回答', hints: '提示', look_n: '查看周围 ×{n}', nudge_n: '闲置提示 ×{n}', back_btn: '返回按钮', empty_clicks: '空白处点击', lang_used: '使用语言',
    scene: '场景', time: '停留时间', not_started: '尚未开始'
  },

  /* 海图桌、船长手记、18:00 选航线、决策记录 */
  day23: {
    label: '第 23 天',
    crew: {
      CAPTAIN: { name: '船长', role: '指挥 · 航行决策 · 可以协助' },
      CLAIRE: { name: 'Claire', role: '航海 · 电台 · 天气' },
      MAREK: { name: 'Marek', role: '轮机 · 维修 · 木工' },
      SAM: { name: 'Sam', role: '科学货物 · 仪器' },
      JONAS: { name: 'Jonas', role: '夜间瞭望', note: '值完夜班在睡觉。白天不分配任务。' }
    },
    tasks: {
      MF_RADIO: { title: '电台：联系外海船只', desc: '设法联系更远处的船只，获取最新的海况和天气报告。',
        roles: { CLAIRE: '最合适', CAPTAIN: '可以做', SAM: '可以做' }, produces: '可能产生：证据', ifNone: '今天没有外海报告。',
        barks: {
          CLAIRE: '我去呼叫西边那几条渔船，看看谁在听。',
          SAM: '岸台广播我能抄下来。要让那些渔船船长开口，Claire 更在行。'
        } },
      HOLD2: { title: '2 号货舱检查与加固', cardDesc: '检查仪器支架。需要加固的就加固。', desc: '2 号货舱装着科学仪器，固定在支架上。船身大幅摇晃会让支架受力。检查支架，需要加固的就加固。',
        roles: { SAM: '负责', MAREK: '做重活', CAPTAIN: '只能协助' }, produces: '可能产生：证据、货物加固', ifNone: '2 号货舱今天不检查。',
        barks: {
          SAM: '我带测量工具下去。到两点我们就知道有没有东西移位。',
          MAREK: '要拧螺栓的我来拧。仪器箱归 Sam 管。'
        } },
      SEA_CHEST: { title: '海底门维护', cardDesc: '第一步：清洗海水滤网。第二步：检查冷却水流量。', desc: '海底门是主机冷却用的海水进水口，杂物会堵住水流。第一步：清洗海水滤网。第二步：检查冷却水流量。',
        roles: { MAREK: '专人负责' }, produces: '可能产生：维护结果', ifNone: '今天不清洗滤网，也不检查冷却水流量。',
        barks: { MAREK: '上午清滤网，下午查冷却水流量。交给我吧。' } },
      WX_LOG: { title: '本地天气记录', desc: '上午在驾驶台记录我们自己的气压和湿度读数。',
        roles: { CAPTAIN: '最合适', CLAIRE: '最合适', SAM: '可以做' }, produces: '可能产生：证据', ifNone: '今天没有气压记录。',
        barks: {
          CLAIRE: '我会把我们的气压读数和旧报告对照一下。',
          SAM: '读数我可以记。至于这些读数说明什么，更像是 Claire 的活儿。'
        } }
    },
    refusals: {
      SEA_CHEST: '只有 Marek 能做专业的主机维护。',
      MF_RADIO: '电台：Claire、船长或 Sam 都可以做。',
      WX_LOG: '天气记录：船长或 Claire；Sam 也可以。',
      HOLD2: '2 号货舱：Sam 负责，Marek 做重活，船长可以协助。',
      HOLD2_CAPTAIN_ALONE: '船长在 2 号货舱只能协助。请先安排 Sam 或 Marek。',
      JONAS: 'Jonas 值完夜班在睡觉，白天不分配任务。'
    },
    rules: [
      '每位船员每天只做一件主要工作，船长也一样。',
      '有些任务需要两个人。每个任务都写明了谁能负责、谁能帮忙。',
      '提前完成任务，并不会让人空出来去做第二件主要工作。',
      '如果有人从未完成的工作上被调走，已经实际完成的部分会保留，其余部分仍然没做。',
      '无论你怎么安排，日常值班和安全职责都会照常进行。',
      '一开工，船员就按安排干活。只有出现重要情况，才会调整安排。'
    ],
    h2model: {
      title: '2 号货舱 · 3 号货架的支架', stamp: '示意图 · 不按比例',
      open: '查看示意图', back: '回到卡片', back_route: '回到航线比较',
      views: { side: '侧视', iso: '斜视（四分之三）' },
      parts: { support: '支架', straps: '绑带和紧固器', fitting: '甲板固定件', crates: '仪器箱' },
      heads: { observed: '观察到', done: '已完成', open: '仍未解决', possible: '可能的后果', unknown: '未知', after: '今天下午' },
      hint: '选一个部件，看船员关于它报告了什么。',
      source: '来自卡片：{card}',
      move_seen: '左右约 6 毫米（观察到的）', move_before: '左右约 6 毫米（重新固定之前）',
      lashing: '加的绑扎',
      cards: {
        EV_HOLD2_FOUND: {
          support: { observed: '3 号货架的一个支架，船摇晃时会左右挪动约 6 毫米。', open: '还没有完全固定。' },
          straps: { observed: '两个绑带紧固器松了。', done: '紧固器已用手拧紧。' },
          fitting: { observed: '支架下面的甲板固定件在松动。', open: '甲板固定件需要工具。还没有完全固定。' },
          crates: { observed: '仪器箱干燥，未见损伤。', possible: '大幅摇晃时，科学设备可能移位。', unknown: '货物是否真的会受损。' } },
        EV_HOLD2_FOUND_CAPT: {
          support: { observed: '3 号货架的一个支架，船摇晃时会左右挪动约 6 毫米。', open: '还没有完全固定。' },
          straps: { observed: '两个绑带紧固器松了。', done: '紧固器已用手拧紧，并在 3 号货架上横加一道绑扎。' },
          fitting: { observed: '支架下面的甲板固定件在松动。', open: '甲板固定件需要工具。还没有完全固定。' },
          crates: { observed: '仪器箱干燥，未见损伤。', possible: '大幅摇晃时，科学设备可能移位。', unknown: '货物是否真的会受损。' } },
        EV_HOLD2_MAREK: {
          support: { observed: '左右能晃约 6 毫米。', done: '晃动消除了。' },
          straps: { observed: '两个绑带紧固器松了。', done: '紧固器已重新拧紧。' },
          fitting: { observed: '一个支架下面的甲板固定件在松动。', done: '甲板固定件已重新紧固。' },
          crates: { observed: 'Marek 没打开仪器箱。那得 Sam 来决定。', unknown: '箱子里仪器的状况。' } },
        EV_HOLD2_TEAM: {
          support: { observed: '3 号货架的一个支架原先能左右晃约 6 毫米。', done: '3 号货架加了一道绑扎。' },
          straps: { observed: '两个绑带紧固器松了。', done: '紧固器已重新拧紧。' },
          fitting: { observed: '甲板固定件在松动。', done: '甲板固定件已重新紧固。' },
          crates: { observed: '仪器箱干燥，未见损伤。', possible: '加固降低了风险。大幅摇晃仍可能让精密设备受力。', unknown: '遇到大浪时是否会有损伤。' } },
        EV_HOLD2_OK: {
          support: { observed: '支架看起来固定良好；没有任何移动。', unknown: 'Jonas 夜里听到的敲击声从哪里来。' },
          straps: { observed: '绑带张力正常。' },
          fitting: { observed: 'Sam 的报告没有单独提到甲板固定件。' },
          crates: { observed: '仪器箱干燥。', possible: '大幅摇晃仍可能影响精密设备。' } },
        EV_HOLD2_OK_CAPT: {
          support: { observed: '支架看起来固定良好；没有任何移动。', unknown: 'Jonas 夜里听到的敲击声从哪里来。' },
          straps: { observed: '绑带张力正常。' },
          fitting: { observed: '报告没有单独提到甲板固定件。' },
          crates: { observed: '仪器箱干燥。', possible: '大幅摇晃仍可能影响精密设备。' } },
        EV_HOLD2_OK_TEAM: {
          support: { observed: '支架看起来固定良好；没有任何移动。', unknown: 'Jonas 夜里听到的敲击声从哪里来。' },
          straps: { observed: '绑带张力正常。' },
          fitting: { observed: '甲板固定件紧固。' },
          crates: { observed: '仪器箱干燥。', possible: '大幅摇晃仍可能影响精密设备。' } },
        EV_HOLD2_OK_MAREK: {
          support: { observed: '没有东西在动。', unknown: 'Jonas 听到的敲击声从哪里来。' },
          straps: { observed: '绑带紧固器是紧的。' },
          fitting: { observed: '甲板固定件是紧的。' },
          crates: { observed: 'Marek 没打开仪器箱。那得 Sam 来决定。', unknown: '箱子里仪器的状况。' } }
      },
      after: {
        pending: '14:10 已派 Marek 去加固。结果在 17:30 报告。',
        kept: '14:10 保持了原计划。支架仍然没有完全固定。',
        reinforced: '17:30 已确认的结果：已重新加固——甲板固定件重新紧固，紧固器重新拧紧，并加了绑扎。',
        still_open: '17:30：仍然没有完全固定。'
      },
      context: '精密仪器装在支架上的货架里。剧烈横摇会让这些固定点受力。',
      status: { inspection: '检查', securing: '加固（按报告）', crates: '仪器箱' },
      insp: {
        EV_HOLD2_FOUND: 'Sam，13:50：3 号货架一个支架左右晃动约 6 毫米；两个紧固器松了；甲板固定件在松动。',
        EV_HOLD2_FOUND_CAPT: 'Sam 和船长，13:50：3 号货架一个支架左右晃动约 6 毫米；两个紧固器松了；甲板固定件在松动。',
        EV_HOLD2_MAREK: 'Marek，13:30：3 号货架晃动约 6 毫米；两个紧固器松了；甲板固定件在松动。',
        EV_HOLD2_TEAM: 'Sam 和 Marek，12:20：3 号货架一个支架晃动约 6 毫米；两个紧固器松了；甲板固定件在松动。',
        EV_HOLD2_OK: 'Sam，12:30：支架看起来固定良好；没有东西移动过。',
        EV_HOLD2_OK_CAPT: 'Sam 和船长，12:30：支架看起来固定良好；没有东西移动过。',
        EV_HOLD2_OK_TEAM: 'Sam 和 Marek，11:50：支架、绑带和甲板固定件都紧；没有东西移动过。',
        EV_HOLD2_OK_MAREK: 'Marek，11:20：甲板固定件和绑带紧固器都紧；没有东西在动。'
      },
      secure: {
        HAND_TIGHTENED: '紧固器已用手拧紧。甲板固定件需要工具：没有完全固定。',
        HAND_TIGHTENED_LASHED: '紧固器已用手拧紧，加了一道绑扎。甲板固定件需要工具：没有完全固定。',
        FITTINGS_RESECURED: '甲板固定件重新紧固，紧固器重新拧紧。',
        RESECURED: '已重新加固：甲板固定件重新紧固，紧固器重新拧紧，加了绑扎。',
        CHECKED: '没有加固作业：没发现松动的地方。',
        CHECKED_FITTINGS: '没有加固作业：Marek 查过，固定件和紧固器都紧。'
      },
      crates: {
        EV_HOLD2_FOUND: '干燥，没有看得见的损坏。', EV_HOLD2_FOUND_CAPT: '干燥，没有看得见的损坏。', EV_HOLD2_TEAM: '干燥，没有看得见的损坏。',
        EV_HOLD2_OK: '干燥。', EV_HOLD2_OK_CAPT: '干燥。', EV_HOLD2_OK_TEAM: '干燥。',
        EV_HOLD2_MAREK: '没有打开（Marek 说那要 Sam 来定）。里面仪器的情况不知道。',
        EV_HOLD2_OK_MAREK: '没有打开（Marek 说那要 Sam 来定）。里面仪器的情况不知道。'
      }
    },
    wxboard: {
      title: '今天的天气', kicker: '海图桌 · Claire 摊开的资料', claire: 'Claire',
      intro: '船员今天测到的和听到的。想了解哪一样，就问 Claire；不问也可以。',
      ask_log: 'Claire，这说明什么？', ask_radio: 'Claire，这和我们有多大关系？', ask_unknown: 'Claire，我们还不清楚什么？',
      s1: '我们观察到的', s2: '别人报告的', s3: '还不确定的',
      why: '可能有什么影响', limit: '它说明不了的',
      more: '细看', less: '收起',
      original: '卡片原文', readings: '读数', origin_h: '这份资料从哪来', kinds_h: '是看到的、听说的，还是预计的？',
      fc_tag: '他的估计', fc_tag_coast: '预报',
      extra: 'Claire 的批注，卡上没有',
      tags: { observed: '我们船员测到或看到的', reported: '别人看到后报给我们的', inferred: '预报或估计', unknown: '不知道', note: '关于这次通话' },
      kshort: { observed: '我们测的', reported: '别人报的', inferred: '估计', unknown: '不知道', note: '' },
      no_log: '今天没有人记气压。', no_log_say: '所以我们没有自己的趋势可看，我也不会去猜一个出来。',
      no_radio: '今天没有听到外面的任何报告：没有船，也没有岸台。', no_radio_say: '所以没有更远处的报告可以拿来对照。',
      hpa: '百帕', rh: '湿度', missed: '漏记', time: '时间', pressure: '气压', humidity: '湿度',
      chart_alt: '气压读数：{list}。', chart_missed: '{t} 漏记（没有读数）',
      compare: '把记录和报告并排看', compare_off: '收起对照',
      compare_h: '并排对照', not_in: '这个来源里没有',
      rows: { where: '地点', when: '时间', pressure: '气压', sea: '海况', wind: '风', visibility: '能见度', ahead: '往后看' },
      unknown_say: '这些是还没有答案的问题，不是警告。现在谁也回答不了。',
      closing: '我们手上就这些，船长。六点由你来定。',
      continue: '去 Meridian 岬', continue_help: '这里的东西不用都打开。航线在 18:00 选。',
      fax_note: '这里没有用到：电台旁贴着的大风警报是 Haldor 南部海区的，有效期到第 21 天 1800Z。',
      terms: {
        hpa: { label: '“百帕”是什么？', text: '百帕（hPa）是气压表读气压用的单位。海平面上一般在 1013 左右。单看一个数字没多大意义，要看它往哪个方向走。' },
        wind: { label: '“西北风 4 → 5 级”是什么意思？', text: '风从西北方向吹来，按蒲福风级算：4 级是和风，5 级是清劲风。比早上大，但还不是大风。' },
        swell: { label: '“涌浪”是什么？', text: '涌浪是别处的风推出来的长浪，一路滚过来。它能走很远，所以就算这里风不大，船也可能晃得厉害。' },
        forecast: { label: '观察和预报有什么不同？', text: '观察是某人在当时、当地测到或看到的情况。预报或估计是对以后的判断。两者都有用，但只有观察是已经发生的事。' }
      },
      sources: {
        EV_WX_CLAIRE: { name: '气压记录 · Claire', chart_note: '稳定下降（C.）',
          key: '从 09:00 到 13:00，我们的气压一直在稳稳地降，空气也更潮了。',
          say: '看到气压一路往下走了吗？这通常说明天气在变。是稳稳地往下，不是一下子跳水。',
          why: '如果一直这样变下去，明天的海况和能见度可能跟今天不一样。',
          limit: '天气往哪儿走、什么时候起浪、浪会多大。空气潮只是让起雾的可能大一些，不是一定。',
          origin: 'Claire 在船上记的，从 09:00 到 13:00 每两小时一次。她自己的估计写在最下面。',
          lines: ['三次读数，09:00 到 13:00：1015.6 → 1014.7 → 1013.8 百帕；湿度 79% → 86%。', '西北风 4 级，到 13:00 增强到 5 级。',
            'Claire 的估计：气压稳定下降，每两小时略少于 1 百帕。天气系统在靠近。', '最糟的天气会在哪里、什么时候到。44-North 号浮标仍然没有数据。'],
          cmp: { where: '这里，船上', when: '09:00–13:00', pressure: '1015.6 → 1013.8 百帕', wind: '西北风 4 级，增强到 5 级', ahead: '天气系统在靠近（Claire 的估计）' } },
        EV_WX_CAPTAIN: { name: '气压记录 · 船长',
          key: '从 09:00 到 13:00，你记的气压一直在降，空气也更潮了。',
          say: '你的记录上只有数字。照这些数字看：气压一直在稳稳地降，这通常说明天气在变。',
          why: '如果一直这样变下去，明天的海况和能见度可能跟今天不一样。',
          limit: '天气往哪儿走、什么时候起浪、浪会多大。空气潮只是让起雾的可能大一些，不是一定。',
          origin: '你在船上记的，从 09:00 到 13:00 每两小时一次。只有测量，上面没写估计。',
          lines: ['三次读数，09:00 到 13:00：1015.6 → 1014.7 → 1013.8 百帕；湿度 79% → 86%。', '西北风 4 → 5 级。', '只有测量：这份记录上没有写估计。', '最糟的天气会在哪里、什么时候到。'],
          cmp: { where: '这里，船上', when: '09:00–13:00', pressure: '1015.6 → 1013.8 百帕', wind: '西北风 4 → 5 级' } },
        EV_WX_SAM: { name: '气压记录 · Sam',
          key: '从 09:00 到 13:00，Sam 记的气压在降，空气也更潮了。他漏了 11:00 那次，在 11:40 测了一次。',
          say: '中间漏了一次，不影响方向：还是往下。只是不好判断中午前是不是降得更快了。',
          why: '气压下降通常说明天气在变。如果一直这样，明天可能跟今天不一样。',
          limit: '11:00 时气压是多少。还有，跟任何记录一样，天气往哪儿走、什么时候到。',
          origin: 'Sam 在船上记的。11:00 那次漏记了（“漏记了，抱歉”），那一格什么也没记，这里也不补。',
          lines: ['09:00、11:40 和 13:00 的读数：1015.6 → 1014.4 → 1013.8 百帕；湿度 79% → 86%。', '11:00 那次漏记了（“漏记了，抱歉”）。那一格没有任何记录。', '“风好像变大了？”（Sam 的感觉，没记风力等级）。', '即使中间有空缺，读数还是指向同一个方向：往下。', '中午前后是不是降得更快：没有 11:00 的读数，看不出来。'],
          cmp: { where: '这里，船上', when: '09:00–13:00（11:00 漏记）', pressure: '1015.6 → 1013.8 百帕', wind: '“好像变大了？”' } },
        EV_RADIO_CLAIRE: { name: '电台 · 13:10 · 渔船 Northern Star 号 · Claire', radio: '渔船 NORTHERN STAR 号',
          key: 'Northern Star 号在我们西北方约 60 海里，那边有两米高的西北涌浪。他们的气压表从黎明起降了 4 百帕。',
          fc: '对方船长估计明天傍晚外海会到 3 米。',
          say: '这是他们那边现在看到的情况，不是在我们航线上测的。三米是他的估计。明早六点半我们还会再跟他们通一次电台。',
          why: '说明西北方向已经有浪在起来了，而且明早有人可以再问一次。',
          limit: '那边的浪会不会到我们的航线上，什么时候到。',
          origin: 'Claire 在 13:10 的电台通话。当时 Northern Star 号在我们西北方约 60 海里处起网。',
          lines: ['在我们西北方约 60 海里处起网。', '西北涌浪，目前 2 米。', '他们的气压表从黎明起降了 4 百帕。', '对方船长估计明天傍晚外海会到 3 米（他的估计）。', '约定：明天船时 06:30 电台联络。', '我们会遇到多少：他们在我们西北方约 60 海里，不在我们的航线上。'],
          cmp: { where: '西北方约 60 海里', when: '13:10 通话', pressure: '他们的气压表从黎明起降了 4 百帕', sea: '西北涌浪，目前 2 米', ahead: '对方船长估计明天傍晚外海会到 3 米' } },
        EV_RADIO_CAPTAIN: { name: '电台 · 13:10 · 渔船 Northern Star 号 · 船长', radio: '渔船 NORTHERN STAR 号',
          key: 'Northern Star 号在我们西北方约 60 海里：西北涌浪两米，还在变大，他们的气压从黎明起一直在降。',
          say: '你亲耳听到的：只算是个大致提醒。没有他们的气压数字，没有预报，而且他们不在我们的航线上。',
          why: '说明西北方向有浪在起来。',
          limit: '浪长得多快，会不会到我们的航线上。也没约下次通话。',
          origin: '你在 13:10 的电台通话。对方船长忙着起网，没时间再约下次。',
          lines: ['在我们西北方约 60 海里处。', '西北涌浪，目前 2 米，还在增大。', '他们的气压表从黎明起一直在降。', '对方船长忙着起网，没时间再约下次通话。', '他们的气压读数是多少，以及我们会遇到多少：他们在我们西北方约 60 海里，不在我们的航线上。'],
          cmp: { where: '西北方约 60 海里', when: '13:10 通话', pressure: '他们的气压表从黎明起一直在降', sea: '西北涌浪，目前 2 米，还在增大' } },
        EV_RADIO_SAM: { name: '电台 · 12:40 · 岸台 · Sam', radio: '岸台',
          fc: '“中浪，外海稍后转大浪。”',
          key: '这是岸台 12:40 的例行广播。里面还说：“能见度良好。”',
          say: '这是一大片海域的预报。看大势有用：外面稍后浪会大。但“稍后”没说是什么时候，也没提到 Meridian 岬。',
          why: '这是今天唯一一条关于整个海区的消息，它说外面的浪会变大。',
          limit: '“稍后”是什么时候，海峡里会不会起雾。“能见度良好”是 12:40 说的，不代表今晚。',
          origin: 'Sam 在 12:40 守听电台。他没联系上任何船；这是岸台对自己海区的例行广播。',
          lines: ['Sam 没联系上任何船。', '例行广播：“中浪，外海稍后转大浪。”', '同一条广播：“能见度良好。”', '没说“稍后”是什么时候。', '里面没有专门说到 Meridian 岬的内容。'],
          cmp: { where: '岸台的预报海域', when: '12:40 广播', sea: '“中浪，外海稍后转大浪”', visibility: '“能见度良好”', ahead: '没说“稍后”是什么时候' } }
      },
      unknown: {
        timing: '什么时候变天，外海的浪会有多大。',
        buoy: '44-North 号浮标还是没有动静，能拿来对照的东西更少。',
        fog: 'Sherrard 海峡会不会起雾。有可能，但谁也没看到。',
        ns_here: 'Northern Star 号那边（西北方约 60 海里）的海况，是不是我们会遇到的。',
        later: '岸台预报里的“稍后”是什么时候。',
        no_log: '我们自己的气压趋势：今天没人记。',
        no_radio: '更远处是什么情况：今天没听到任何报告。'
      }
    },
    cargo: {
      UNCHANGED: '今天没有检查。2 号货舱状况不明。',
      CHECKED: '已检查。支架牢固，绑带张力正常；没有任何移动。',
      CHECKED_FITTINGS: 'Marek 检查了支架的甲板固定件和绑带紧固器：都是紧的。仪器箱没有打开。',
      FITTINGS_RESECURED: '3 号货架的一个支架发现约 6 毫米的左右晃动。Marek 重新紧固了甲板固定件，拧紧了紧固器。仪器箱没有打开。',
      HAND_TIGHTENED: '3 号货架的一个支架发现约 6 毫米的左右晃动。紧固器已用手拧紧；甲板固定件仍需要工具。还没有完全固定。',
      HAND_TIGHTENED_LASHED: '3 号货架的一个支架发现约 6 毫米的左右晃动。紧固器已用手拧紧，并加了一道绑扎；甲板固定件仍需要工具。还没有完全固定。',
      RESECURED: '3 号货架的一个支架发现约 6 毫米的左右晃动。已重新加固：甲板固定件重新紧固，紧固器重新拧紧，并加了绑扎。'
    },
    revision: {
      header: '重新考虑人员安排',
      sub: '保持原计划，或把 Marek 调去 2 号货舱。',
      cons: {
        move_h: '调 Marek', keep_h: '保持原计划',
        move: '2 号货舱的加固可以继续。海底门第一步的成果保留；第二步今天做不完。',
        keep: 'Marek 继续做海底门维护。2 号货舱的支架今天仍然没有完全固定。',
        extra_move: '今天下午 Marek 和 Sam 一起在 2 号货舱，加固可以继续。这是他今天的那一次任务；日常巡检往后延。',
        extra_capt_move: '2 号货舱的加固可以继续。这是 Marek 今天的那一次任务；日常巡检往后延。',
        extra_keep: 'Marek 继续日常值班。2 号货舱的支架今天仍然没有完全固定。'
      },
      prompt: '可以改派一次。也可以保持原计划。',
      now: '可以改派一次，也可以保持原计划。已经完成的工作会保留。',
      extra: {
        header: '派 Marek 去 2 号货舱吗？',
        prompt: 'Marek 今天还没有安排任务，在做日常值班。',
        how: '把 Marek 拖到 2 号货舱来派他去（或先点 Marek，再点那个位置），也可以让他继续日常值班。',
        how_capt: '把 Marek 拖到你在 2 号货舱的位置上来派他去（或先点 Marek，再点那个位置），也可以让他继续日常值班。',
        confirm: '派 Marek 去 2 号货舱', not: '不派 Marek'
      }
    },
    route: {
      header: 'Meridian 岬 · 选择航线',
      prompt: '在这里转向以后，就不能再换航线了。途中仍然可以减速、等待或局部绕行。',
      options: {
        OUTER_PELAGIC: { title: 'Outer Pelagic 外海航线', sub: '开阔海域航线', points: ['可能遇上大浪', '货物防护很关键'] },
        SHERRARD_SOUND: { title: 'Sherrard 海峡', sub: '内侧水道航线', points: ['水面更有遮蔽', '可能有雾', '主机状态很关键'] }
      },
      context_h: '18:00 你掌握的情况',
      select: '选择这条航线', selected: '已选择', none: '请选择一条航线。确认之前都可以改。',
      ready: '确认走 {route}。之后不能更改。', commit: '确认航线',
      confirm_title: '确认走 {route}？',
      confirm_help: '这会成为后面航程的主航线。之后不能再换到 {other}。',
      confirm_go: '确认'
    },
    evidence: {
      EV_BRIEFING: '船长笔记 · 08:00 简报',
      EV_NIGHT_LOG: '夜班值班日志 · Jonas',
      EV_HOLD2_TAG: '2 号货舱检查记录',
      EV_OLD_FAX: '电台旁的气象传真',
      EV_WX_CLAIRE: '气压记录', EV_WX_CAPTAIN: '气压记录', EV_WX_SAM: '气压记录',
      EV_RADIO_CLAIRE: '电台：Northern Star 号', EV_RADIO_CAPTAIN: '电台：Northern Star 号', EV_RADIO_SAM: '电台：岸台',
      EV_D23_H2_CRATE_REFERENCE: '2 号货舱箱位标记',
      EV_HOLD2_FOUND: '2 号货舱支架检查', EV_HOLD2_FOUND_CAPT: '2 号货舱支架检查', EV_HOLD2_MAREK: '2 号货舱支架检查', EV_HOLD2_TEAM: '2 号货舱支架检查',
      EV_HOLD2_OK: '2 号货舱支架检查', EV_HOLD2_OK_CAPT: '2 号货舱支架检查', EV_HOLD2_OK_TEAM: '2 号货舱支架检查', EV_HOLD2_OK_MAREK: '2 号货舱支架检查'
    },
    text: {
      nobody: '没有安排人。',
      wx_done: '13:00 读数之后，气压记录已完成。',
      radio_CLAIRE: 'Claire 在 13:10 联系上了渔船 Northern Star 号。',
      radio_CAPTAIN: '你在 13:10 联系上了渔船 Northern Star 号。',
      radio_SAM: 'Sam 没联系上任何船，记下了岸台的广播。',
      commit_radio: '第 24 天，船时 06:30：与渔船 Northern Star 号约定的电台联络。',
      h2_none: '没有安排人。2 号货舱没有打开。',
      h2_team_slack: 'Sam 和 Marek 发现一个支架松动，已重新加固。',
      h2_team_ok: 'Sam 和 Marek 检查了每个支架、绑带和固定件。没有松动。',
      h2_marek_slack: 'Marek 发现一个支架松动，已重新紧固。',
      h2_marek_ok: 'Marek 检查了固定件和紧固器。都是紧的。',
      h2_found: '13:50，Sam 发现一个支架松动。只用手拧紧了。',
      rp_h2_found: '13:50，Sam 发现一个支架松动。',
      rp_h2_hand: '绑带紧固器已用手拧紧；甲板固定件还需要工具。',
      rp_h2_hand_only: '只用手拧紧了。',
      h2_ok: '每个支架和绑带都检查过了。没有松动。',
      sc_mid_1: '第一步 · 海水滤网：已清洗装回。',
      sc_mid_2: '第二步 · 检查冷却水流量：下午进行。',
      sc_stage1_done: '第一步 · 海水滤网：已清洗装回。',
      sc_stage2_done: '第二步 · 冷却水流量：已检查，17:10 完成。',
      sc_stage2_interrupted: '第二步 · 冷却水流量：没有检查。Marek 在 14:10 被调到 2 号货舱。',
      sc_none: '没有开始：滤网没清洗，冷却水流量没检查。',
      st_none: '今天没有安排',
      st_h2_none: '没有检查', st_h2_on: '正在检查', st_h2_done: '检查已结束', st_h2_secure: '加固未完成',
      st_sc_none: '没有开始', st_sc_on: '第一步已完成', st_sc_done: '两步都已完成', st_sc_int: '第一步后中止',
      risk_h: '风险',
      risk_h2_UNCHANGED: '支架状况不明',
      risk_h2_CHECKED: '没有发现松动',
      risk_h2_CHECKED_FITTINGS: '固定件是紧的 · 仪器箱没有打开',
      risk_h2_FITTINGS_RESECURED: '松动的支架已重新固定 · 仪器箱没有打开',
      risk_h2_HAND_TIGHTENED: '支架没有完全固定',
      risk_h2_HAND_TIGHTENED_LASHED: '支架没有完全固定',
      risk_h2_RESECURED: '松动的支架已重新固定',
      risk_sc_none: '主机维护还没做',
      risk_sc_open: '冷却水流量没有检查',
      risk_sc_done: '滤网已清洗 · 冷却水流量已检查',
      wx_result: '09:00 至 13:00 的气压记录已完成。',
      radio_result: '电台报告已记录。',
      not_done: '今天没有做。',
      ctx_cargo: '2 号货舱的货物支架',
      ctx_cargo_UNCHANGED: '没有检查',
      ctx_cargo_CHECKED: '已检查：没有松动',
      ctx_cargo_CHECKED_FITTINGS: 'Marek 检查过：都是紧的 · 仪器箱没有打开',
      ctx_cargo_FITTINGS_RESECURED: '发现支架松动，Marek 已重新固定 · 仪器箱没有打开',
      ctx_cargo_HAND_TIGHTENED: '发现支架松动 · 还没有完全固定',
      ctx_cargo_HAND_TIGHTENED_LASHED: '发现支架松动 · 还没有完全固定',
      ctx_cargo_RESECURED: '发现支架松动，已重新固定',
      ctx_engine: '主机冷却（海底门）',
      ctx_engine_COMPLETED: '维护完成：滤网已清洗，冷却水流量已检查',
      ctx_engine_INTERRUPTED: '维护未完成：滤网已清洗，冷却水流量没有检查',
      ctx_engine_PENDING: '没有维护',
      ctx_weather: '天气信息',
      ctx_wx_full: '我们自己的气压记录（在下降）· Northern Star 号的报告',
      ctx_wx_log_coast: '我们自己的气压记录（在下降）· 岸台广播',
      ctx_wx_log: '我们自己的气压记录（在下降）· 没有外海报告',
      ctx_wx_ns: '没有气压记录 · Northern Star 号的报告',
      ctx_wx_coast: '没有气压记录 · 岸台广播',
      ctx_wx_none: '只有今天早上那份过时的预报',
      ctx_radio: '明天 06:30 的电台联络',
      ctx_radio_yes: '已与 Northern Star 号约好',
      ctx_radio_no: '没有约定',
      imp_h: '今天的工作意味着',
      imp_cargo_UNCHANGED: '货物支架没有检查，状况不明。',
      imp_cargo_CHECKED: '支架检查过，没有松动。剧烈横摇对仪器仍然不利。',
      imp_cargo_CHECKED_FITTINGS: 'Marek 查过固定件，都是紧的。仪器箱没人打开过。',
      imp_cargo_FITTINGS_RESECURED: '一个松动的支架已由 Marek 重新固定。仪器没人检查过。',
      imp_cargo_HAND_TIGHTENED: '一个松动的支架还没有完全固定。开阔海域的大浪会让它受力。',
      imp_cargo_HAND_TIGHTENED_LASHED: '一个松动的支架还没有完全固定。开阔海域的大浪会让它受力。',
      imp_cargo_RESECURED: '发现一个松动的支架，已重新固定。剧烈横摇仍可能让仪器受力。',
      imp_engine_PENDING: '今天没做主机冷却维护。内侧水道的含泥沙海水会加重冷却系统的负担。',
      imp_engine_INTERRUPTED: '滤网已清洗，冷却水流量没有检查。内侧水道的含泥沙海水会加重冷却系统的负担。',
      imp_engine_COMPLETED: '滤网已清洗，冷却水流量已检查。但这不等于万无一失。',
      time_h: '到达时间',
      cmp_h: '比较两条航线',
      cmp_help: '把鼠标移到、用键盘选到或轻触一条航线来比较。选中不等于确定：最后还要确认。',
      cmp_possible: '这条航线上可能', cmp_both: '两条航线都一样', cmp_unknown: '不知道', cmp_h2: '2 号货舱示意图',
      tag_possible: '可能', tag_known: '今天的报告', tag_unknown: '未知',
      time_OUTER_PELAGIC: '比内侧水道快。',
      time_SHERRARD_SOUND: '比外海慢；雾可能带来延误。',
      time_note: '交货时间是第 28 天船时 07:30。两条航线各会快多少、慢多少，并不清楚：船上没人有可靠的估计。',
      chart_note: '示意图 · 不按比例 · 不表示距离',
      chart_here: 'Meridian 岬',
      chart_now: '今天 18:00',
      chart_dest: 'Northlight 研究站',
      chart_due: '第 28 天 07:30 交货',
      chart_outer: '开阔海域 · 暴露在涌浪中',
      chart_inner: '内侧水道 · 有遮蔽 · 雾、含泥沙的海水',
      recap_h: '第 23 天 18:00 的情况', d24_go: '继续看第 24 天的开场',
      recap_route: '选择的航线',
      recap_done: '今天完成的',
      recap_open: '仍未解决的',
      recap_missing: '还不知道的',
      recap_note: '这是 18:00 时情况的记录，不是对决定的评判。第 24 天不在这个原型里。',
      rc_wx: '09:00 至 13:00 记录了我们自己的气压',
      rc_ns: '收到 Northern Star 号的报告',
      rc_coast: '记下了岸台广播',
      rc_checkin: '已约定第 24 天 06:30 与 Northern Star 号电台联络',
      rc_h2_CHECKED: '2 号货舱支架已检查，没有松动',
      rc_h2_CHECKED_FITTINGS: 'Marek 检查了 2 号货舱的固定件，都是紧的',
      rc_h2_FITTINGS_RESECURED: 'Marek 重新固定了 2 号货舱松动的支架',
      rc_h2_RESECURED: '2 号货舱松动的支架已重新固定',
      rc_h2_HAND_TIGHTENED: '发现 2 号货舱一个支架松动，已用手拧紧',
      rc_h2_HAND_TIGHTENED_LASHED: '发现 2 号货舱一个支架松动，已用手拧紧并加了绑扎',
      rc_sc_done: '主机冷却维护：两步都已完成',
      rc_sc_int: '海水滤网已清洗（第一步）',
      ro_h2: '一个货物支架没有完全固定',
      ro_sc: '主机冷却水流量没有检查',
      rm_h2: '2 号货舱的支架有没有松动',
      rm_instr: '箱子里仪器的状况',
      rm_wx: '没有我们自己的气压记录',
      rm_ns: '没有外海船只的报告',
      rm_storm: '最糟的天气会在何时、何处出现',
      rm_none: '没有列出的事项',
      fig_support: '支架', fig_fitting: '甲板固定件', fig_gap: '左右约 6 毫米', fig_note: '草图 · 不按比例',
      reason_no_new_evidence: '没有有意义的新证据',
      reason_no_unfinished_commitment: 'Marek 既不在未完成的海底门工作上，也不是没有主要任务',
      reason_no_feasible_alternative: '没有可行的替代做法'
    },
    // 主持人视图：六项已知问题及其进一步证据
    concerns: {
      voyage: '航程进度、第 28 天交货、18:00 到 Meridian 岬',
      weather: '天气系统逼近；预报过时；44-North 号浮标没有数据',
      knock: 'Jonas：夜里前部甲板下方有敲击声，来源不明',
      cargo: 'Sam：2 号货舱的支架；第 16 天以后没检查过',
      engine: 'Marek：海底门滤网和冷却水流量检查早该做',
      priority: '今天每人一件主要工作'
    },
    items: {
      'ask_claire:weather': 'Claire 谈天气', EV_OLD_FAX: '旧的气象传真', 'ask_claire:fax': 'Claire 谈旧传真',
      EV_NIGHT_LOG: '夜班值班日志', 'ask_claire:night': 'Claire（指向日志）',
      'ask_sam:knock': 'Sam：货架或锚链', 'ask_marek:knock': 'Marek：锚链，从第 3 天起就这样',
      EV_HOLD2_TAG: '2 号货舱检查记录', 'ask_sam:hold2': 'Sam 谈 2 号货舱',
      'ask_marek:strainers': 'Marek 谈主机的活儿', rules: '打开了规则',
      NOTE_CAMERA: 'Sam 的相机', NOTE_PEACH: '黄桃罐头标签',
      'ask_claire:jonas': 'Claire 谈 Jonas', 'ask_sam:camera': 'Sam 谈共用相机', 'ask_marek:peaches': 'Marek 的黄桃',

    },
    itemNotes: { EV_OLD_FAX: '已过期，其他海区' },

    ui: {
      btn_journal: '船长手记', btn_trace: '决策记录', doc: '文件', close: '关闭',
      toast_kept: '已收进船长手记', toast_briefing: '简报笔记已收进船长手记', toast_saved: '本次游玩已保存，可用于对比',
      from_briefing: '来自晨间简报', from_work: '来自今天的工作', found_aboard: '在船上发现',
      found_Wheelhouse: '在驾驶台发现', found_Foredeck: '在前甲板发现',
      when_plan: '第 23 天 · 船时 09:00 之前', when_mid: '第 23 天 · 船时 14:00', when_end: '第 23 天 · 船时 17:30', when_route: '第 23 天 · 船时 18:00',
      h_plan: '今天的工作', sub_plan: '每人最多一项主要任务。派谁去，会影响能完成什么。',
      h_mid: '14:00 报告', sub_mid: '九点以后发生了什么。',
      h_end: '任务结果', sub_end: '到达 Meridian 岬之前的情况。',
      st_PENDING: '未开始', st_IN_PROGRESS: '进行中', st_COMPLETED: '已完成', st_INTERRUPTED: '已中断',
      assigned: '已安排', unassigned: '未安排', will_interrupt: '确认后：将被中断',
      take_off: '把 {name} 从这项任务撤下', slot_on: '{name} 负责{task}', slot_assign: '安排到{task}，第 {n} 个位置',
      swap_hint: 'Marek 可以接替这个位置', swap_aria: '让 Marek 接替船长在 2 号货舱的位置',
      add: '+ 安排', empty: '空', empty_if: '确认后空出', new: '新', confirmed: '结果',
      crew_1: '1 人', crew_n: '1–{n} 人', if_none: '没人去的话：{text}',
      role_can: '可以做', free: '可安排', routine: '预备', at_task: '→ {task}',
      /*V23ZH*/
      tab_work: '今天的工作', tab_records: '记录与日志', hand_note: '09:00 开工。18:00 到 Meridian 岬。',
      crew_h: '船员', crew_sub: '想清楚今天什么最要紧。', crew_end: '每个人今天做了什么。', you: '你',
      st_assigned: '已安排 · {short}', off_duty: '休息中', off_line: '值完夜班在睡觉',
      routine_pre: '没有任务的船员照常做日常值班。', routine_post: '只有出现重要情况，才会调整安排。',
      room_one: '还能再加一人', no_one_yet: '还没有人去。',
      tag_role: '{name}：{role}', tag_cant: '做不了', tag_lead: '先要有 Sam 或 Marek', tag_replaces: '替下 {occupant}', tag_moves: '从{short}调过来', drop_here: '把 {name} 放到这里',
      rg_open: '14:00 还没做完的工作', rg_done: '上午已经完成的工作',
      rs_found: '发现了什么', rs_done: '做了什么', rs_open: '还没做完', rs_crew: '每个人做的',
      ev_card: '证据卡', ev_opened: '已看过', draft_tag: '尚未确认', grab_move: '拖动 {name} 来调动', grab_back: '把 {name} 拖回去即维持原计划', put_back: '把 {name} 放回{task}', rev_back_hint: '尚未确认。把 {name} 拖回{short}即可维持原计划。', st_moving: '改去{short} · 尚未确认',
      recs_h: '可查阅的记录', recs_note: '打开记录不会改动这里的安排。在下面做出选择之前，什么都不会确认。',
      cons_h: '两种选择的结果',
      jr_sub: '选择左侧记录，查看详细内容及相关证据。', jr_filter: '按主题筛选', jr_pick: '在左边选一条记录。', jr_none_cat: '「{category}」下还没有记录。',
      jr_says: '上面写了什么', jr_attached: '附件', jr_updated: '{time} 更新', card_stamp: '已收进手记',
      cat_all: '全部', cat_weather: '天气', cat_crew: '船员', cat_cargo: '货物', cat_route: '航线', cat_eng: '轮机', cat_briefing: '简报', also_cat: '相关：{cat}',
      rk_EVIDENCE: '证据', rk_MEMORY: '回忆', rk_REPORT: '工作报告', rk_COMMIT: '约定', rk_DECISION: '决定',
      grp_d23: '第 23 天 · 今天', grp_prologue: '第 22 天 · 回顾',
      rec_start: '开工', rec_report: '{short}：{status}', rec_route: '选定航线：{route}', rec_commit_radio: '电台联络 · 第 24 天 06:30',
      fx_line: '{name}：{from} → {to}', on_it: '负责：{names}。', on_it_until: '（{name}做到 {time}。）', rep_times_mid: '14:00 报告', rep_times_end: '14:00 报告 · 17:30 确认',
      so_unknown: '还不知道', so_unresolved: '仍未解决', so_follow: '待跟进 {when}', so_resolved: '已解决', so_none: '目前没有记录在案的待处理事项。',
      so_h2_pre: '第 16 天以后没有检查过。', so_h2_on: '今天正在检查。', so_eng_pre: '海水滤网该清洗了；冷却水流量还没有检查。',
      so_when_pm: '今天下午', so_when_radio: '第 24 天，船时 06:30', so_radio: '电台联络', so_route_h: '航线', so_route: '在 Meridian 岬选定航线。', go_work: '去「今天的工作」',
      work_ro: '派工在海图桌上进行。',
      lg_ink: '墨水：已记录', lg_clip: '夹着的：证据', lg_open: '仍未解决', lg_unknown: '还不知道', lg_pencil: '铅笔：你自己的判断',
      read_h: '我现在的判断', read_none: '还没有写下判断。', read_what: '记下你现在认为重要的事。每次可以写不同的担心；有了新信息，随时回来改。以前写过的会留在下面。', read_write: '用铅笔写', read_change: '修改', read_pencil: '铅笔，{time}。随时可以改。',
      read_based: '依据：{titles}', read_then: '当时的判断，用墨水抄下：', read_fmt: '{worry}。{attention}。', read_back: '回到「{title}」',
      read_help: '记下你现在认为重要的事。你可以就不同的事情做笔记，有了新信息再回来修改自己的判断。这是写给自己的，不会改变船上发生的事。',
      read_q1h: '选一件你此刻最在意的事。下次可以换一件。', read_q2h: '你觉得它有多紧迫。「还说不准」也是合理的回答。', read_hist: '之前的判断',
      jr_view: '显示方式', jr_view_list: '列表', jr_view_cards: '证据卡', jr_cards_none: '这里还没有证据卡。', jr_enlarge: '放大卡片', jr_plain: '证据卡',
      read_q1: '现在最让你担心的是什么？', read_q2: '它现在需要多少关注？', read_q3: '依据', read_q3s: '可不填，从你已有的证据里选',
      read_q4: '用自己的话', read_q4s: '可不填，一两行', read_q4need: '写一行，说明你指的是什么', read_nocards: '还没有收集到证据。',
      read_preview: '会写成', read_save: '用铅笔记下', read_cancel: '取消', read_hint: '先选一件担心的事，和它需要多少关注。', read_saved: '已用铅笔记下。',
      read_foot: '你做决定的时候，当时的判断会用墨水抄在那条决定旁边。',
      rw_hold2: '2 号货舱支架', rw_weather: '明天的天气', rw_knock: '夜里前部的敲击声', rw_engine: '主机冷却', rw_delivery: '交货时间', rw_instr: '货箱里的仪器', rw_else: '别的……',
      ra_watch: '值得留意', ra_soon: '需要尽快关注', ra_wait: '可以先放一放', ra_unsure: '还说不准',
      tray: '笔记与证据', tray_empty: '还没有记录。简报笔记和你在船上读过的文件会放在这里，也会收进船长手记。',
      assigned_n: '已安排 {a}/{n} 位船员', none_one: ' · 有 1 项任务没人负责', none_many: ' · 有 {n} 项任务没人负责',
      run: '开始今天的工作', undo: '撤销', keep: '保持原计划', confirm: '确认改派', continue: '继续',
      how_capt: '把 Marek 拖到你在 2 号货舱的位置上（或先点 Marek，再点那个位置），也可以保持原计划。',
      how_free: '把 Marek 拖到 2 号货舱（或先点 Marek，再点空位），也可以保持原计划。',
      commitment: '约定：{text}', rules: '规则', journal: '船长手记', trace: '记录', tasks: '任务', crew_cards: '船员卡',
      cant_go: '这张卡不能放在这里。', only_marek: '现在只能调动 Marek。', only_hold2: 'Marek 只能调到 2 号货舱。', sam_stays: 'Sam 留在 2 号货舱。',
      pick_first: '先选一张船员卡，再选任务上的位置。也可以直接拖动船员卡。',
      rules_title: '怎样安排船员', who_can: '谁能做什么', task: '任务',
      rg_s1_h: '安排船员', rg_s1: '把船员卡拖到任务上。有些任务需要两个人。',
      rg_s2_h: '定下今天的重点', rg_s2: '每个人今天只能做一件主要工作。不必每个任务都派人。',
      rg_s3_h: '开始今天的工作', rg_s3: '准备好了，就点“开始今天的工作”。',
      rg_more: '更多派工说明',
      rg_m1: '提前做完，并不能再接一件主要工作。', rg_m2: '工作被打断时，已经完成的阶段会保留。',
      rg_m3: '只有游戏中出现相应情况时，才能调整安排。', rg_m4: '没有任务的船员照常做日常值班。',
      db_done: '做了什么', db_crew: '每个人做的', db_follow: '后续安排',
      assign_hint: '把船员卡拖到任务上；也可以先点船员卡，再点任务上的位置。',
      cant_task: '{name}做不了这项任务。', cant_task_you: '你做不了这项任务。',
      confirm_title: '开始今天的工作？', nobody_then: '没有人。{text}', routine_only: '预备：{names}。',
      confirm_help: '一开工，船员就按安排干活。只有出现重要情况，才会调整安排。', back_chart: '回到海图桌',
      journal_title: '记录与日志', journal_empty: '还没有记录。简报笔记和你在船上读过的文件会放在这里。',
      results: '已确认的结果', task_status: '任务状态', commitments: '约定', changes: '变动',
      change_moved: '14:10 · Marek 从{from}调到{to}。', change_moved_capt: '14:10 · Marek 从{from}调到{to}；你回到驾驶台做日常值班。',
      change_kept: '14:10 · 收到 2 号货舱的报告后，保持了原计划。',
      change_extra: '14:10 · 补派 Marek 去 2 号货舱。', change_extra_capt: '14:10 · 补派 Marek 接替你去 2 号货舱；你回到驾驶台做日常值班。',
      change_extra_kept: '14:10 · 没有派 Marek 去 2 号货舱；支架保持 Sam 处理后的样子。',
      trace_title: '决策记录', trace_help: '主持人视图。把它看作这位玩家当时掌握了哪些信息，而不是分数。结果好，并不能证明决策好。',
      world_h: '本次游玩的世界', hold2: '2 号货舱', set_by_hand: '手动设定', from_seed: '由种子决定，掷值 {roll}，阈值 {chance}', seed: '种子', fixed: '（固定）',
      knocking: '敲击声', knock_same: '在每个世界里的描述都一样',
      concerns_h: '已知问题，以及分配前查看了哪些内容',
      concerns_help: '简报里只口头提到其中几项；六项问题都写在船长的简报笔记里（本次口头提到 {a}/{n} 项）。这张表只显示他们主动去查看的额外证据。● 读过，并在海图桌上重新打开 · ○ 读过或听过 · – 没有查看。',
      th_concern: '简报中提出的问题', th_further: '进一步的证据', th_related: '09:00 相关任务',
      no_further: '本切片中没有进一步的证据', no_task: '没有对应的任务',
      notes_reopened: '在海图桌上重新打开简报笔记', yes: '是', no: '否', atmosphere: '氛围细节', none: '无',
      prio_h: '工作的优先次序', order: '分配顺序', planning: '规划用时', secs: '{n} 秒', changes_n: '调整次数', refused: '被拒绝的放置',
      before_h: '每项任务定下最终人选之前查看过的内容', nothing_beyond: '除简报外没有查看其他内容',
      unassigned_l: '未安排', routine_l: '预备（只做日常值班）',
      results_h: '安排与结果', th_0900: '09:00 的人选', revision: '调整',
      rev_kept: '已提供 · 保持原计划', rev_moved: '已提供 · 调动了 Marek', rev_replaced: '（替下船长）', rev_undecided: '已提供 · 尚未决定',
      rev_not: '未提供 · {reason}', rev_notyet: '尚未到这一步', hold2_result: '2 号货舱结果',
      rev_extra_yes: '已提供（额外工作，Marek 空闲）· 请了 Marek', rev_extra_no: '已提供（额外工作，Marek 空闲）· 没有请',
      morale_h: '船员士气 · 主持人视图', morale_help: '原型使用的暂定刻度（规格尚未规定范围和每次变化幅度）。玩家只在顶栏看到一条没有数字的进度条。',
      rp_trace_h: '序章 · 引导重演（教程，不是决策）', rp_trace_done: '已完成', rp_trace_time: '在面板上的时间', rp_trace_redirects: '被引导回正确步骤的次数',
      morale_now: '当前', morale_start: '起始', morale_range: '范围', th_event: '事件', th_change: '变化', th_when: '时间', morale_none: '还没有士气事件。',
      route_l: '18:00 的航线', route_none: '尚未选择',
      compare_h: '对比多次游玩', compare_help: '按隐藏世界分组，方便在同一个世界里比较不同的调查和安排。每项问题的标记依次为：{legend}。游玩到结尾时保存在这个浏览器里。',
      th_run: '游玩', th_h2crew: '2 号货舱人选', th_marek: 'Marek', th_first: '第一项任务', th_h2end: '17:30 的 2 号货舱',
      cmp_knock: '敲击声', cmp_cargo: '2 号货舱', cmp_weather: '天气', cmp_engine: '主机',
      moved: '已调动', kept: '保持', rev_none: '无', routine_short: '日常值班', runs_1: '{n} 次', runs_n: '{n} 次', no_runs: '还没有完成的游玩。',
      copy: '复制全部游玩和本次记录（JSON）', copied: '已复制', clear: '清除已保存的游玩',
      next_h: '下一次游玩的世界', world_l: '世界', new_seed: '每次使用新的随机种子', fixed_seed: '固定种子', hold2_state: '2 号货舱状态', seed_opt: '由种子决定',
      replay: '重玩这个世界', apply: '保存并重新开始',
      short_MF_RADIO: '电台', short_HOLD2: '2 号货舱', short_SEA_CHEST: '海底门', short_WX_LOG: '天气',
      sep: '、', task_crew: '{task}：{crew}',
      back_explore: '← 回到驾驶台', visits: '进入海图桌次数', chart_time: '在海图桌的时间',
      after_first: '第一次看过任务后又去查看的内容',
      // 各天共用：卡牌、每日一项主要工作、决策记录里的卡牌时间
      done_today: '今天已完成 · {task}', earlier_today: '今天早些时候', kind_MEMORY: '回忆', kind_EVIDENCE: '证据',
      daily_limit: '每位船员每天只做一件主要工作。任务做完了，卡也不会回来。',
      cards_h: '卡牌：可获得、已获得、首次查看', cards_help: '单位是从本次游玩开始算起的秒数。“可获得”是玩家最早能找到这张卡的时刻；“首次查看”是第一次在船长手记里打开它的时刻。玩家看不到这一栏。',
      wx_h: '17:45 天气情况', wx_help: '17:45 自动打开，每份资料旁边都有 Claire 的说明；细节可看可不看。打开细节、词语说明或对照都不会改变故事，也不能说明玩家看懂了或权衡过。玩家看不到这一栏。',
      wx_sources: '面板上的来源', wx_opened: '显示次数', wx_inspected: '打开过的细节', wx_terms: '打开过的词语说明', wx_compared: '对照过', wx_time: '停留时间',
      docs_h: '在检查视图里看过的文件', docs_help: '五件事分开记录，从不合并：文件在房间里（可获得）、玩家在检查视图里打开了它、看过哪几行、卡已收进手记、之后在手记里打开过卡。看过某一行不说明玩家怎样理解它。玩家看不到这一栏。',
      th_doc: '文件', th_env: '在房间里', th_insp: '检查过', th_lines: '看过的行', th_col: '卡已获得', th_jr: '在手记里打开', times: '{n} 次',
      th_card: '卡牌', th_type: '类型', th_avail: '可获得', th_obt: '已获得', th_view: '首次查看', not_yet: '—', in_memory: '（回忆中：回忆里的时间）'
    }
  }
};
