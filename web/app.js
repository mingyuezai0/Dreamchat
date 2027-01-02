
(function(){
'use strict';
/* @dreamchat-core */

// Android 原生窗口已经扣除了系统栏高度。
try{
  if(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() !== 'web'){
    document.documentElement.classList.add('native');
  }
}catch(e){}

var LS = { set:'ds_settings', convs:'ds_convs', chars:'ds_chars', hist:'ds_history', cards:'ds_cards', worlds:'ds_worlds', board:'ds_board', trash:'ds_trash' };
var TRASH_MAX = 30;   // 垃圾桶最多保留最近删除的 30 项
var DEFAULT_BASE = 'https://api.deepseek.com/v1';
var PRICES = { 'deepseek-v4-flash':{in:0.14,out:0.28}, 'deepseek-v4-pro':{in:0.435,out:0.87} }; // USD / 百万 token
var REPLY_GAP = 1500;   // 多人轮流回复之间的间隔（毫秒）
var CLEAR_WAIT = 5;     // 清空记录确认等待秒数
var APP_VERSION = '0.5.3';   // 当前版本：每次更新 +0.0.1，逢十进一（0.2.9 → 0.3.0，不使用 0.2.10）
var CHANGELOG = [            // 更新日志（v 最新在前，每次更新往列表头部加一条）
  { v:'0.5.3', date:'2027-01-02', title:'聊天、识图与联网搜索', items:[
    '#新增',
    '新建聊天即可直接提问。全局可保存多个模型，每个会话独立选择模型和联网开关。',
    '模型上下文默认为 1M，可手动修改。普通回复按设置长度选取历史，保留已指定的旧版长度。',
    '支持按模型设置文本与图片输入，提供识图检测。联网回答可查看网页来源。',
    '酒馆可从同一本世界书一次生成多张角色卡。新增 16 张日式二次元正脸头像，男女角色各 8 张。世界书可选 3 张独立风景封面。',
    '#修复',
    '重置 AI 回复只重写该条，保留之后的其他消息。',
    '#优化',
    '模型按接口分组，选择窗口跟随主题。聊天可改名，导出、清空和删除合并到「重要操作」。',
    '调整消息间距，字数移到头像下方，会话总数移入搜索框。支持调整消息字体大小与台词强调色。'
  ]},
  { v:'0.5.2', date:'2026-12-29', title:'群聊与故事合并 · Rust 核心重构', items:[
    '#修复',
    '安卓版可从 v0.5.1 直接覆盖更新并沿用存档。修复提示已导出却找不到文件的问题，导出记忆、角色卡和世界书时可选择文件夹和文件名，写入完成后才提示成功。',
    '全局设置的输入框跟随主题，酒馆可直接在应用内选择角色卡和世界书。',
    '#优化',
    '新建会话不再预设 AI 成员。可从设置添加角色或导入角色卡。',
    '原群聊与故事合并为群聊，统一使用旁白、神态和台词。已有会话继续保留原来的名称和记录。',
    '沿用原有界面和存档格式，统一会话读取、记忆转移和聊天请求处理。'
  ]},
  { v:'0.5.1', date:'2026-12-17', title:'聊天与资料库改版 · 无损压缩 · 六档思考', items:[
    '#新增',
    '全局设置改为保留侧边栏的独立页面，页签和底部操作固定，表单独立滚动。',
    '手机长按消息即可删除、编辑、复制或重置，问号提示改为浮动小窗。全局设置新增关闭、少量、完整三档交互动画，默认完整。',
    '思考等级统一为关闭思考、low、medium、high、xhigh、max，新聊天默认 high。模型名称右侧可以识别模型，下方列表点选即填入。',
    '#修复',
    '压缩只缩短模型上下文，不再删除聊天记录。修复旧进度导致角色记忆停更、后台更新被旧表单覆盖的问题。',
    '调整手机键盘避让，首页搜索不再挤压页面。Android 支持透明系统栏并跟随主题切换图标明暗。',
    '#优化',
    '输入区合并重复工具，手机用图标发送；顶部仅显示上下文图标和占用比例。长对话分页显示，流式回复按帧更新。',
    '默认侧栏改白，新建会话菜单配图标。酒馆、角色卡、世界书保留侧栏，去掉横幅，资料库可搜索。三种会话仅使用默认或上传头像，统一控件高度。'
  ]},
  { v:'0.5.0', date:'2026-12-17', title:'界面与头像改版 · 模型识别 · 使用文档', items:[
    '#新增',
    '全局设置和群聊、故事、私聊的 API 设置都可以自动识别可用模型，支持选择或手动填写。',
    '侧栏「文档」替代黑板，提供入门教程、会话指南与常见问题。原有便签可在「归档」中查看。',
    '按会话名称或成员搜索，输入框可直接打开图片、骰子和消息搜索。',
    '#修复',
    '修复角色卡和世界书过多时被压缩的问题，列表可以滚动，详情页删除确认弹窗显示在最上层。',
    '修正全局模型输入框底色，兼容浏览器自动填充。',
    '早期单会话存档迁移成功后再清理旧记录，避免写入失败造成丢失。',
    '#优化',
    '重绘群聊、私聊、故事和 16 款 AI 头像，适配旧版内置头像和自定义图片。',
    '重做酒馆和四处设置布局，说明收进「？」按钮，手机端优化表单、目录、列表与触控操作。',
    '新建、置顶、会话设置和总结使用图标，消息操作换为半透明图标，移除会话底部模型入口。',
    '启动页背景、月牙与标题跟随默认、深色和卷轴主题。',
    '发送时仅追加新消息，减少长对话重复渲染。'
  ]},
  { v:'0.4.9', date:'2026-11-15', title:'存档更可靠 · 图片占用保护 · 更新日志分类', items:[
    '#新增',
    '更新日志按「新增 / 修复 / 优化」三类分组显示，一眼看清这次改了什么',
    '#修复',
    '存储写满时保存会失败却没有任何提示（关掉页面才发现记录没了），现在会明确提醒并给出处理办法',
    '交接包里的测试脚本与安卓 / 桌面打包脚本写死了旧项目路径，换目录后校验与打包直接报错',
    '#优化',
    '存档只写真正变化的部分，聊天记录和图片多时保存更顺、更省',
    '单个聊天的图片占用接近本机上限时会提前拦住并提示，不再出现「发得出去、存不进去」',
    '上下文占用与费用估算改用接口回报的真实用量校准，数字更准',
    '桌面版改为只提供便携版（单个 exe、免安装、拷走即用），不再出安装包'
  ]},
  { v:'0.4.8', date:'2026-09-10', title:'剧情转场角色 · 私聊开场白 · 续写剧情搬家 · 酒馆 png 导入导出 · 费用真实统计 · 垃圾桶清理', items:[
    '群聊 / 故事新增默认的「转场」角色：在「下轮对话」里选中它就是开启剧情转场，它会第一个回复，把上一段剧情平滑地过渡到下一段。它不是故事里的角色，不参与对话——只能设置「转场风格」和「发言格式」两项，也删不掉',
    '私聊新增「开场白」：在「智能体」页签写好 TA 的第一句话，新建私聊时会自动发出来；写好后想重来，点「重发开场白」即可',
    '「续写剧情」从群设置搬到了主页「＋」（在「导入记忆」上面）：选好文件、并在弹窗里选「群聊 / 私聊 / 故事」其中一种，就会直接新建一个会话接着往下写（私聊模式只取主角一位作为私聊对象）',
    '角色卡 / 世界书支持「酒馆 png」：导入时会自动读出图里嵌的卡片数据（角色卡或世界书自己判断），并把 png 本身的图裁成头像；导出时多了「酒馆 png」，会把头像画进 400×600 的图里、数据一起嵌进去，可直接拖进酒馆使用。导出格式现在是 md / txt / 梦语 json / 酒馆 png 四种',
    '「费用」改为按接口回报的真实 token 用量统计（回复和后台的记忆、时间线、总结等调用都算进去），并显示调用次数；接口没回报的才退回按字数估算，且会说明',
    '垃圾桶新增清理功能：每条记录右边有单独删除（✕），顶部有「全部清理」；删除都会先弹应用内确认窗',
    '删除角色卡 / 世界书 / 成员 / 关键词 / 便签的确认窗都换成软件自己的弹窗（不再用系统弹窗）——重的删除要等 5 秒倒计时，关键词和便签这类轻的直接确认',
    '「回到底部」箭头挪到对话区右下角（「＋」左侧）；角色卡 / 世界书列表过多时能正常滚动，不再挤在一起',
    '手机端查看图片时，按系统返回键会先退出图片查看，不再直接退出聊天；「关于」页简介改为「完全在本地软件中运行」'
  ]},
  { v:'0.4.7', date:'2026-09-10', title:'发图片 · 剧情日历 · 人物详情 · 上下文长度 · 回到底部 · 手机状态栏适配 · 动效', items:[
    '「＋」里新增「图片」：三个模式都能选图（一次最多 5 张，点缩略图右上角的小 ✕ 可单独删掉），配着你写的文字一起发给 AI；图片会显示在消息里，点一下可以放大看',
    '消息区新增「剧情日历」：在「＋」→「时间线」右上角点日历图标，就能看年月日与星期（正常月历排布）。剧情第一次发言时会按角色卡 / 世界观推导出当天日期，之后随剧情推进自动改（你提到「三天后」这类说法就会往后走），也可以自己点某一天改日期；AI 角色会照着日期与星期行事（学生周末不上学、深夜会犯困等）',
    '点消息里 AI 的头像或名字，就能查看 TA 的人物详情——人设、记忆、关键词一屏看完（只读，不给改），要修改仍到设置里',
    '「总结」窗口右上角新增上下文百分比；「全局设置 → 模型配置」与各聊天的「设置 → API」都能填「上下文长度」，支持 128000 / 128k / 1m 三种写法；自动总结改为按上下文长度的 50% / 75% / 100% 触发（老版本填过的绝对字数会自动换算）',
    '生成回复时视图默认停在回复开头，不再跟着最新内容一路往下滚（可在「全局设置 → 界面设置」关掉）；不管开关如何，只要没停在最底部，对话区底部中间就会出现「回到底部」箭头，点一下平滑回到最新',
    '手机端系统栏适配：状态栏不再盖住主页顶部，home 三键（手势条）与状态栏的底色、图标明暗都跟随当前界面风格（三主题各自配色）',
    '手机端点击界面不再出现蓝色半透明高亮块；点设置里的「详情」不再自动弹出输入法，要点文本框才弹',
    '所有设置窗口的底部「取消 / 保存」固定在窗口最下方，内容再长也随时点得到；界面上不再显示具体网址（跳转功能不变）',
    '界面动效调轻：按钮点击只做位移与透明度变化（不再过渡背景色、阴影这些每次都要重绘的属性），滚动与流式输出的回调也改到动画帧里执行，低端机上不再卡顿；三种界面风格都适配，系统开启「减少动态效果」时会自动关掉动画'
  ]},
  { v:'0.4.6', date:'2026-09-10', title:'对话温度 · 思考等级 · 续写生成温度 · 酒馆措辞 · 故事头像 · QQ 群链接', items:[
    '「AI成员 / 智能体」页签最下方新增「对话温度」滑杆（0.0–2.0，默认 0.9）：控制本聊天里 AI 回复的随机性，越低越稳定保守、越高越有创意，每个聊天单独设置',
    '「续写剧情」页签新增「生成温度」滑杆（默认 0.7）：控制生成成员人设 / 世界观 / 玩家设定时的随机性，越低越忠于原文、越高人设越放得开',
    '「API」页签最下方新增「思考等级」：Medium / High / Max 三档，每个聊天单独设置，会真实作用在请求上（深度思考模式）；再点一次已选中的档位即可关闭思考——关闭后回复更快，且「对话温度」正常生效',
    '全局设置里的「深度思考模式」改为决定「新建聊天」的默认档位（开启＝Medium），已有聊天以各自的思考等级为准',
    'QQ 群链接换成新的入群链接，界面上不再显示群号',
    '「酒馆」里「结识世界书」统一改为「收集世界书」（按钮、弹窗与提示语）',
    '故事模式的默认头像改为一本摊开的书，去掉原来多余的笔画；教程措辞同步更新'
  ]},
  { v:'0.4.5', date:'2026-09-10', title:'垃圾桶恢复 · 导出选格式 · 续写剧情带时间线 · 头像裁剪 · 关系图关系名 · 关于链接确认', items:[
    '主页侧边栏「黑板」上方新增「垃圾桶」：删除的角色卡、世界书、聊天都会先收进这里（最多保留最近 30 个），点「恢复」就能复原——聊天按原样恢复（成员、消息、世界观、时间线都在），角色卡与世界书回到各自的库',
    '导出角色卡 / 世界书时先弹出小窗选择文件格式：md / markdown 是纯文本格式，方便阅读、编辑与分享；梦语 json 是完整备份，可原样导入回来（含头像）',
    '「续写剧情」现在会把原文的剧情按发生顺序整理成一条「剧情时间线（世界观记忆）」，接着往下续写时事件先后有据可依；角色卡成员的记忆也改为按时间顺序记录，并且只记 TA 亲身经历或被告知的事',
    '角色的记忆与发言加入时间顺序约束：越早发生的事记在越前面，提到过去的事先后不会颠倒；角色不会知道、也不会提起自己没参与也没人告诉过 TA 的事',
    '关系图里连线上的「关系名」改为画在角色头像之上（原来会被头像挡住看不到），关系名较长时会自动折成两行显示',
    '上传图片做头像时可以先裁剪：拖动图片调整位置、滑动缩放，还能「查看原图」；头像导出分辨率提高，不再模糊（透明图保留透明、照片存为较小的 JPEG）',
    '「关于」页面：QQ 群链接补上（群号 598382490，点击后会复制群号，便于在 QQ 里搜索加入）；简介「让它们一起演剧情」改为「让它们一起演绎剧情」',
    '「关于」页面的 GitHub / 哔哩哔哩 / QQ 群链接，点击后先弹小窗确认，点「取消」不会跳转'
  ]},
  { v:'0.4.4', date:'2026-09-07', title:'剧情时间线（世界观记忆）· 关键词自主成长 · 总结仅作者可见 · 安卓返回键', items:[
    '三个模式的世界观都加上了「剧情时间线（世界观记忆）」：在设置页的「世界观」里可以手动编辑，AI 也会每过一段时间把一路推进的剧情自动续写进去；消息区「＋」新增「时间线」小工具，随时查看 / 复制这条线。它只给作者（玩家）看，角色不会看到，防止角色知道不该知道的事、剧情错乱；随「记忆转移」一起备份',
    '「总结」改为只给作者（玩家）看：不再注入给角色，防止故事剧情发生错乱——角色只记得自己亲身经历或听说的剧情（他们的「记忆」）；「同时压缩角色记忆」现在只精简角色自己的记忆，重要剧情与关键信息会保留、不会丢',
    '角色经历对塑造有长期重大影响的情节后，会在记忆提炼时自主给自己新增「关键词」；关键词不限于性格——也可以是某个时间、地点、物品、人物、事件、身份、目标、关系等，词长不限，只按重要程度给数量（一般到约 40 个就不再自动新增）',
    '手机端：点系统返回键不再直接退回桌面，而是和软件自己的返回键一样一层层往回走（先关弹窗 → 收起「＋」菜单 → 聊天返回主页列表 → 主页子页退回会话列表），在主页最底层时会先弹「是否退出软件」的确认框',
    '主页「＋」菜单里「新建故事」下方新增「新建攻略」「新建模拟」两个占位入口，对应后面会推出的「攻略模式」「模拟模式」，目前点了会提示开发中'
  ]},
  { v:'0.4.3', date:'2026-09-03', title:'字数拆成范围 + 强制字数 · 记忆按剧情合理知晓 · 下轮对话布局与滑动 · 卡/书智能导入', items:[
    '「＋」里的「字数」拆成两个：「字数范围」保留原来的上限 / 下限；新增「强制字数」——用 O / N 开关打开后可点档位或输入目标字数，AI 回复会强制写到约 N 字（允许 ±10% 误差），关闭后自动回到「字数范围」',
    '角色的记忆只在「剧情合理知晓」时才写入：按「我」的发言把对话切成一轮一轮，角色只从自己参与回复的轮次里提炼记忆，不再把角色未在场、不知情时发生的事写进自己的记忆',
    '「下轮对话」的「随机顺序」按钮固定到「下轮对话」文字右侧，人数再多也不会被挤到后面',
    '「下轮对话」的角色横排现在可以滑动：桌面端用鼠标滚轮或按住左键拖动、手机端手指滑动，都能看到后面的角色',
    '「角色卡」导入和「世界书」一样先弹窗确认文件类型：txt / md / markdown 或梦语 json',
    '导入 txt / md / markdown 时会自动判断是否已符合「角色卡 / 世界书」格式：符合就直接用；不符合（比如小说、散文、零散设定）就调用 AI 整理成规范格式——人设、世界观内容一字不改，只按剧情与重要程度提炼关键词（可能一个都没有，也可能多个）'
  ]},
  { v:'0.4.2', date:'2026-09-03', title:'私聊关键词详情修复 · 关键词数量按剧情而定 · 酒馆结识先填意向', items:[
    '修复私聊「智能体」的关键词无法展开查看 / 编辑详情：现在点每条关键词右侧的「详情」即可展开它的详情说明，可查看也可直接改写',
    '「世界书」「角色卡」的「提取」「模仿」和「续写剧情」生成的关键词不再固定只有 3 个：会按该角色 / 世界观在剧情里的重要程度灵活给出，可能一个都没有，也可能有好几个',
    '「酒馆」的「结识角色卡」「结识世界书」新增填写意向弹窗：结识角色卡前可填「姓名 / 性别 / 大致人设」，结识世界书前可填「世界名 / 类型 / 大致世界观」；填了就会尽量沿用（姓名 / 世界名会固定采用），没填的部分交给 AI 补全——「根据已有卡 / 书生成配套」功能不变'
  ]},
  { v:'0.4.1', date:'2026-09-03', title:'消息重置重做 · 私聊智能体导入角色卡', items:[
    '「重置」消息重做（双端）：重置任何一条 AI 回复或「我」的消息时，都会先把这条之后的所有消息删掉，再按之前的剧情重新生成——不再出现新回复接在旧消息后面、内容错乱的现象',
    '「我」的消息点「重置」现在会保留这条本身，只重新生成它之后的 AI 回复；原来会连这条一起删掉',
    '私聊「智能体」支持「从已有角色卡导入」：在私聊设置的「智能体」页从角色卡库挑一张卡，3 秒内确认即可直接覆盖智能体的名字、头像、人设、关键词与记忆，超时自动取消'
  ]},
  { v:'0.4.0', date:'2026-09-01', title:'破甲/提示 · 酒馆自由生成 · 展开按钮修复', items:[
    '「群设置 / 故事设置 / 私聊设置」新增「破甲/提示」页签：在「世界观」和「玩家设定」之间写一段破甲词和提示词，所有角色与世界观都会遵守，且拥有最高优先级——与其他任何设定（人设、世界观、玩家设定、对话规则等）冲突时一律以它为准',
    '「酒馆」改造：可以只生成一张角色卡、或只生成一本世界书；也可以选一张已有角色卡生成配套的世界书、选一本已有世界书生成配套的角色卡',
    '修复「选择下一轮对话」展开按钮：角色太多时点击没反应的裁剪问题彻底解决，点击「⌄」向上展开查看并选择全部在场角色（桌面 + 手机都生效）'
  ]},
  { v:'0.3.9', date:'2026-09-01', title:'字数下限 · 下轮对话展开按钮修复 · 私聊附件不限字数', items:[
    '「字数」小工具新增「字数下限」：可设 5 / 30 / 50 / 100 / 150 / 200 或自定义，默认 5，不超过字数上限；AI 回复必须达到下限，群聊 / 故事 / 私聊都适用',
    '修复「选择下一轮对话」展开按钮：角色多时不再被挤到屏幕外、无法点击（双端都生效）',
    '删除了输入框上方的「点击选择 · 或在消息里 @ 某位在场 AI」提示',
    '私聊「附件」不再限制 3 万字，可读取任意长度的文本文件'
  ]},
  { v:'0.3.8', date:'2026-08-31', title:'私聊模式 · 角色展开 · 续写剧情角色范围 · 私聊附件', items:[
    '新增「私聊」模式：主页「＋」→「新建私聊」，和一位 AI 一对一聊天；「新建聊天」「开始故事」改名为「新建群聊」「新建故事」',
    '私聊设置改「私聊设置」：「AI成员」页签改为「智能体」，直接编辑那一位 AI 的名字、头像、人设、关键词与记忆',
    '「选择下一轮对话」新增展开按钮：点开向上展开所有在场角色，按重要程度（主要→次要→路人）排序，人再多也能快速选',
    '「续写剧情」新增「生成重要角色 / 生成所有角色」：重要角色合计 ≤8 位人设精细；所有角色按文本人数无上限生成（路人角色人设从简）',
    '私聊消息区「＋」里「关系」改为「附件」：选一个文本文件随消息发给 AI 阅读'
  ]},
  { v:'0.3.7', date:'2026-08-31', title:'世界书 UI 修正 · 提取/模仿带关键词 · 续写剧情视角与总结 · 角色卡提取/模仿', items:[
    '「世界书」页面的「提取」「模仿」按钮改为横长竖短的扁宽样式，与「创建」同尺寸，排在「创建 / 导入」下一排并列',
    '「提取」「模仿」生成的世界书会按剧情给出 1-3 个「关键词」（各带一句详情）',
    '「续写剧情」新增「第一人称 / 第三人称」选择：第一人称不会在 AI 成员里生成主角角色卡，「玩家设定」即主角设定（玩家代入）；第三人称会生成主角角色卡，「玩家设定」留空等玩家自填',
    '「续写剧情」新增「总结精炼度」：AI 会把文本的剧情流程总结进会话「总结」，续写时原剧情走向不会遗忘',
    '主页「角色卡」新增「提取」「模仿」：输入文本里某个角色的名字即可提取 / 模仿该角色，生成含人设与关键词的角色卡；文本里没有该角色时会提示「该文本没有该角色」'
  ]},
  { v:'0.3.6', date:'2026-08-31', title:'精炼度 · 世界书 2×2 布局 · 群设置续写剧情', items:[
    '「提取」「模仿」世界书新增「精炼度」：可设置生成的世界书目标字数，AI 会按该字数生成、且内容忠于原著、不编造原文没有的设定',
    '世界书面板的「创建 / 导入 / 提取 / 模仿」改为 2×2 布局，样式与角色卡「创建 / 导入」一致',
    '群设置 / 故事设置新增「续写剧情」页签：导入一部 txt / md / markdown 小说或剧情文本，AI 会自动分析生成一批 AI 成员（自动判定主要 / 次要 / 路人角色，并为每人生成人设、记忆与关键词）、世界观（含世界观关键词）和玩家设定，一键应用到本会话（替换现有成员）；导入时可分别设置「AI 角色人设 / 世界观设定 / 玩家设定」的精炼度（最低字数）'
  ]},
  { v:'0.3.5', date:'2026-08-31', title:'世界书导入扩展 · AI 提取/模仿世界观 · 世界观随剧情演化', items:[
    '世界书导入支持 txt / md / markdown 文件：点「导入」会先弹小窗选择「导入 txt、md、markdown 文件」或「导入梦语 json 文件」',
    '世界书新增「提取」「模仿」：提取可导入小说文件让 AI 提炼世界观（完整提取整本 / 简单提取截断大文件）；模仿可额外填写「模仿要求」，按原小说世界观仿写一本风格相似、内容原创的新世界书',
    '世界观会随剧情推进自动更新：剧情让世界发生重大变化时，AI 会在记忆提炼时自动改写世界观描述，跟进当前剧情'
  ]},
  { v:'0.3.4', date:'2026-08-31', title:'编辑框保持原文大小 · 操作栏紧凑 · 关系图跟随剧情 · 关键词演化 · 酒馆结识', items:[
    '编辑角色消息时，文本框保持原消息的大小，不再变小',
    '桌面端消息操作栏（删除 / 编辑 / 复制 / 重置）不再被均匀拉开，按钮紧凑排列，字数角标仍靠最右；手机端不变',
    '角色关系网不再卡在稀疏的几条线：提高分析输出上限、提示词更完整，且剧情明显推进后再次打开会自动重新分析，让关系网跟着剧情长出来',
    '关键词详情会随剧情发展自动更新：例如关键词是「杀父之仇」，报了仇后详情会自动改成「已复仇，放下了心结」（记忆提炼时顺带完成）',
    '「集市」更名为「酒馆」，新增「结识」：AI 一键生成一位新角色与配套世界书，直接存入角色卡库与世界书库'
  ]},
  { v:'0.3.3', date:'2026-08-25', title:'消息界面精简 · 手机端更清爽', items:[
    '聊天顶部不再显示「在场：…」成员提示，只保留成员数量，界面更简洁',
    '手机端聊天界面不再显示左上角的群头像，群名与成员数向左占位，界面更清爽',
    '每条消息的字数角标移到操作栏（删除 / 编辑 / 复制 / 重置）同一排的右下角，节省空间；自己发送的消息不显示字数'
  ]},
  { v:'0.3.2', date:'2026-08-25', title:'消息删除 · 字数角标 · 手机标题横滚 · 删除回主页', items:[
    '每条消息新增「删除」：删除该条消息的同时，也会从所属角色当前记忆里移除这条消息的内容；按钮在「编辑 / 复制 / 重置」前面，样式一致，手机端同样在消息滚入屏幕时才显示',
    '每条消息右下角新增「字数」角标，显示该条消息的字数；手机端同样只在消息滚入屏幕时显示',
    '手机端聊天界面：群聊 / 故事名字超过一行宽度时改为从左往右横向滚动，不再换到第二排往下显示',
    '手机端「总结」按钮改为两行显示：「总结」在上、「【上下文…k】」在下，仍是同一个按钮（更窄更高）；桌面端保持单行不变',
    '删除群聊 / 故事后直接回到主页，不再自动跳到第一个群聊'
  ]},
  { v:'0.3.1', date:'2026-08-24', title:'桌面版与安卓版打包', items:[
    '新增 Windows 桌面版：用 Electron 把网页版打包成可安装的 exe（NSIS 安装包）与单文件便携版，界面与网页版完全一致',
    '打包工程位于 electron/ 目录：npm install 安装依赖，npm run dist 一键构建；主进程会把「关于」面板里的外部链接交给系统浏览器打开',
    '应用自带品牌图标（弯月 logo），安装时可选安装目录并创建桌面 / 开始菜单快捷方式',
    '新增 Android 手机版：用 Capacitor 把网页版封装成原生 APK（应用名「梦语」、弯月 logo 图标），界面与网页版一致，外部链接自动交给系统浏览器打开',
    '打包工程位于 mobile/ 目录：npm install 安装依赖，npm run sync 同步网页资源；一键出 APK 走 D:\\Capacitor\\build-apk.bat（工具链 JDK / Android SDK / Gradle 在 D:\\Capacitor 下各自成文件夹存放）',
    '手机版数据与桌面版、网页版互相隔离，首次运行需重新配置 API Key'
  ]},
  { v:'0.3.0', date:'2026-08-24', title:'开屏页 · 版本号逢十进一', items:[
    '新增开屏页：每次进入软件时，屏幕中央显示「梦语」弯月 logo 与名称（白底、双端适配），短暂停留后自动淡出进入主界面',
    '开屏页的配色与字体固定不变，不受「界面设置」里的 UI 风格（默认 / 暗夜 / 卷轴）影响',
    '版本号规则修正为逢十进一：0.2.9 之后为 0.3.0（此前 0.2.10 作为历史版本保留不变）'
  ]},
  { v:'0.2.10', date:'2026-08-24', title:'角色分级标记 · 移除NPC与人数上限 · 关系图头像修复', items:[
    '修复关系图：圆圈里的头像颜色不再跟随背景 / 风格变化（默认 / 暗夜 / 卷轴三种风格下头像颜色都固定）',
    '移除「NPC角色」功能，群聊 / 故事不再有角色数量上限，可自由添加成员',
    '群设置 AI 成员列表不再显示人物简介',
    '新增角色分级标记：编辑成员时可标记为「主要角色」（最多 10 个，记忆保留更多细节）/「次要角色」（最多 20 个，保留关键信息）/「路人角色」（无上限，按剧情需要保留），记忆提炼与压缩都会按级别保留不同详略',
    '角色分级标记随记忆转移备份一并导出与还原'
  ]},
  { v:'0.2.9', date:'2026-08-24', title:'关系图升级 · 大窗口 · 双显示 · 收录路人', items:[
    '「关系」改为大窗口显示（桌面居中窗口、手机近全屏），点击窗口外的遮罩即可关闭',
    '关系图支持两种显示方式：圆圈里显示角色头像 + 名字在下方，或圆圈里直接显示角色名字；可在关系窗口里切换、选择会记住，三种风格都保证可读',
    '除了已设定的角色，NPC 扮演过、或对话里提到过有明显戏份的角色也会出现在关系网图中（由 AI 判断取舍，几乎没剧情的路人不会录入）',
    '「我」（用户）不管有没有明确关系，都会与每个已设定的角色相连；关系判断不清时显示「关系未知」'
  ]},
  { v:'0.2.8', date:'2026-08-24', title:'关系图 · 角色关系可视化', items:[
    '群聊 / 故事右下角「＋」新增「关系」：进入新界面查看当前群聊 / 故事里角色之间的人物关系网络',
    '人物关系由 AI 根据对话自动分析（敌人、兄弟、师徒等），没有交集或关系不明的人物不会相连',
    '点任意角色即可把 TA 设为中心，中心切换带平滑动画；关系图支持拖拽平移与滚轮 / 双指缩放，桌面与手机、三种风格通用'
  ]},
  { v:'0.2.7', date:'2026-08-24', title:'NPC 路人绝不冒充已设定角色', items:[
    '故事里的 NPC 扮演路人时，提示词会列出已设定好的角色名并明确禁止使用，路人只能起这些名字之外的新名字',
    '即使模型偶尔仍写了已设定角色的名字，也会自动剥掉该名字前缀，以「NPC角色」身份保留内容，不再冒充该成员'
  ]},
  { v:'0.2.6', date:'2026-08-24', title:'故事头像框改方形 · 神态动作主语用角色名', items:[
    '故事的会话头像框从圆形改为和群聊一样的圆角方形，靠配色区分：群聊是紫色（双人图标）、故事是暖色（书和笔）',
    '故事里角色的「神态 / 动作」主语统一用角色名字（如「小美托着下巴」），不再用「我」；台词里说话时可以自称「我」，不受影响'
  ]},
  { v:'0.2.5', date:'2026-08-24', title:'默认头像与头像框 · 教程原地更新', items:[
    '群聊未设置头像时默认显示「两个人形」描边图标，故事默认显示「一本书加一支笔」描边图标，聊天列表和顶部都会显示',
    '会话列表新增头像框区分：群聊是方形头像框、故事是圆形头像框，深色 / 卷轴风格也配好了各自的配色',
    '黑板功能教程升级改为「原地改旧教程便签」，不再新增便签；用户已删掉的教程便签不会重新贴出'
  ]},
  { v:'0.2.4', date:'2026-08-24', title:'关键词 UI 优化 · 教程更新 · 风格还原修复', items:[
    '关键词的「词」输入框改短（最多 20 字），「详情」改为词框右侧的「详情」按钮，点击展开 / 收起，查看和编辑更方便',
    '关键词相关的输入框在黑夜风格与卷轴风格下的文字不再看不清，配色统一适配两种风格',
    '修复：切换风格后不点「保存」就退出设置界面，之前只是预览的风格仍会保留的问题；点遮罩退出也会还原回已保存的风格',
    '黑板的功能教程内容已随新功能更新；以后功能有较大更新时会同步刷新教程（老用户也会补收到一次新教程）'
  ]},
  { v:'0.2.3', date:'2026-08-24', title:'关键词 · 防遗忘', items:[
    'AI 角色与世界观都能单独添加「关键词」：每个关键词可点击添加并编写详情，角色卡与世界书里也能编辑',
    '有人提到某角色的关键词时，该角色会先查看关键词详情，再按剧情需要选择性作出反应',
    '有人提到某世界观关键词时，所有成员都会查看关键词详情进行回忆，再按剧情需要选择性反应，防止对话太久后遗忘关键事件',
    '角色卡 / 世界书的关键词随导入一起带入群成员 / 世界观；记忆转移备份会完整带上关键词及其详情',
    '关键词可删除但需要确认；关键词详情不会被「总结」压缩'
  ]},
  { v:'0.2.2', date:'2026-08-23', title:'群接口按 Key 门控', items:[
    '群设置 / 故事设置里的「官方接口网站 / 模型名称」不再单独生效：只有本群填了 API Key 时，它们才随 Key 一起对本群生效；本群 Key 留空则完全用全局设置（Key、接口、模型都用全局的）',
    '本群填 Key 时自动去除首尾空格，纯空格等同没填、回退全局 Key'
  ]},
  { v:'0.2.1', date:'2026-08-23', title:'群级接口三件套 · 库操作不打扰', items:[
    '「群设置 → API」更完善：除了 API Key，还能单独填官方接口网站与模型名称，三项都可留空回退全局设置',
    '每个群 / 故事的接口地址、模型名、Key 独立生效：发送、记忆提炼、总结、记忆压缩、费用估算都用本群自己的配置',
    '导出 / 导入 / 保存 / 删除「角色卡 · 世界书」不再往聊天消息里弹提示，操作更安静'
  ]},
  { v:'0.2.0', date:'2026-08-23', title:'NPC只当路人 · 总结压记忆 · 神态不改橙', items:[
    '黑板的描述文案已精简，删去多余提示语',
    '三条「功能教程」便签改为对还没有收到过的用户（含老用户）也补贴一次；拼在已有便签后面，删掉后不再出现',
    '固定「NPC角色」只会扮演路人 / 临时角色：即使 AI 在回复里写了群成员的名字，也不会冒充群成员身份；NPC 的编辑界面可以查看并编辑它按角色分开的记忆（名字 / 在场固定不可改）',
    '「总结」新增可选开关「同时压缩角色记忆」：开启后总结完会把各成员的记忆也压缩一遍，重要事件（关系、冲突、承诺、玩家的关键决定等）比普通记忆保留更多细节；手动 / 自动总结都会生效',
    '修复故事显示 bug：神态 / 动作行不再错判成对话的橙色，只有“ ”包起来的台词才是橙色'
  ]},
  { v:'0.1.9', date:'2026-08-23', title:'重置删链 · 旁白复制 · 置顶 · 黑板教程', items:[
    '「我」的消息点「重置」不再放回输入框：从那条消息起删除原文与 AI 的跟随回复（含旁白），并由 AI 重新生成跟随回复',
    '故事的「旁白」块只保留「复制」按钮，不能编辑或重置',
    '手机端「编辑 / 复制 / 重置」与旁白的「复制」只在消息滚到屏幕可见时才显示',
    '黑板为全新用户自动贴出「群聊 / 故事 / 主页」三条功能教程便签，可自行删除，不再自动出现',
    '主页会话列表每个聊天右侧新增置顶小图标：点击置顶排到最前，再点一次取消'
  ]},
  { v:'0.1.8', date:'2026-08-23', title:'消息操作 · 删除不自动新建', items:[
    '每条消息下面新增「编辑 / 复制 / 重置」三个小功能：编辑可随意改写已发出的内容并会被记住；复制一键复制原文；重置可重新生成该条回复，重新生成仍遵循字数上限，我的消息则放回输入框方便改写重发',
    '删除最后一个群聊 / 故事后不再自动新建一个群聊；新用户首次打开仍自带一个默认群聊'
  ]},
  { v:'0.1.7', date:'2026-08-23', title:'二次元头像 · 小工具图标统一', items:[
    '自带头像从 emoji 全部换成二次元风格：新建群聊 / 故事 / 成员的默认头像固定为动漫头像，头像面板可选 16 种二次元头像',
    '聊天右下角「＋」里的小工具（搜索 / 骰子 / 费用 / 字数）图标换成描线风格，与主页图标统一',
    '「⚙ 群设置 / 故事设置」的齿轮图标换成与主页设置一致的描线图标'
  ]},
  { v:'0.1.6', date:'2026-08-23', title:'加号图标 · 界面设置 · NPC角色 · 黑板', items:[
    '「＋ / ×」加号图标、新建 / 创建 / 添加按钮统一换成描线风格图标',
    '界面设置新增「选择对话」开关：开启后「下轮对话」人物条隐藏头像，只显示名字',
    '故事模式新增固定「NPC角色」：剧情需要路人登场时，它临时用自己的名字发言，头像与记忆按角色分开记忆',
    '主页「集市」上方新增「黑板」：像便签一样自由书写公告 / 提醒 / 灵感，多张便签自动保存'
  ]},
  { v:'0.1.5', date:'2026-08-23', title:'主页图标换新', items:[
    '主页功能栏（集市 / 角色卡 / 世界书 / 关于 / 设置）的图标从表情包统一换成描线风格的线性图标',
    '新图标自动跟随主题与选中状态变色，手机端同步适配'
  ]},
  { v:'0.1.4', date:'2026-08-23', title:'导出命名 · 集市 · 关于面板', items:[
    '导出文件名统一规则：角色卡「梦语-角色卡-角色名」/ 世界书「梦语-世界书-世界书名」/ 记忆转移「梦语-记忆-群聊或故事名」',
    '主页功能栏新增「集市」入口（暂未开放）',
    '「关于」面板新增 QQ群、官方网站入口（暂未开放），并为 GitHub / 哔哩哔哩 / QQ群 配上品牌图标'
  ]},
  { v:'0.1.3', date:'2026-08-23', title:'哔哩哔哩主页接入', items:[
    '「关于」面板的哔哩哔哩按钮接入作者主页，点击在新窗口打开'
  ]},
  { v:'0.1.2', date:'2026-08-23', title:'GitHub 开源', items:[
    '「关于」面板的 GitHub 按钮接入开源仓库，点击在新窗口打开'
  ]},
  { v:'0.1.1', date:'2026-08-23', title:'骰子工具 · 主题开关修复', items:[
    '🎲 骰子工具：可选 4 / 6 / 8 / 12 面并自定义每面内容，投出后可重投 / 取消 / 附消息确认发出',
    '修复黑夜、卷轴风格下 O/N 开关开启态不显示紫色的问题'
  ]},
  { v:'0.1.0', date:'2026-08-23', title:'首次发布', items:[
    '多 AI 群聊与故事模式',
    '角色卡 / 世界书库',
    '群设置与总结压缩上下文',
    '搜索 / 费用 / 字数 / 骰子等聊天工具',
    '界面主题',
    '记忆备份'
  ]}
];
var DEFAULT_MINLEN = 5;  // 默认回复字数下限（所有模式）
var LEN_TIERS = [30,50,70,100,150,200];   // 回复字数额设档位
var MIN_LEN_TIERS = [5,30,50,100,150,200]; // 回复字数下限预设档位
var DEFAULT_TEMP = 0.9;      // 每个聊天的默认「对话温度」（与旧版本写死的值一致，升级后手感不变）
var DEFAULT_CONT_TEMP = 0.7; // 「续写剧情」生成设定包时的默认「生成温度」
var TEMP_MIN = 0, TEMP_MAX = 2;   // 温度可调范围
var DICE_FACE_SETS = [4,6,8,12];   // 骰子可选面数
var DICE_DEFAULT_FACES = 6;        // 骰子默认面数
/* 仅用来识别旧存档中两代内置头像，上传图不参与匹配。 */
var F_BOB = 'M40 13 C23 13 14 23 14 37 C14 45 18 51 24 53 C26 53 27 50 26 47 L26 40 C26 36 29 34 33 35 L33 40 L38 40 L38 35 L42 35 L42 40 L47 40 L47 35 C51 34 54 36 54 40 L54 47 C53 50 54 53 56 53 C62 51 66 45 66 37 C66 23 57 13 40 13 Z';
var F_SHORT = 'M40 13 C23 13 14 23 14 37 C14 41 16 44 20 45 L22 45 L22 39 C22 36 25 34 28 35 L28 40 L33 40 L33 35 L38 35 L38 40 L42 40 L42 35 L47 35 L47 40 L52 40 L52 35 C55 34 58 36 58 39 L58 45 L60 45 C64 44 66 41 66 37 C66 23 57 13 40 13 Z';
function avSvg(o){
  var H = o.hair;
  var back = o.long ? '<ellipse cx="17" cy="52" rx="7" ry="15" fill="'+H+'"/><ellipse cx="63" cy="52" rx="7" ry="15" fill="'+H+'"/>'
            : o.twin ? '<circle cx="15" cy="50" r="10" fill="'+H+'"/><circle cx="65" cy="50" r="10" fill="'+H+'"/>' : '';
  var top = o.top || '';
  if(o.ahoge) top += '<path d="M45 12 C47 4 54 4 54 8" stroke="'+H+'" stroke-width="2.4" fill="none" stroke-linecap="round"/>';
  if(o.ears) top += '<path d="M22 24 L28 8 L38 20 Z" fill="'+H+'"/><path d="M58 24 L52 8 L42 20 Z" fill="'+H+'"/><path d="M25 23 L29 13 L35 21 Z" fill="#ffb3c6" opacity=".55"/><path d="M55 23 L51 13 L45 21 Z" fill="#ffb3c6" opacity=".55"/>';
  if(o.bun) top += '<ellipse cx="40" cy="14" rx="6" ry="5.5" fill="'+H+'"/><ellipse cx="40" cy="21" rx="9" ry="3" fill="'+H+'"/>';
  if(o.tie) top += '<circle cx="15" cy="40" r="3.4" fill="'+o.tie+'"/><circle cx="65" cy="40" r="3.4" fill="'+o.tie+'"/>';
  if(o.band) top += '<path d="M24 31 C30 27 50 27 56 31 L56 35 C50 31 30 31 24 35 Z" fill="'+o.band+'"/>';
  return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<rect width="80" height="80" rx="40" fill="'+o.bg+'"/>' + back +
    '<circle cx="40" cy="45" r="25" fill="#ffe4cf"/>' +
    '<ellipse cx="26" cy="47" rx="2.6" ry="3.8" fill="#ffd0b0"/><ellipse cx="54" cy="47" rx="2.6" ry="3.8" fill="#ffd0b0"/>' +
    '<ellipse cx="32" cy="49" rx="4.2" ry="5.2" fill="'+o.eye+'"/><ellipse cx="48" cy="49" rx="4.2" ry="5.2" fill="'+o.eye+'"/>' +
    '<circle cx="33.7" cy="46.8" r="1.6" fill="#fff"/><circle cx="49.7" cy="46.8" r="1.6" fill="#fff"/>' +
    '<circle cx="30.2" cy="50.8" r="1" fill="#fff" opacity=".85"/><circle cx="46.2" cy="50.8" r="1" fill="#fff" opacity=".85"/>' +
    '<path d="M27 37 Q32 35 37 37" stroke="'+o.brow+'" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M43 37 Q48 35 53 37" stroke="'+o.brow+'" stroke-width="2" fill="none" stroke-linecap="round"/>' +
    '<path d="M35 57 Q40 60 45 57" stroke="#d9776b" stroke-width="2.2" fill="none" stroke-linecap="round"/>' +
    '<ellipse cx="26.5" cy="54" rx="3.4" ry="2" fill="#ffb3c6" opacity=".6"/><ellipse cx="53.5" cy="54" rx="3.4" ry="2" fill="#ffb3c6" opacity=".6"/>' +
    '<path d="'+(o.front||F_BOB)+'" fill="'+H+'"/>' + top +
    '</svg>';
}
/* 旧版本将完整 SVG 写入存档。由同一套配色生成旧图作精确匹配，只替换内置头像的显示。 */
function portrait(p, index){
  var hair = p.hair, shade = p.brow;
  var back = p.long ? 'M11 38Q6 60 3 80H77Q73 57 69 38Z' : 'M11 39Q5 61 20 68L60 68Q76 62 69 39Z';
  var fringe = [
    'M11 53C6 20 18 10 40 10S76 23 68 53Q58 44 54 28Q46 43 28 40L35 31Q20 44 18 54Z',
    'M10 48Q3 35 14 23L10 19L22 18Q32 4 47 11Q65 8 69 29L74 27L68 50L59 39L55 28Q49 41 40 43L43 32L27 42L29 33L17 49Z',
    'M11 52C5 24 20 10 40 10S76 25 68 53L60 42L55 31L54 38L43 38L39 28L37 39L25 39L24 33L18 49Z'
  ];
  var style = p.front ? 1 : p.twin ? 2 : index%3;
  var extra = '';
  if(p.twin) extra = '<path fill="'+hair+'" d="M15 30Q-5 33 4 64Q12 63 21 44M65 30Q85 33 76 64Q68 63 59 44"/><path fill="'+p.tie+'" d="M19 27L4 22L5 37L20 34M61 27L76 22L75 37L60 34Z"/>';
  if(p.ears) extra = '<path fill="'+hair+'" d="M10 36L14 3L35 18H45L66 3L70 36Z"/><path fill="#ffc4c9" d="M15 24L17 11L28 19M65 24L63 11L52 19"/>';
  if(p.bun) extra = '<circle cx="40" cy="12" r="12" fill="'+shade+'"/>';
  if(p.ahoge) extra = '<path d="M39 15Q39 -3 56 4Q45 5 44 16Z" fill="'+hair+'"/>';
  var detail = p.band ? '<path d="M13 34Q40 -3 67 34Q40 9 13 34" fill="'+p.band+'"/>' : '';
  if(index === 1 || index === 12) detail += '<path stroke="#594b68" stroke-width="2" fill="none" d="M18 45h16v6q-1 7-8 7t-8-7zM46 45h16v6q-1 7-8 7t-8-7zM34 48q6-4 12 0"/>';
  if(index === 6 || index === 7) detail += '<path d="M35 57H45Q40 67 35 57" fill="#ce626e"/>';
  return '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg">' +
    '<circle cx="40" cy="40" r="40" fill="'+p.bg+'"/>' + extra +
    '<path fill="'+shade+'" d="'+back+'"/><path d="M14 81Q19 63 40 63T66 81" fill="'+p.eye+'"/>' +
    '<path d="M26 66L40 78L54 66Z" fill="white"/><ellipse cx="40" cy="45" rx="27" ry="23" fill="#ffe1cb"/>' +
    '<path fill="'+hair+'" d="'+fringe[style]+'"/><path d="M19 27Q27 14 40 16L34 20Q26 20 19 27M51 17L60 21L59 25Z" fill="white" opacity=".38"/>' +
    '<path d="M21 41l9-1M50 40l9 1" stroke="'+shade+'" stroke-width="2" stroke-linecap="round"/>' +
    '<path d="M22 48Q27 43 31 48V51Q27 59 23 51ZM49 48Q53 43 58 48L57 51Q53 59 49 51Z" fill="'+p.eye+'"/>' +
    '<path d="M25 48h1M52 48h1" stroke="white" stroke-width="3" stroke-linecap="round"/>' +
    '<path d="M20 56h4M56 56h4" stroke="#f79799" stroke-width="4" stroke-linecap="round" opacity=".7"/>' +
    '<path d="M36 57Q40 61 44 57" stroke="#b75c5f" stroke-width="2" fill="none" stroke-linecap="round"/>' + detail + '</svg>';
}
var AV_PALETTE = [
  {bg:'#ffe3ec', hair:'#f2913d', brow:'#c96f26', eye:'#5c3a99', long:true, ahoge:true},
  {bg:'#e3ecff', hair:'#3b2b2b', brow:'#2a1f1f', eye:'#7a4e2b'},
  {bg:'#ffe0f0', hair:'#ff9ec4', brow:'#d97a9e', eye:'#3b6ea5', twin:true, tie:'#e86a8e'},
  {bg:'#fff4d6', hair:'#ffd97a', brow:'#d9a94a', eye:'#2e7d4f', long:true},
  {bg:'#ece4ff', hair:'#b08cf7', brow:'#8a67c9', eye:'#a05ce0', ears:true},
  {bg:'#e0f0ff', hair:'#6aa7ff', brow:'#4a7fc9', eye:'#33385e', long:true},
  {bg:'#e4f7e0', hair:'#7ecb6b', brow:'#5aa04f', eye:'#2f6b3a', ahoge:true, front:F_SHORT},
  {bg:'#ffe4de', hair:'#e0554f', brow:'#b83c36', eye:'#7a2e2e', twin:true, tie:'#ffd7d0'},
  {bg:'#eef0f4', hair:'#c9ccd6', brow:'#9aa0ad', eye:'#4a4f63', long:true},
  {bg:'#f6e7d4', hair:'#8a5a33', brow:'#6b4426', eye:'#3b3b3b', band:'#e0554f'},
  {bg:'#e6e9f2', hair:'#2e2e36', brow:'#22222a', eye:'#8a6b2e', ears:true},
  {bg:'#e3f6fb', hair:'#7fd0e8', brow:'#5aa7bd', eye:'#2e6b8a', twin:true, tie:'#4aa7c9'},
  {bg:'#f2e9dc', hair:'#a97a4a', brow:'#8a5f34', eye:'#5c5c5c'},
  {bg:'#e6f7ef', hair:'#6fd6b0', brow:'#4fa88a', eye:'#2f6b5c', bun:true},
  {bg:'#fff4f0', hair:'#f2e6d8', brow:'#c9b8a3', eye:'#4a5c8a', twin:true, tie:'#ecc2cd'},
  {bg:'#ffe4ec', hair:'#e86a8e', brow:'#c24e70', eye:'#5c2e3b', ahoge:true}
];
var artCatalog = /* @dreamchat-catalog */{};
var artData = /* @dreamchat-art */{};
var femaleIds = Object.keys(artCatalog.female), maleIds = Object.keys(artCatalog.male);
var portraitIds = femaleIds.concat(maleIds), coverIds = Object.keys(artCatalog.cover);
var legacyPortraits = new Map();
var legacyIds = ['f04','m01','f04','f03','f08','m05','m07','m04','f03','f01','m01','m05','m02','f06','f03','f04'];
AV_PALETTE.forEach(function(p,i){
  legacyPortraits.set(avSvg(p),legacyIds[i]);
  legacyPortraits.set(portrait(p,i),legacyIds[i]);
});
// One URL per drawing for this page's lifetime. Store only the stable ID in archives.
var artUrls = new Map();
function artUrl(id){
  if(!artUrls.has(id)){
    var data = artData[id];
    artUrls.set(id, URL.createObjectURL
      ? URL.createObjectURL(new Blob([base64ToBytes(data)],{type:'image/webp'}))
      : 'data:image/webp;base64,'+data);
  }
  return artUrls.get(id);
}
function portraitAvatar(id){
  return {mode:'portrait',value:portraitIds.includes(id) ? id : portraitIds[0]};
}
function personAvatar(av){
  if(!av || !av.mode || !av.value || av.mode==='cover') return defaultAvatar();
  if(av.mode==='svg' && legacyPortraits.has(av.value)) return portraitAvatar(legacyPortraits.get(av.value));
  if(av.mode==='portrait') return portraitAvatar(av.value);
  return av;
}
function worldCover(id){
  return {mode:'cover',value:coverIds.includes(id) ? id : coverIds[0]};
}
function bookAvatar(av){
  if(av && (av.mode==='upload' || av.mode==='url') && av.value) return av;
  return worldCover(av && av.mode==='cover' && av.value);
}
function displayAvatar(av){
  var a = av && av.mode==='cover' ? bookAvatar(av) : personAvatar(av);
  if(a.mode==='portrait' || a.mode==='cover') return {mode:'url',value:artUrl(a.value),artId:a.value};
  if(a.mode==='svg'){
    var svg=displaySvg(a.value);
    // Only trusted app icons are inserted as markup. Preserve other old SVGs as images.
    if(![AV_CHAT,AV_STORY,AV_DM,TRANS_AV,ICON_ME].includes(svg)){
      return {mode:'url',value:'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(String(svg))};
    }
  }
  return a;
}
var ICON_PLUS = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14"/><path d="M12 5v14"/></svg>';
var ICON_GEAR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9.671 4.136a2.34 2.34 0 0 1 4.659 0 2.34 2.34 0 0 0 3.319 1.915 2.34 2.34 0 0 1 2.33 4.033 2.34 2.34 0 0 0 0 3.831 2.34 2.34 0 0 1-2.33 4.033 2.34 2.34 0 0 0-3.319 1.915 2.34 2.34 0 0 1-4.659 0 2.34 2.34 0 0 0-3.32-1.915 2.34 2.34 0 0 1-2.33-4.033 2.34 2.34 0 0 0 0-3.831A2.34 2.34 0 0 1 6.35 6.051a2.34 2.34 0 0 0 3.319-1.915"/><circle cx="12" cy="12" r="3"/></svg>';
var ICON_SEARCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>';
var ICON_DICE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><circle cx="8" cy="8" r="1"/><circle cx="16" cy="8" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="8" cy="16" r="1"/><circle cx="16" cy="16" r="1"/></svg>';
var ICON_CHART = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 16v-5"/><path d="M12 16V8"/><path d="M17 16v-3"/></svg>';
var ICON_LEN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="12" x2="12" y1="20" y2="4"/></svg>';
var ICON_REL = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';   // 关系（三个圆点 + 连线）
var ICON_REL_TYPE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"/><line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="4" x2="12" y2="20"/></svg>';   // 切换为名字显示（Aa）
var ICON_REL_AV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';   // 切换为头像显示（人物）
var ICON_ME = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="12" fill="#7a5cf0"/><path class="rel-av-me" d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle class="rel-av-me" cx="12" cy="7" r="4"/></svg>';   // 关系图「我」的头像：紫盘 + 白色描线人形（三种风格固定，不随主题变色）
var ICON_EDIT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4H5a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h13a2 2 0 0 0 2-2v-7M17 3a2.8 2.8 0 0 1 4 4L11 17l-5 1 1-5z"/></svg>';
var ICON_PIN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m14 3 7 7-3 1-4 5v4L4 10h4l5-4zM9 15l-6 6"/></svg>';
var ICON_SUMMARY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M7 9h4M7 13h8M7 17h5M18 2l1.5 4L23 7.5 19.5 9 18 13l-1.5-4L13 7.5 16.5 6Z"/></svg>';
var ICON_COPY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M15 5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2"/></svg>';
var ICON_RESET = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 4v6h6M3 10a9 9 0 1 1 2 9"/></svg>';
var ICON_TRASH = $('btnTrash').querySelector('svg').outerHTML;
function messageAction(action, label, icon){
  return '<button type="button" class="msg-tool" data-act="'+action+'" title="'+label+'" aria-label="'+label+'">'+icon+'</button>';
}
var messageTools = messageAction('del','删除',ICON_TRASH) + messageAction('edit','编辑',ICON_EDIT) +
  messageAction('copy','复制',ICON_COPY) + messageAction('reset','重置',ICON_RESET);
var OLD_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>';   // 群聊默认头像：两个人形（描边）
var OLD_STORY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 8v13"/><path d="M3 18a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h5a4 4 0 0 1 4 4 4 4 0 0 1 4-4h5a1 1 0 0 1 1 1v12a1 1 0 0 1-1 1h-6a3 3 0 0 0-3 3 3 3 0 0 0-3-3z"/></svg>';   // 故事默认头像：一本摊开的书（描边，v0.4.6 起去掉多余的笔）
var OLD_DM = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>';   // 私聊默认头像：单人描线人形
var AV_CHAT = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path fill="#7561df" d="M0 0H80V80H0Z"/><path fill="#cbc3ff" d="M42 32H57A15 15 0 0 1 65 60L66 68L51 62H42Z"/><path fill="white" d="M15 54L17 43A19 18 0 1 1 33 51L27 50Z"/><path d="M33 23L36 30L43 33L36 36L33 43L30 36L23 33L30 30Z" fill="#7561df"/></svg>';
var AV_DM = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><path fill="#358d94" d="M0 0H80V80H0Z"/><path fill="#97e3d5" d="M0 0H80L40 46Z"/><path fill="white" d="M15 63L18 49A25 23 0 1 1 33 60Z"/><path fill="#3b9498" d="M40 51L29 40C21 29 36 25 40 33C44 25 59 29 51 40Z"/></svg>';
var AV_STORY = '<svg viewBox="0 0 80 80" xmlns="http://www.w3.org/2000/svg"><rect width="80" height="80" fill="#d67550"/><circle cx="61" cy="12" r="34" fill="#ec9660"/><path fill="#ffd799" d="M9 33h62v30Q54 59 40 68Q26 59 9 63Z"/><path fill="#fffaf0" d="M14 27Q29 27 38 36V60Q26 53 14 54ZM66 27Q51 27 42 36V60Q54 53 66 54Z"/><path fill="#fff4b9" d="M40 7Q42 18 51 19Q42 21 40 30Q38 21 29 19Q38 17 40 7M56 12l2 4 4 2-4 1-2 5-2-5-4-1 4-2z"/></svg>';
var avatarUpdates = new Map([[OLD_CHAT,AV_CHAT],[OLD_DM,AV_DM],[OLD_STORY,AV_STORY]]);
function displaySvg(value){ return avatarUpdates.get(value) || value; }
var settings = { apiKey:'', model:'deepseek-v4-flash', thinkLevel:'high', motion:'full', theme:'default', apiBase:DEFAULT_BASE, diceFaces:DICE_DEFAULT_FACES, diceLabels:null, hideChipAvatar:false, relMode:'avatar', keepReplyTop:true, ctxLen:0, contTemp:DEFAULT_CONT_TEMP };
var convs = [];
var activeId = null;
var seq = 1;
var generating = false;
var stopFlag = false;
var activeCtrls = {};
var msgEls = {};
function defaultAvatar(){ return portraitAvatar(portraitIds[0]); }
var avatarDraft = defaultAvatar();
var gsAvatarDraft = convDefaultAv(null);
var libAvatarDraft = defaultAvatar();
var dmAvatarDraft = defaultAvatar();   // 私聊「智能体」头像草稿
var dmKwDraft = [];
/* ---------- 角色分级（主要 / 次要 / 路人） ---------- */
function roleOf(c){ var r = c && c.role; return (r==='main'||r==='minor'||r==='extra') ? r : 'minor'; }

/* ---------- 剧情转场（群聊的转场工具，不能删） ---------- */
var TRANS_AV = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m16 3 4 4-4 4"/><path d="M20 7H4"/><path d="m8 21-4-4 4-4"/><path d="M4 17h16"/></svg>';   // 转场角色头像：一来一往的箭头
var TRANS_NAME = '转场';
var TRANS_STYLE_DEFAULT = '自然过渡：交代时间与地点的变化，承上启下，不突兀；需要时用一两句环境或气氛描写收束上一段。';
var TRANS_FORMAT_DEFAULT = '旁白：……（用一行第三人称旁白完成转场，不写台词、不替任何角色说话）';
function isTransChar(c){ return !!(c && c.isTrans); }
function transCharOf(cv){ if(!cv || !Array.isArray(cv.chars)) return null; for(var i=0;i<cv.chars.length;i++){ if(cv.chars[i] && cv.chars[i].isTrans) return cv.chars[i]; } return null; }
function makeTransChar(){
  return { id:seq++, name:TRANS_NAME, avatar:{ mode:'svg', value:TRANS_AV }, persona:'', memory:'', keywords:[], role:'minor', present:true, lastMemAt:0, isTrans:true, transStyle:'', transFormat:'' };
}
/* 群聊添加首位人物后提供转场工具，已有转场保留自定义风格与格式 */
function ensureTransChar(cv){
  if(!cv || cv.mode !== 'story') return null;
  if(!Array.isArray(cv.chars) || !cv.chars.length) return null;
  var t = transCharOf(cv);
  if(!t){ t = makeTransChar(); cv.chars.unshift(t); }
  t.name = TRANS_NAME;
  t.isTrans = true;
  t.present = true;                      // 转场永远在场
  t.avatar = { mode:'svg', value:TRANS_AV };
  t.persona = ''; t.memory = ''; t.keywords = [];
  if(typeof t.transStyle !== 'string') t.transStyle = '';
  if(typeof t.transFormat !== 'string') t.transFormat = '';
  return t;
}
function transStyleOf(c){ var v = c && c.transStyle; return (typeof v === 'string' && v.trim()) ? v.trim() : TRANS_STYLE_DEFAULT; }
function transFormatOf(c){ var v = c && c.transFormat; return (typeof v === 'string' && v.trim()) ? v.trim() : TRANS_FORMAT_DEFAULT; }
function roleCap(c){ var r = roleOf(c); return r==='main' ? 2000 : r==='extra' ? 600 : 1200; }   // 该角色记忆保留上限（字符）
function roleTok(c){ var r = roleOf(c); return r==='main' ? 800 : r==='extra' ? 300 : 500; }    // 该角色记忆生成 max_tokens
function roleInstr(c){ var r = roleOf(c);
  return r==='main' ? '这个角色是「主要角色」：重要事件、关键台词、人物关系、玩家的重要互动都要尽量详细地保留，细节越丰富越好。'
    : r==='extra' ? '这个角色是「路人角色」：只保留对剧情有实际影响的信息，其余日常内容可以不记。'
    : '这个角色是「次要角色」：只保留关键信息——经历的主要事件、重要的台词与人物关系，用简洁的要点记录。'; }
/* ---------- 关系图状态 ---------- */
var relState = { open:false, center:'我', nodes:[], edges:[], view:{tx:0,ty:0,k:1}, anim:null, drag:false, dragFrom:null, pinch:null, pointers:{}, analyzing:false };
var REL_K_MIN = 0.5, REL_K_MAX = 2.5;
var editCharId = null;
var cmTimer = null;
var cmAction = null;
var cards = [];
var worlds = [];
var trash = [];   // 垃圾桶：{ id, kind:'card'|'world'|'conv', name, at, data }
/* 使用文档随程序离线分发，旧版便签仅在用户查看时读取。 */
var DOCS_VERSION = 30;
var guidePages = [
  { group:'快速开始', title:'第一次对话', intro:'准备好服务商提供的接口地址和 API Key，就可以与第一位角色聊天。', sections:[
    ['配置模型','打开侧栏底部的「设置」，选择「模型配置」。使用官方 DeepSeek 时可沿用默认接口地址。其他服务请填写兼容 OpenAI 的基础地址，通常以 /v1 结尾。','粘贴 API Key，点「识别模型」。从列表选择模型，或手动输入服务商给出的模型名称，点「保存」。'],
    ['创建会话','在「会话」右上角点「＋」，选择「新建聊天」即可直接提问、看图或读附件。想和角色互动时，选择「新建私聊」或「新建群聊」。这两种会话初始都没有角色。点聊天右上角的齿轮，私聊在「智能体」填写名字和人设，群聊在「AI成员」点「添加 AI 人物」。也可以从已有角色卡导入。'],
    ['发送第一条消息','设置好角色后，私聊可以直接发送。群聊先点选角色，或在消息中 @ 角色名。写下开场后，角色会用神态和台词接续剧情，必要时加入旁白。','电脑上按 Enter 发送，Shift + Enter 换行。手机可左右滑动角色列表，点末尾的展开按钮查看全部在场角色。生成时点「停止」可中断回复。'],
    ['找到常用操作','会话列表可按会话名或成员名搜索。点图钉可置顶，再点一次取消。聊天右上角的齿轮打开当前会话设置。聊天可在「API」顶部修改会话名称。导出、清空与删除都在「重要操作」中。各项旁的「？」展开说明，底部的保存和取消按钮始终可用。']
  ]},
  { group:'快速开始', title:'模型与界面', intro:'在全局设置中管理模型，再为每个会话选择要使用的模型。', sections:[
    ['识别可用模型','点「识别模型」可通过 /models 查询服务商的模型列表。选择模型或手动输入模型名，填好显示名称、接口地址、API Key 和输入类型。点模型行展开编辑。可「＋ 添加模型」或在同一接口下添加，选择默认模型或点「设为默认」，最后点「保存」。','在会话齿轮的「API」中从已保存的模型里选择，或选「跟随默认」。升级时旧会话启用过的独立模型会自动加入列表。'],
    ['上下文长度','每个模型默认 1M（1,000,000），可填 128K、0.5M 或纯数字。在会话 API 中也可单独修改，清空后跟随模型。普通回复从近到远选取历史，保留最近的问题。请按服务商的实际限制调整，历史越多可能花费越高。'],
    ['联网搜索','全局默认开启，关闭后所有会话暂停联网。「聊天」默认开启，私聊和群聊默认关闭。可在每个会话的「API」里单独切换。','输入「搜索 故宫博物院 开放时间」可直接查网页。部分时效性问题会自动搜索，公开检索会向必应和 DuckDuckGo 发送关键词。追问可沿用上轮检索主题。选择官方 DeepSeek 搜索会额外计费。客户端会尝试读取相关网页，摘要与正文节选随问题发给模型。展开回答下的网页来源核对原文。输入框「＋」里的「搜索」只查会话消息。'],
    ['对话温度与思考等级','在「AI成员」或「智能体」底部调节对话温度。默认 0.9，调低让表达更稳定，调高让情节更发散。','全局与会话 API 均可选择关闭思考、low、medium、high、xhigh、max。新聊天默认 high；旧会话保留已有档位。可用档位以服务商为准，官方 DeepSeek 开启思考时不发送温度。'],
    ['调整阅读体验','打开「设置」的「界面设置」，预览默认、深色或卷轴风格，保存后启动页也会跟随。拖动「消息字体大小」可调到 12–24 px，选择「消息强调色」可修改剧情台词颜色，默认橙色。也可选择关闭、少量或完整动画（默认完整）。可以隐藏下轮角色头像，或让视图留在回复开头。想看最新内容时，点向下箭头回到底部。'],
    ['查看用量','输入区点「＋」再选「费用」。用量来自接口返回的 token 统计。金额按已知模型单价估算，实际账单以服务商为准。']
  ]},
  { group:'会话指南', title:'群聊与成员', intro:'用角色的在场状态和点选顺序安排每一轮发言。', sections:[
    ['添加角色','点右上角齿轮，在「AI成员」中添加人物或从已有角色卡导入。编辑时可填人设、角色定位、关键词和记忆。开关控制在场状态，离场后即使被提及也会跳过。'],
    ['指定谁先说','在下轮角色栏按顺序点选，小数字是发言顺序。再次点选取消。「随机先后」会打乱这一轮顺序。电脑可以滚轮横移或按住左键拖动。','例如，添加站长和旅客后，先点站长再点旅客，发送「最后一班车停在了站台外」。后发言的角色能看到前面的回答。'],
    ['查看与修改消息','点击 AI 的头像或名字查看只读人物详情。电脑将鼠标移到消息上，手机长按消息即可从菜单选择删除、编辑、复制、重置。','重置一条 AI 消息时只重写该条，停止或失败时保留原文。重置自己的消息仍会移除其后的记录，再从该处开始。'],
    ['控制回复长度','「＋」中的「字数范围」可设上下限。「强制字数」会要求 AI 尽量写到目标字数的 ±10% 以内，实际长度受模型和输出限制影响。']
  ]},
  { group:'会话指南', title:'剧情与续写', intro:'带星光的书本图标代表群聊。可以从一个场景开始，也可以接着已有文本往下写。', sections:[
    ['设定场景','从「＋」新建群聊，先在设置中添加或导入站长，再在「世界观」填入背景，用「玩家设定」描述你扮演的角色。旁白独立显示，神态和动作使用淡色，引号里的台词会高亮。','例如，输入「深夜，旧车站的钟忽然倒着走了。站长推开门……」，点选站长后发送。'],
    ['转场与时间','群聊添加第一位成员后会出现「转场」工具，它不占用成员名额。手动点选后它会第一个回复，用场景过渡衔接剧情。在成员列表编辑转场风格和发言格式。','「＋」打开时间线，右上角的日历可校对剧情日期。描述「三天后」等时间变化可推进剧情，角色会参考日期和星期。'],
    ['导入一段原文','会话列表点「＋」再选「续写剧情」。按界面选择视角和角色，第一人称时主角由你扮演。通过精炼度控制生成字数，生成温度默认 0.7。','生成后核对角色、记忆和世界观。原文剧情会按发生顺序整理为时间线，剧情流程也会写进会话总结。'],
    ['人物关系','群聊的「＋」可打开关系图。分析后查看人物之间的连线和关系名，也能在头像与名字之间切换。']
  ]},
  { group:'会话指南', title:'私聊与附件', intro:'私聊中的智能体会直接回复，无需逐轮点选。', sections:[
    ['设置智能体','点齿轮进入「智能体」，填写名字并保存即可创建智能体。头像、人设、关键词与记忆可以随后补充。群聊人物、私聊智能体和角色卡可从男女两组二次元正脸头像中选择，或上传图片。点「重置头像」可恢复默认，保存后生效。也能从已有角色卡导入，确认覆盖前请核对原资料。会话头像在「世界观」中单独设置。'],
    ['使用开场白','设置智能体时填写开场白并保存，随后可点击「重发开场白」发出这段话。'],
    ['发送图片和文件','点输入区右上角「＋」中的「图片」，一次最多 5 张，需要模型支持看图。点「＋」的「附件」选择文本文件，再把要提的问题写进消息框。发送前可移除选错的附件。']
  ]},
  { group:'创作与资料', title:'角色卡与世界书', intro:'角色卡保存人物资料，世界书保存背景与规则。两套资料库都支持上下滚动。', sections:[
    ['创建与导入','在侧栏打开角色卡或世界书，可搜索名称与内容。点「创建」添加资料。上传图片后可拖动裁剪，也可查看原图。世界书有「月下星台」「花涧之门」「暮空航线」三张风景封面，点「重置封面」可恢复第一张。点「导入」选择文件类型，支持梦语 JSON、酒馆 PNG 和文本。','酒馆 PNG 会读取图中嵌入的数据并沿用图片。导入文本时会尝试识别格式，小说、散文等零散内容可交给 AI 整理。'],
    ['提取和模仿','「提取」从原文找指定人物或世界设定，「模仿」借鉴已有素材生成新设定。找不到角色时请核对名字和原文片段。生成后可编辑关键词。'],
    ['在会话中使用','在群聊设置中，从「AI成员」导入角色卡，从「世界观」导入世界书。私聊可在「智能体」中覆盖角色资料。'],
    ['分享资料','卡片上的导出按钮可选择 Markdown、TXT、梦语 JSON 或酒馆 PNG。酒馆 PNG 将头像绘制在 400×600 的图中并嵌入资料。需要保留完整会话时请使用记忆转移。']
  ]},
  { group:'创作与资料', title:'酒馆', intro:'酒馆使用全局模型创作人物和世界，完成后自动保存到对应资料库。', sections:[
    ['从零创作','选择「结识角色卡」或「收集世界书」，填入你想要的名字、性格或世界设定。留空的部分交给 AI 发挥。','试试填写「在夜班火车上收集旧车票的旅人」，生成后打开角色卡，补上一句开场白。'],
    ['生成配套资料','选一张已有角色卡，点击「生成世界书」为角色创建背景。也可以选一本世界书，指定 1–6 张，点击「生成角色卡」。新人物会共同参考这本书的内容和关键词，每张卡都可以单独修改。列表为空时请先创建或导入资料。']
  ]},
  { group:'创作与资料', title:'记忆与备份', intro:'角色记忆影响角色知道什么。时间线与总结只给作者查看。', sections:[
    ['角色记忆和关键词','开启成员自动记忆后，角色会提炼亲身经历或剧情中合理知晓的事，并可能自主新增关键词。角色没有在场、没有获知的事，不应写进它的记忆。可在角色编辑页手动校对。','把地点、关系、身份或事件设为关键词，添加详细说明。被提及时，AI 会结合剧情判断如何回应。'],
    ['总结与上下文','点右上角的图标和百分比进入总结。压缩只让最近 8 条进入后续上下文，不删除聊天记录。上滑可加载早期消息，也可以搜索和导出全文。可选同步压缩角色记忆。','上下文长度在全局模型配置或会话 API 中填写，支持 128k、1m 等单位。自动总结可按占用比例触发。剧情时间线在「世界观」中查看和修订。'],
    ['迁移到新设备','打开会话齿轮，进入「重要操作」，在「记忆转移」下点「导出备份文件」。在安卓系统的保存窗口选好文件夹，保留 .json 后缀并点「保存」。确认文件已保存后，在新设备的会话列表点「＋ → 导入记忆」。导入会创建独立会话，请另行配置 API Key。'],
    ['误删后恢复','垃圾桶保留最近删除的 30 个会话、角色卡或世界书。点「恢复」放回原处。「全部清理」会永久清空垃圾桶。单条消息删除和清空记录无法从这里恢复。']
  ]},
  { group:'帮助', title:'常见问题', intro:'按遇到的情况排查。', sections:[
    ['发完消息为什么没人回复？','群聊需要点选在场角色或在消息中提及名字。确认角色没有离场，检查 API Key、接口地址和模型名称。私聊直接发送即可。'],
    ['为什么识别不到模型？','401 或 403 通常表示 Key 或权限有问题。404 时核对基础地址，避免把 /chat/completions 当作基础地址。部分服务不提供模型列表，或限制浏览器跨域访问，可手动填入模型名。'],
    ['为什么模型不看图片？','在模型配置里勾选「图片」，点「检测识图」。检测会发一张随机数字图和前文问题，可能产生一次调用费用。勾选图片无法使纯文本模型获得视觉能力。关闭图片后，历史图片仍在本机，后续请求不带图片。'],
    ['更换浏览器后记录在哪里？','记录存在当前浏览器或应用的本地存储中。更换设备、浏览器或网页路径后可能进入不同存储空间。回到原环境导出记忆，再在这里导入。'],
    ['提示存储空间已满怎么办？','先导出重要会话，再清理不需要的图片和垃圾桶记录。写入失败时先保留当前页面，释放空间后再次保存。'],
    ['如何查看版本和更新记录？','打开「关于」，选择对应版本查看更新日志。访问外部链接前会先弹窗确认。']
  ]}
];
var panelView = 'conv';
var libMode = 'card';
var libId = null;

function $(id){ return document.getElementById(id); }
/* 触屏设备上不要用代码抢焦点：手机端会立刻弹出输入法，挡住刚展开的内容。
   只在非触屏（鼠标 / 触控板）时自动聚焦，手机上一律等用户自己点文本框。 */
function isTouchUI(){ return (window.matchMedia && window.matchMedia('(hover: none)').matches); }
function focusSoft(el){ if(el && !isTouchUI()){ try{ el.focus(); }catch(e){} } }
function esc(s){ return String(s==null?'':s).replace(/[&<>"']/g, function(c){ return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]; }); }
function cleanNamePrefix(name, text){
  // 去掉回复开头多余的「名字：」前缀（AI 模仿历史格式时可能多写一遍），避免出现「小智：小智：」。
  if(!name) return text;
  var t = String(text == null ? '' : text);
  var re = new RegExp('^\\s*'+name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')+'\\s*[：:]+\\s*');
  var prev;
  do { prev = t; t = t.replace(re, ''); } while(t !== prev);
  return t;
}
function pad(n){ return n<10 ? '0'+n : ''+n; }
function current(){ return getConv(activeId); }
function isPlain(cv){ return !!cv && cv.mode === 'plain'; }
function acceptsFiles(cv){ return isPlain(cv) || cv.mode === 'dm'; }
var assistant = {id:'assistant',name:'AI',avatar:{mode:'svg',value:AV_CHAT},present:true};
function kindLabel(cv){ return isPlain(cv) ? '聊天' : cv && cv.mode === 'dm' ? '私聊' : '群聊'; }
function settingsLabel(cv){ return kindLabel(cv)+'设置'; }
function getConv(id){
  for(var i=0;i<convs.length;i++){ if(convs[i].id===id) return convs[i]; }
  return null;
}
function getChar(cv, id){
  if(isPlain(cv) && id === assistant.id) return assistant;
  if(!cv) return null;
  for(var i=0;i<cv.chars.length;i++){ if(cv.chars[i].id===id) return cv.chars[i]; }
  return null;
}

/* ---------- 持久化 ---------- */
function assignId(o){
  if(typeof o.id !== 'number' || !o.id){ o.id = seq++; }
  else if(o.id >= seq){ seq = o.id + 1; }
}

/* ---------- 路人 / 提到过的角色头像（NPC 功能移除后保留：关系图收录的角色、旧消息的 npcRole 仍用它） ---------- */
function npcRoleAvatar(name){
  var s = 0;
  for(var i=0;i<name.length;i++) s = (s*31 + name.charCodeAt(i)) % 997;
  return portraitAvatar(portraitIds[Math.abs(s) % portraitIds.length]);
}
function msgLabel(m){ return (m && m.npcRole) ? m.npcRole : (m ? m.speaker : ''); }
function finalizeMsg(cv, msg){
  msg.text = cleanNamePrefix(msg.speaker, msg.text);
}
// Local storage and DOM objects stay in the host. Rust normalises a single
// conversation at a time so unrelated images never cross the Wasm boundary.
function records(op, args){
  args.seq = seq;
  args.now = Date.now();
  var result = core(op,args);
  seq = result.seq;
  return result.value;
}
function newConv(name, chars, history, mode){
  return records('new',{mode:mode || 'story', name:name || ('群聊 '+(convs.length+1)),
    chars:chars || [], history:history || [], think:newChatThinkLevel()});
}
function readConversation(value, importing){
  var cv = records(importing?'import':'conversation',{value:value,
    validDate:!!parseDate(value && value.calDate),think:newChatThinkLevel(),global:globalCtxLen()});
  ensureTransChar(cv);
  if(importing){
    // Never accept a reference to a local credential from an imported file.
    delete cv.profileId;
    cv.apiKey = cv.apiBase = cv.model = '';
    delete cv.useGlobalKeyModel;
  }
  return cv;
}
var legacyPending = false;
var blockedKeys = Object.create(null);
function readStore(k, fallback){
  try{
    var raw = localStorage.getItem(LS[k]);
    if(raw === null) return fallback;
    var value = JSON.parse(raw);
    if(k === 'set' ? (!value || Array.isArray(value) || typeof value!=='object') : !Array.isArray(value)){
      throw new Error('存档格式异常');
    }
    _lsCache[k] = raw;
    return value;
  }catch(e){
    blockedKeys[k]=true;
    return fallback;
  }
}
function load(){
  settings = core('settings',readStore('set',{}));
  document.documentElement.dataset.motion = settings.motion;
  var saved = readStore('convs',null);
  if(saved === null){
    var oldChars = readStore('chars',[]), oldHist = readStore('hist',[]);
    if(blockedKeys.chars || blockedKeys.hist) blockedKeys.convs=true;
    legacyPending = !blockedKeys.convs && !!(oldChars.length || oldHist.length);
    try{ saved = [newConv('群聊',oldChars,oldHist)]; }
    catch(e){ blockedKeys.convs=true; legacyPending=false; saved=[]; }
  }
  // A damaged item must never cause a partially recovered array to overwrite
  // the only copy. Other conversations remain available for viewing/export.
  convs = [];
  saved.forEach(function(cv){
    try{ convs.push(readConversation(cv,false)); }
    catch(e){ blockedKeys.convs=true; }
  });
  function libraryEntries(key){
    return readStore(key,[]).filter(function(item){
      if(item && typeof item==='object' && !Array.isArray(item)) return true;
      blockedKeys[key]=true;
      return false;
    });
  }
  var library = records('library',{avatar:defaultAvatar(),worldCover:worldCover(),value:{
    cards:libraryEntries('cards'), worlds:libraryEntries('worlds'), trash:readStore('trash',[])
  }});
  cards=library.cards; worlds=library.worlds; trash=library.trash;
  worlds.forEach(function(w){ w.avatar=bookAvatar(w.avatar); });
  loadProfiles();
  if(Object.keys(blockedKeys).length) showToast('部分存档读取失败，已保护原数据。请勿清除应用数据。');
  if(_lsCache.convs === undefined) save();
  else save(['convs']);
  if(!getConv(activeId) && convs.length) activeId = convs[0].id;
  renderGlobal();
}
/* ---------- 存档 ----------
   旧实现每次 save() 都把 6 个键全量 stringify + setItem，而 setItem 外面套的是
   try{}catch(e){} —— 连「配额已满」都被吞掉，界面照常像保存成功，关掉页面才发现丢档。
   现在：① 内容没变的键直接跳过；② 支持 save(['convs']) 只写关心的键；
        ③ 写失败一定让用户看见（toast 说明原因与对策），控制台留完整信息。 */
var _lsCache = {};        // 键 -> 上次成功写入的字符串，用于跳过无变化的写入
var _lsWarned = false;    // 配额提示一次就够，别每次保存都弹
function save(keys){
  var map = { set:settings, convs:convs, cards:cards, worlds:worlds, trash:trash };
  var list = (keys && keys.length) ? keys : ['set','convs','cards','worlds','trash'];
  for(var i=0;i<list.length;i++){
    var k = list[i];
    if(blockedKeys[k]){ showToast('部分存档无法读取。原记录已保留，此部分更改暂时无法保存。'); continue; }
    if(!Object.prototype.hasOwnProperty.call(map, k)) continue;
    var str;
    try{ str = JSON.stringify(map[k]); }catch(e){ console.error('存档序列化失败：' + k, e); continue; }
    if(_lsCache[k] === str) continue;   // 内容没变，不必重复写（纯渲染 / 流式追加的常见情形）
    try{
      localStorage.setItem(LS[k], str);
      _lsCache[k] = str;
      if(k === 'convs' && legacyPending){
        legacyPending = false;
        try{ localStorage.removeItem(LS.chars); localStorage.removeItem(LS.hist); }catch(e){}
      }
    }catch(e){
      console.error('存档写入失败：' + k + '（约 ' + Math.round(str.length/1024) + ' KB）', e);
      if(!_lsWarned){
        _lsWarned = true;
        var tip = '存档失败：本机存储空间已满。请到主页「垃圾桶」清理旧记录，或删掉一些带图片的消息后再试。';
        if(typeof showToast === 'function' && $('toast')) showToast(tip);
      }
    }
  }
}
/* ---------- 垃圾桶：记住最近删除的角色卡 / 世界书 / 聊天，可一键恢复 ---------- */
var TRASH_KIND = { card:'角色卡', world:'世界书', conv:'聊天' };
function pushTrash(kind, item){
  if(!item) return;
  try{
    trash.unshift({
      id: seq++,
      kind: kind,
      name: String(item.name || '未命名'),
      at: Date.now(),
      data: JSON.parse(JSON.stringify(item))
    });
  }catch(e){ return; }   // 个别超大对象序列化失败时不影响删除本身
  if(trash.length > TRASH_MAX) trash = trash.slice(0, TRASH_MAX);
  save();
}
function trashIdx(id){ for(var i=0;i<trash.length;i++){ if(trash[i].id === id) return i; } return -1; }
function fmtTrashTs(t){
  if(!t) return '';
  var d = new Date(t), p = function(n){ return (n<10?'0':'')+n; };
  return (d.getMonth()+1)+'/'+d.getDate()+' '+p(d.getHours())+':'+p(d.getMinutes());
}
function restoreTrash(id){
  var i = trashIdx(id);
  if(i < 0) return;
  var t = trash[i], d = JSON.parse(JSON.stringify(t.data));
  if(t.kind === 'card'){
    d.id = seq++;
    d.memory = '';   // 角色卡不带记忆（与导入规则一致）
    cards.push(d);
    renderCardPanel();
  } else if(t.kind === 'world'){
    d.id = seq++;
    d.avatar = bookAvatar(d.avatar);
    worlds.push(d);
    renderWorldPanel();
  } else {
    var previousTime=d.lastActiveAt;
    var savedProfile=d.profileId;
    d = readConversation(d,true);
    if(savedProfile && settings.profiles.some(function(p){return p.id===savedProfile;})) d.profileId=savedProfile;
    if(typeof previousTime==='number') d.lastActiveAt=previousTime;
    convs.push(d);
    renderConvList();
    if(window.innerWidth <= 780) document.body.classList.remove('chat-open');
  }
  trash.splice(i, 1);
  save();
  renderTrash();
  showToast('已恢复' + TRASH_KIND[t.kind] + '「' + t.name + '」');
}
function renderTrash(){
  var box = $('trashList');
  if(!box) return;
  box.innerHTML = '';
  if(!trash.length){
    box.innerHTML = '<div class="lib-empty">垃圾桶是空的。<br>删除的角色卡、世界书与聊天会先放到这里，随时可以恢复。</div>';
    return;
  }
  trash.forEach(function(t){
    var av = t.kind === 'world' ? bookAvatar(t.data.avatar) : t.data.avatar;
    var row = document.createElement('div');
    row.className = 'trash-row';
    row.dataset.id = t.id;
    row.innerHTML =
      '<div class="trash-av">' + (t.kind === 'conv' ? convAvatarInner(t.data) : avatarHtml({ avatar: av })) + '</div>' +
      '<div class="trash-meta">' +
        '<div class="trash-name">' + esc(t.name) + '</div>' +
        '<div class="trash-sub">' + fmtTrashTs(t.at) + '</div>' +
      '</div>' +
      '<span class="trash-kind">' + TRASH_KIND[t.kind] + '</span>' +
      '<button class="btn-ghost" data-act="restore">恢复</button>' +
      '<button class="trash-del" data-act="purge" title="彻底删除">✕</button>';
    box.appendChild(row);
  });
}
$('trashList').addEventListener('click', function(e){
  var r = e.target.closest('[data-act="restore"]');
  if(r){ restoreTrash(Number(r.closest('.trash-row').dataset.id)); return; }
  var p = e.target.closest('[data-act="purge"]');
  if(!p) return;
  var row = p.closest('.trash-row');
  var id = Number(row.dataset.id);
  var t = trash.filter(function(x){ return x.id === id; })[0];
  if(!t) return;
  openConfirm('彻底删除', '确定把「' + t.name + '」从垃圾桶里彻底删掉吗？删掉之后就找不回来了。', function(){
    trash = trash.filter(function(x){ return x.id !== id; });
    save(); renderTrash();
    showToast('已彻底删除。');
  }, true);
});
$('btnTrashClear').addEventListener('click', function(){
  if(!trash.length){ showToast('垃圾桶已经是空的。'); return; }
  var n = trash.length;
  openConfirm('全部清理', '确定把垃圾桶里的 ' + n + ' 项全部彻底删除吗？删掉之后就找不回来了。', function(){
    trash = [];
    save(); renderTrash();
    showToast('垃圾桶已清空（' + n + ' 项）。');
  });
});
$('btnTrash').addEventListener('click', function(){ enterMobilePanel(); showPanelView('trash'); });
$('btnBackTrash').addEventListener('click', function(){ showPanelView('conv'); });
function avatarHtml(c){
  var a = displayAvatar(c && c.avatar);
  if(a.artId) return '<img data-art="'+esc(a.artId)+'" src="'+esc(a.value)+'" alt="" draggable="false">';
  if((a.mode==='url' || a.mode==='upload') && a.value) return '<img src="'+esc(a.value)+'" alt="">';
  if(a.mode==='svg' && a.value) return '<span class="av-svg">'+displaySvg(a.value)+'</span>';
  return '<span>'+esc(a.value||'🤖')+'</span>';
}
/* 旧的单模型设置保留默认值的镜像。会话只引用本机配置，不复制凭据。 */
function makeProfile(raw){
  return {
    id:raw.id || 'm-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2),
    alias:String(raw.alias || ''), apiBase:String(raw.apiBase || DEFAULT_BASE).trim(),
    apiKey:String(raw.apiKey || '').trim(), model:String(raw.model || '').trim(),
    text:raw.text !== false, image:raw.image !== false, ctxLen:normalizeCtxLen(raw.ctxLen) || DEFAULT_CTX_LEN
  };
}
function profileFor(cv){
  var id = cv && cv.profileId || settings.defaultProfile;
  return settings.profiles.find(function(p){return p.id === id;}) ||
    settings.profiles.find(function(p){return p.id === settings.defaultProfile;}) || settings.profiles[0];
}
function syncProfileDefaults(){
  var main = profileFor(null);
  settings.defaultProfile = main.id;
  settings.apiKey = main.apiKey;
  settings.apiBase = main.apiBase;
  settings.model = main.model;
  settings.ctxLen = main.ctxLen;
}
function loadProfiles(){
  var old = settings.profiles;
  settings.profiles = Array.isArray(old) ? old.filter(function(p){return p && p.id && p.model;}).map(makeProfile) : [];
  if(!settings.profiles.length) settings.profiles.push(makeProfile(settings));
  syncProfileDefaults();
  var migrated = [];
  convs.concat(trash.filter(function(t){return t.kind === 'conv';}).map(function(t){return t.data;})).forEach(function(cv){
    if(cv.profileId) return;
    var key = String(cv.apiKey || '').trim();
    if(!key && !(cv.useGlobalKeyModel && cv.model)) return;
    var base = key && String(cv.apiBase || '').trim() || settings.apiBase;
    var model = String(cv.model || '').trim() || settings.model;
    var match = settings.profiles.find(function(p){
      return p.apiBase === base && p.apiKey === (key || settings.apiKey) && p.model === model;
    });
    if(!match){
      match = makeProfile({model:model, apiBase:base, apiKey:key || settings.apiKey, ctxLen:settings.ctxLen});
      settings.profiles.push(match);
    }
    migrated.push({cv:cv, id:match.id});
  });
  // Commit keys before replacing the originals, including when storage is full.
  save(['set']);
  if(blockedKeys.set || _lsCache.set !== JSON.stringify(settings)) return;
  migrated.forEach(function(m){
    m.cv.profileId=m.id; m.cv.apiKey=m.cv.apiBase=m.cv.model='';
    delete m.cv.useGlobalKeyModel;
  });
  if(migrated.length) save(['trash']);
}
function groupKey(cv){ return cv && cv.apiKey && cv.apiKey.trim() || profileFor(cv).apiKey; }
function groupBase(cv){ return cv && cv.apiKey && cv.apiKey.trim() && cv.apiBase && cv.apiBase.trim() || profileFor(cv).apiBase; }
function groupModel(cv){
  if(cv && (cv.apiKey || cv.useGlobalKeyModel) && cv.model) return cv.model.trim() || profileFor(cv).model;
  return profileFor(cv).model;
}
/* 没有有效 Key（空或纯空格）时返回 true（各接口都需要 Key） */
function missingKey(cv){
  var k = groupKey(cv);
  return !(k && k.trim());
}
/* 缺 Key 提示文案 */
function keyNote(cv){
  return '请到「全局设置 → 模型配置」补全 API Key，或到「'+settingsLabel(cv)+' → API」选择已配置的模型。';
}
function apiUrl(cv){ return groupBase(cv).replace(/\/+$/, '') + '/chat/completions'; }
/* 是否官方 DeepSeek 接口（深度思考 / 费用估算仅对它生效） */
function isDeepseek(cv){ return String(groupBase(cv) || '').indexOf('api.deepseek.com') !== -1; }
/* 每个聊天单独的对话温度（0.0-2.0，默认 0.9）与思考等级（新建默认 high） */
function convTemp(cv){ var t = Number(cv && cv.temperature); return (isFinite(t) && t >= TEMP_MIN && t <= TEMP_MAX) ? Math.round(t * 10) / 10 : DEFAULT_TEMP; }
function curContTemp(){ var t = Number(settings.contTemp); return (isFinite(t) && t >= TEMP_MIN && t <= TEMP_MAX) ? Math.round(t * 10) / 10 : DEFAULT_CONT_TEMP; }
var THINK_LEVELS = {off:'关闭思考', low:'low', medium:'medium', high:'high', xhigh:'xhigh', max:'max'};
function validLevel(level){ return Object.prototype.hasOwnProperty.call(THINK_LEVELS,level); }
function newChatThinkLevel(){ return validLevel(settings.thinkLevel) ? settings.thinkLevel : 'high'; }
function thinkLevelOf(cv){ return cv && validLevel(cv.thinkLevel) ? cv.thinkLevel : newChatThinkLevel(); }
function stopAll(){
  stopFlag = true;
  Object.keys(activeCtrls).forEach(function(k){ try{ activeCtrls[k].abort(); }catch(e){} });
}

/* ---------- 会话列表 ---------- */
/* 未自定义头像时按会话模式选择图标。 */
function uploadedCover(av){ return av && av.mode === 'upload' && /^data:image\//i.test(av.value); }
function convDefaultAv(cv){
  return { mode:'svg', value: (cv && cv.mode === 'story') ? AV_STORY : (cv && cv.mode === 'dm') ? AV_DM : AV_CHAT };
}
function convAvatarInner(cv){
  if(uploadedCover(cv.avatar)) return avatarHtml({avatar:cv.avatar});
  return avatarHtml({ avatar: convDefaultAv(cv) });
}
function convAvatarHtml(cv){
  return '<div class="conv-avatar'+(cv && cv.mode === 'story' ? ' story' : '')+'">'+convAvatarInner(cv)+'</div>';
}
function lastMsg(cv){
  for(var i=cv.history.length-1;i>=0;i--){ if(cv.history[i].status !== 'streaming') return cv.history[i]; }
  return cv.history[cv.history.length-1] || null;
}
function timeLabel(t){
  if(!t) return '';
  var d = new Date(t), now = new Date();
  if(d.toDateString() === now.toDateString()) return pad(d.getHours())+':'+pad(d.getMinutes());
  if(d.getFullYear() === now.getFullYear()) return (d.getMonth()+1)+'/'+d.getDate();
  return d.getFullYear()+'/'+(d.getMonth()+1)+'/'+d.getDate();
}
function renderConvList(){
  if(!document.body.classList.contains('chat-open') || window.innerWidth > 780) drawConversations();
  renderChatHeader();
}
$('convFilter').addEventListener('input', drawConversations);
function drawConversations(){
  var list = $('convList');
  var term = $('convFilter').value.trim().toLowerCase();
  var sorted = convs.filter(function(cv){
    if(!term || cv.name.toLowerCase().includes(term)) return true;
    return cv.chars.some(function(c){ return String(c.name || '').toLowerCase().includes(term); });
  }).sort(function(a,b){
    var ap = a.pinned ? 1 : 0, bp = b.pinned ? 1 : 0;
    if(ap !== bp) return bp - ap;   // 置顶的排最前
    return (b.lastActiveAt||0)-(a.lastActiveAt||0);
  });
  $('convTotal').textContent = sorted.length;
  var rows = document.createDocumentFragment();
  if(!sorted.length){
    var empty = document.createElement('p');
    empty.className = 'lib-empty';
    empty.textContent = term ? '没有匹配的会话' : '点击「＋」开始一段对话';
    rows.appendChild(empty);
  }
  sorted.forEach(function(cv){
    var item = document.createElement('div');
    item.className = 'conv-item' + (cv.id===activeId ? ' active' : '');
    item.dataset.id = cv.id;
    item.tabIndex = 0;
    item.setAttribute('aria-current', String(cv.id === activeId));
    var last = lastMsg(cv);
    var preview;
    if(last){ preview = (last.speakerId==='user' ? '我：' : (last.speaker||'')+'：') + String(last.text || '').slice(0,160).replace(/\s+/g,' '); }
    else{
      var names = cv.chars.filter(function(c){return c.present && !isTransChar(c);}).map(function(c){return c.name;});
      preview = names.length ? ('成员：'+names.join('、')) : ('（空'+kindLabel(cv)+'）');
    }
    item.innerHTML =
      convAvatarHtml(cv) +
      '<div class="conv-info">' +
        '<div class="conv-name">'+esc(cv.name)+'</div>' +
        '<div class="conv-preview">'+esc(preview)+'</div>' +
      '</div>' +
      '<div class="conv-time">'+timeLabel(cv.lastActiveAt)+'</div>' +
      '<button class="conv-pin'+(cv.pinned ? ' on' : '')+'" data-act="pin" title="'+(cv.pinned ? '取消置顶' : '置顶')+'">'+ICON_PIN+'</button>';
    rows.appendChild(item);
  });
  list.replaceChildren(rows);
}
$('convList').addEventListener('keydown', function(e){
  if(e.target.matches('.conv-item') && (e.key === 'Enter' || e.key === ' ')){
    e.preventDefault();
    e.target.click();
  }
});
$('convList').addEventListener('click', function(e){
  var pin = e.target.closest('[data-act="pin"]');
  if(pin){
    var item = pin.closest('.conv-item');
    if(!item) return;
    togglePin(Number(item.dataset.id));
    return;
  }
  var item = e.target.closest('.conv-item');
  if(!item) return;
  selectConv(Number(item.dataset.id));
});
function togglePin(id){
  var cv = getConv(id);
  if(!cv) return;
  cv.pinned = !cv.pinned;
  save(); renderConvList();
  showToast(cv.pinned ? '已置顶「'+cv.name+'」' : '已取消「'+cv.name+'」的置顶');
}
function selectConv(id){
  if(!getConv(id)) return;
  stopAll();
  activeId = id;
  if(window.innerWidth <= 780) document.body.classList.add('chat-open');
  renderConvList(); renderChips(); renderMsgs();
  closeFabMenu();
}
function deleteConv(id){
  var cv = getConv(id);
  if(!cv) return;
  stopAll();
  var last = convs.length === 1;
  pushTrash('conv', cv);   // 先存进垃圾桶再删，可恢复
  convs = convs.filter(function(c){ return c.id !== id; });
  if(!convs.length){ activeId = null; enterMobilePanel(); }   // 删光最后一个：保持空，不自动新建
  else if(activeId === id){ activeId = null; if(window.innerWidth <= 780) document.body.classList.remove('chat-open'); }   // 删除后回到主页，不自动跳第一个群聊
  save(); renderConvList(); renderMsgs(); renderChips();
  closeGroupSettings();
  if(last) showToast('已删除'+kindLabel(cv)+'。');
  else addNote('已删除'+kindLabel(cv)+'。');
}
$('btnNewConv').addEventListener('click', function(e){
  if($('convFilter').value){ $('convFilter').value = ''; drawConversations(); }
  e.stopPropagation();
  $('newConvMenu').classList.toggle('hidden');
});
$('newConvMenu').addEventListener('click', function(e){
  var b = e.target.closest('.menu-item');
  if(!b) return;
  $('newConvMenu').classList.add('hidden');
  var act = b.dataset.act;
  if(act === 'plain'){
    var number=convs.filter(isPlain).length+1;
    var cv=newConv('聊天 '+number, [], null, 'plain');
    convs.push(cv);
    save(['convs']);
    selectConv(cv.id);
    focusSoft($('input'));
  }
  else if(act === 'dm') doNewDm();
  else if(act === 'story') doNewStory();
  else if(act === 'continue') openContModal();
  else if(act === 'import') $('importMemFile').click();
});
function doNewDm(){
  stopAll();
  var n = 0;
  convs.forEach(function(c){ if(c.mode === 'dm') n++; });
  var cv = newConv('私聊 '+(n+1), [], null, 'dm');
  convs.push(cv);
  activeId = cv.id;
  save(); renderConvList(); renderMsgs(); renderChips(); renderChatHeader();
  if(window.innerWidth <= 780) document.body.classList.add('chat-open');
  addNote('已新建「'+cv.name+'」。请在「私聊设置 → 智能体」填写名字和人设，或导入角色卡。');
}
/* 私聊开场白：把 TA 的开场白作为第一条消息发出来 */
function sendFirstMes(cv, ai){
  if(!cv || !ai) return false;
  var t = String(ai.firstMes || '').trim();
  if(!t) return false;
  cv.history.push({ id:seq++, speakerId:ai.id, speaker:ai.name, role:'ai', text:t, status:'done' });
  cv.lastActiveAt = Date.now();
  save(); renderConvList(); renderMsgs(); updateSummaryBtn();
  return true;
}
function doNewStory(){
  stopAll();
  var n = 0;
  convs.forEach(function(c){ if(c.mode === 'story') n++; });
  var cv = newConv('群聊 '+(n+1));
  convs.push(cv);
  activeId = cv.id;
  save(); renderConvList(); renderMsgs(); renderChips(); renderChatHeader();
  if(window.innerWidth <= 780) document.body.classList.add('chat-open');
  addNote('已新建「'+cv.name+'」。请在「群聊设置 → AI成员」添加人物或导入角色卡。');
}
document.addEventListener('click', function(){ $('newConvMenu').classList.add('hidden'); });

var menuPaths = {
  plain:'M21 12a9 9 0 0 1-9 9H3l2-4a9 9 0 1 1 16-5M8 12h.1M12 12h.1M16 12h.1',
  dm:'M21 13a6 6 0 0 1-6 6H9l-6 3 1-5a6 6 0 0 1-1-4V9a6 6 0 0 1 6-6h6a6 6 0 0 1 6 6zM8 10h8M8 14h4',
  story:'M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15',
  continue:'M14 5 19 10M4 20l5-1L22 6l-5-5L4 14zM13 21h8',
  import:'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5'
};
function lineIcon(path){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>'; }
document.querySelectorAll('#newConvMenu button').forEach(function(b){ b.insertAdjacentHTML('afterbegin', lineIcon(menuPaths[b.dataset.act])); });
function closeFabMenu(){
  var fm = $('fabMenu');
  if(!fm || fm.classList.contains('hidden')) return;
  fm.classList.add('hidden');
  setFabIcon(false);
}
function setFabIcon(open){
  // open=true 表示菜单展开中（显示 ×），false 收起（显示 ＋）
  $('morePlus').classList.toggle('hidden', open);
  $('moreX').classList.toggle('hidden', !open);
}
$('btnMore').addEventListener('click', function(e){
  e.stopPropagation(); closeChipExpand();
  var fm = $('fabMenu');
  var nowHidden = fm.classList.toggle('hidden');   // 展开中(未 hidden) → 收起
  setFabIcon(!nowHidden);
});
$('fabMenu').addEventListener('click', function(e){
  var b = e.target.closest('.fab-item');
  if(!b) return;
  var act = b.dataset.act;
  closeFabMenu();
  if(act === 'search') openSearch();
  else if(act === 'dice') openDice();
  else if(act === 'cost') openCost();
  else if(act === 'len') openLen();
  else if(act === 'forcelen') openForceLen();
  else if(act === 'timeline') openTimeline();
  else if(act === 'rel') openRel();
  else if(act === 'image'){
    if(!profileFor(current()).image){showToast('当前模型未开启图片输入，请在「API」中切换模型。');return;}
    $('imgFile').click();
  }
  else if(act === 'attach') $('attachFile').click();
});
document.addEventListener('click', closeFabMenu);

/* 消息搜索（当前群/故事） */
var searchHlTimer = null;
function openSearch(){
  $('searchInput').value = '';
  renderSearchResults('');
  $('searchModal').classList.remove('hidden');
  $('searchInput').focus();
}
function renderSearchResults(kw){
  var list = $('searchResults');
  var meta = $('searchMeta');
  list.innerHTML = '';
  var cv = current();
  kw = (kw || '').trim();
  if(!cv || !kw){
    meta.textContent = '';
    list.innerHTML = '<div class="search-empty">输入关键词，搜索当前会话的历史消息。</div>';
    return;
  }
  var lk = kw.toLowerCase();
  var hits = [];
  (cv.history||[]).forEach(function(m){
    if(m.status === 'streaming') return;
    if(((msgLabel(m) || '') + ' ' + (m.text || '')).toLowerCase().indexOf(lk) !== -1) hits.push(m);
  });
  var shown = hits.slice(0, 50);
  meta.textContent = '共 ' + hits.length + ' 条' + (hits.length > 50 ? '，仅显示前 50 条' : '');
  if(!hits.length){ list.innerHTML = '<div class="search-empty">没有匹配的消息。</div>'; return; }
  shown.forEach(function(m){
    var it = document.createElement('div');
    it.className = 'search-item';
    it.dataset.id = m.id;
    var avHtml = m.speakerId === 'user'
      ? '<div class="search-av">我</div>'
      : (m.npcRole
          ? '<div class="search-av">'+avatarHtml({ avatar: npcRoleAvatar(m.npcRole) })+'</div>'
          : '<div class="search-av">'+avatarHtml(getChar(cv, m.speakerId))+'</div>');
    it.innerHTML = avHtml + '<div class="search-main"><div class="search-who">'+esc(m.speakerId === 'user' ? '我' : (msgLabel(m) || '？'))+'</div><div class="search-txt">'+esc(m.text || '')+'</div></div>';
    list.appendChild(it);
  });
}
function highlightMsg(id){
  var el = msgEls[id];
  if(!el) return;
  if(searchHlTimer) clearTimeout(searchHlTimer);
  el.classList.add('highlight');
  searchHlTimer = setTimeout(function(){
    var e2 = msgEls[id];
    if(e2) e2.classList.remove('highlight');
    searchHlTimer = null;
  }, 1600);
}
$('searchInput').addEventListener('input', function(){ renderSearchResults(this.value); });
$('searchResults').addEventListener('click', function(e){
  var it = e.target.closest('.search-item');
  if(!it) return;
  var id = Number(it.dataset.id);
  $('searchModal').classList.add('hidden');
  if(!msgEls[id] && current()){
    var index = current().history.findIndex(function(m){ return m.id === id; });
    if(index >= 0) renderMsgs(index);
  }
  var el = msgEls[id];
  if(el && el.scrollIntoView) el.scrollIntoView({ block:'center', behavior:fullMotion() ? 'smooth' : 'auto' });
  highlightMsg(id);
});
$('searchCancel').addEventListener('click', function(){ $('searchModal').classList.add('hidden'); });

/* 用量 · 费用估算（当前群/故事） */
function openCost(){
  var cv = current();
  var body = $('costBody');
  if(!cv){
    body.innerHTML = '<div class="cost-note">还没有打开任何会话。</div>';
    $('costModal').classList.remove('hidden');
    return;
  }
  var n = 0;
  (cv.history||[]).forEach(function(m){ if(m.text) n++; });
  var realIn = cv.usageIn || 0, realOut = cv.usageOut || 0;
  var model = groupModel(cv) || '—';
  var p = PRICES[model] || PRICES['deepseek-v4-flash'];
  var rows = '<div class="cost-row"><span>消息条数</span><b>'+n+'</b></div>';
  rows += '<div class="cost-row"><span>当前模型</span><b>'+esc(model)+'</b></div>';

  if(realIn > 0 || realOut > 0){
    // 接口在每次回复末尾回报了真实 token 用量：直接累加，最准
    rows += '<div class="cost-row"><span>实际输入 tokens</span><b>'+realIn.toLocaleString()+'</b></div>';
    rows += '<div class="cost-row"><span>实际输出 tokens</span><b>'+realOut.toLocaleString()+'</b></div>';
    rows += '<div class="cost-row"><span>接口调用次数</span><b>'+(cv.usageCalls||0)+'</b></div>';
    if(isDeepseek(cv)){
      var cost = (realIn/1e6)*p.in + (realOut/1e6)*p.out;
      rows += '<div class="cost-row"><span>实际费用</span><b>'+fmtMoney(cost)+'</b></div>';
    } else {
      rows += '<div class="cost-row"><span>费用</span><b>按所用服务的价目自行折算</b></div>';
    }
    rows += '<div class="cost-note">这是接口回报的真实用量（本会话累计，含总结 / 记忆提炼等后台调用）。单价按官方 DeepSeek 价目换算，实际扣费以服务方账单为准。</div>';
  } else {
    // 拿不到 usage（接口没回报 / 还没发过消息）：退回按字数粗略估算
    var inChars = 0, outChars = 0;
    (cv.history||[]).forEach(function(m){
      if(!m.text) return;
      if(m.speakerId === 'user'){ inChars += m.text.length; }
      else { outChars += m.text.length; }
    });
    if(cv.world) inChars += cv.world.length;
    if(cv.player) inChars += cv.player.length;
    (cv.chars||[]).forEach(function(c){ if(c.persona) inChars += c.persona.length; if(c.memory) inChars += c.memory.length; });
    rows += '<div class="cost-row"><span>估算输入</span><b>≈ '+fmtTokens(Math.max(1,inChars))+' tokens</b></div>';
    rows += '<div class="cost-row"><span>估算输出</span><b>≈ '+fmtTokens(Math.max(0,outChars))+' tokens</b></div>';
    if(isDeepseek(cv)){
      var cost2 = (Math.max(1,inChars)/1e6)*p.in + (Math.max(0,outChars)/1e6)*p.out;
      rows += '<div class="cost-row"><span>估算费用</span><b>≈ '+fmtMoney(cost2)+'</b></div>';
    } else {
      rows += '<div class="cost-row"><span>费用预估</span><b>无法预估</b></div>';
    }
    rows += '<div class="cost-note">这个接口还没回报真实用量，所以只能按「1 字 ≈ 1 token」粗略估算——发一条消息后再来看就是真实数据了。</div>';
  }
  body.innerHTML = rows;
  $('costModal').classList.remove('hidden');
}
$('costCancel').addEventListener('click', function(){ $('costModal').classList.add('hidden'); });

/* 回复字数：字数范围（上限 / 下限）+ 强制字数（O/N 开关，±10%） */
function forceLenActive(cv){
  return !!(cv && cv.forceOn && typeof cv.forceLen === 'number' && cv.forceLen > 0);
}
function maxLenLabel(cv){
  var m = cv.maxReplyLen;
  return (!m ? '无上限' : m + ' 字');
}
function minLenLabel(cv){
  var n = (typeof cv.minReplyLen === 'number' && cv.minReplyLen > 0) ? cv.minReplyLen : DEFAULT_MINLEN;
  return '不少于 ' + n + ' 字';
}
function openLen(){
  var cv = current();
  if(!cv){ showToast('还没有打开任何会话。'); return; }
  $('lenCur').textContent = '当前「' + cv.name + '」：' + maxLenLabel(cv) + '。选择档位后立即生效。';
  $('lenMinCur').textContent = '当前「' + cv.name + '」：' + minLenLabel(cv) + '，AI 回复不少于该字数。';
  $('lenCustom').classList.add('hidden');
  $('lenMinCustom').classList.add('hidden');
  $('lenNote').textContent = '上限 30–200 字为预设档位；「自定义」可输入任意字数（1–9999）；「无上限」则不限制 AI 回复长度。下限可设 5 / 30 / 50 / 100 / 150 / 200 或「自定义」，不能超过上限。';
  buildLenGrid(cv);
  buildLenMinGrid(cv);
  $('lenModal').classList.remove('hidden');
}
function buildLenGrid(cv){
  var grid = $('lenGrid');
  grid.innerHTML = '';
  var m = cv.maxReplyLen;
  LEN_TIERS.forEach(function(v){
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = v + ' 字';
    b.classList.toggle('on', m === v);
    b.addEventListener('click', function(){ setMaxLen(v); });
    grid.appendChild(b);
  });
  var cb = document.createElement('button');
  cb.type = 'button';
  cb.textContent = '自定义';
  cb.classList.toggle('on', !!m && LEN_TIERS.indexOf(m) === -1);
  cb.addEventListener('click', function(){ showLenCustom(); });
  grid.appendChild(cb);
  var nb = document.createElement('button');
  nb.type = 'button';
  nb.textContent = '无上限';
  nb.classList.toggle('on', !m);
  nb.addEventListener('click', function(){ setMaxLen(0); });
  grid.appendChild(nb);
}
function showLenCustom(){
  var cv = current();
  if(!cv) return;
  $('lenCustom').classList.remove('hidden');
  $('lenInput').value = (!!cv.maxReplyLen && LEN_TIERS.indexOf(cv.maxReplyLen) === -1) ? cv.maxReplyLen : '';
  $('lenInput').focus();
}
function setMaxLen(v){
  var cv = current();
  if(!cv) return;
  v = Math.min(9999, Math.max(0, Math.floor(v)));
  if(v > 0 && v < (cv.minReplyLen || DEFAULT_MINLEN)){ showToast('字数上限不能小于字数下限（' + minLenLabel(cv) + '）'); return; }
  cv.maxReplyLen = v;
  save();
  buildLenGrid(cv);
  buildLenMinGrid(cv);
  $('lenCustom').classList.add('hidden');
  $('lenModal').classList.add('hidden');
  showToast('字数上限已设为 ' + (v ? v + ' 字' : '无上限'));
}
function buildLenMinGrid(cv){
  var grid = $('lenMinGrid');
  grid.innerHTML = '';
  var n = cv.minReplyLen;
  MIN_LEN_TIERS.forEach(function(v){
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = v + ' 字';
    b.classList.toggle('on', n === v);
    b.addEventListener('click', function(){ setMinLen(v); });
    grid.appendChild(b);
  });
  var cb = document.createElement('button');
  cb.type = 'button';
  cb.textContent = '自定义';
  cb.classList.toggle('on', MIN_LEN_TIERS.indexOf(n) === -1);
  cb.addEventListener('click', function(){ showLenMinCustom(); });
  grid.appendChild(cb);
}
function showLenMinCustom(){
  var cv = current();
  if(!cv) return;
  $('lenMinCustom').classList.remove('hidden');
  $('lenMinInput').value = (MIN_LEN_TIERS.indexOf(cv.minReplyLen) === -1) ? cv.minReplyLen : '';
  $('lenMinInput').focus();
}
function setMinLen(v){
  var cv = current();
  if(!cv) return;
  v = Math.min(9999, Math.max(1, Math.floor(v)));
  if(cv.maxReplyLen > 0 && v > cv.maxReplyLen){ showToast('字数下限不能超过字数上限（' + maxLenLabel(cv) + '）'); return; }
  cv.minReplyLen = v;
  save();
  buildLenMinGrid(cv);
  buildLenGrid(cv);
  $('lenMinCustom').classList.add('hidden');
  $('lenModal').classList.add('hidden');
  showToast('字数下限已设为 ' + v + ' 字');
}
function closeLenModal(){ $('lenModal').classList.add('hidden'); }
$('lenCancel').addEventListener('click', closeLenModal);
$('lenApply').addEventListener('click', function(){
  var v = parseInt($('lenInput').value, 10);
  if(isNaN(v) || v < 1){ showToast('请输入 1–9999 之间的字数'); return; }
  setMaxLen(v);
});
$('lenMinApply').addEventListener('click', function(){
  var v = parseInt($('lenMinInput').value, 10);
  if(isNaN(v) || v < 1){ showToast('请输入 1–9999 之间的字数'); return; }
  setMinLen(v);
});
$('lenInput').addEventListener('keydown', function(e){
  if(e.key === 'Enter'){ e.preventDefault(); $('lenApply').click(); }
});
$('lenMinInput').addEventListener('keydown', function(e){
  if(e.key === 'Enter'){ e.preventDefault(); $('lenMinApply').click(); }
});

/* 强制字数：O/N 开关 + 输入目标字数，AI 强制遵守（误差 ≤10%）；关闭后视为使用「字数范围」 */
var FORCE_LEN_TIERS = [100,200,300,500,800,1000];
function openForceLen(){
  var cv = current();
  if(!cv){ showToast('还没有打开任何会话。'); return; }
  $('forceNote').textContent = '开启强制字数后，AI 会尽量写到目标字数，允许 ±10% 误差（硬截断上限为目标字数的 110%）；想只按「字数范围」的上限 / 下限限制时，请把开关保持为 N。';
  renderForceLen(cv);
  $('forceLenModal').classList.remove('hidden');
}
function renderForceLen(cv){
  var on = forceLenActive(cv);
  var tog = $('forceToggle');
  tog.classList.toggle('on', on);
  tog.textContent = on ? 'O' : 'N';
  tog.title = on ? '点击关闭强制字数，恢复使用「字数范围」' : '点击开启强制字数';
  $('forceCur').textContent = on
    ? '当前「' + cv.name + '」：已开启，AI 回复约 ' + cv.forceLen + ' 字（±10%）。开启期间「字数范围」的上限 / 下限暂不生效。'
    : '当前「' + cv.name + '」：未开启，使用「字数范围」的上限 / 下限。';
  $('forceBody').classList.toggle('hidden', !on);
  $('forceCustom').classList.add('hidden');
  buildForceGrid(cv);
}
function buildForceGrid(cv){
  var grid = $('forceGrid');
  grid.innerHTML = '';
  FORCE_LEN_TIERS.forEach(function(v){
    var b = document.createElement('button');
    b.type = 'button';
    b.textContent = v + ' 字';
    b.classList.toggle('on', cv.forceLen === v && forceLenActive(cv));
    b.addEventListener('click', function(){ setForceLen(v); });
    grid.appendChild(b);
  });
  var cb = document.createElement('button');
  cb.type = 'button';
  cb.textContent = '自定义';
  cb.classList.toggle('on', forceLenActive(cv) && FORCE_LEN_TIERS.indexOf(cv.forceLen) === -1);
  cb.addEventListener('click', function(){ showForceCustom(); });
  grid.appendChild(cb);
}
function showForceCustom(){
  var cv = current();
  if(!cv) return;
  $('forceCustom').classList.remove('hidden');
  $('forceInput').value = (forceLenActive(cv) && FORCE_LEN_TIERS.indexOf(cv.forceLen) === -1) ? cv.forceLen : '';
  $('forceInput').focus();
}
function setForceLen(v){
  var cv = current();
  if(!cv) return;
  v = Math.min(9999, Math.max(1, Math.floor(v)));
  cv.forceLen = v;
  cv.forceOn = true;    // 一旦设定目标字数即视为开启
  save();
  renderForceLen(cv);
  $('forceCustom').classList.add('hidden');
  $('forceLenModal').classList.add('hidden');
  showToast('强制字数已开启：约 ' + v + ' 字（±10%）。');
}
function closeForceLenModal(){ $('forceLenModal').classList.add('hidden'); }
$('forceCancel').addEventListener('click', closeForceLenModal);
$('forceToggle').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  if(forceLenActive(cv)){
    cv.forceOn = false;
    save(); renderForceLen(cv);
    showToast('已关闭强制字数，恢复使用「字数范围」。');
  } else {
    if(typeof cv.forceLen !== 'number' || cv.forceLen < 1) cv.forceLen = 200;   // 首次开启默认约 200 字
    cv.forceOn = true;
    save(); renderForceLen(cv);
    showToast('已开启强制字数：请选择档位或输入目标字数。');
  }
});
$('forceApply').addEventListener('click', function(){
  var v = parseInt($('forceInput').value, 10);
  if(isNaN(v) || v < 1){ showToast('请输入 1–9999 之间的字数'); return; }
  setForceLen(v);
});
$('forceInput').addEventListener('keydown', function(e){
  if(e.key === 'Enter'){ e.preventDefault(); $('forceApply').click(); }
});

/* 时间线小工具：查看当前会话的「剧情时间线（世界观记忆）」（仅作者可见，角色看不到） */
function openTimeline(){
  var cv = current();
  if(!cv) return;
  var name = cv.name || '';
  $('timelineSub').textContent = '「'+name+'」的'+(cv.mode === 'dm' ? '对话推进线' : '剧情推进线')
    + (parseDate(cv.calDate) ? '　·　当前日期 ' + calFullText(cv.calDate) : '　·　日期未定（发一条消息后自动推导，或点右上角日历设定）');
  var body = $('timelineBody');
  body.textContent = cv.worldMem && cv.worldMem.trim() ? cv.worldMem : '（还没有记录剧情时间线。随着剧情推进，AI 会在这里自动续写；也可以在「设置」里手动写。）';
  $('timelineModal').classList.remove('hidden');
}
function closeTimeline(){ $('timelineModal').classList.add('hidden'); }
$('timelineClose').addEventListener('click', closeTimeline);
$('timelineCopy').addEventListener('click', function(){
  var txt = (current() && current().worldMem) || '';
  if(!txt.trim()){ showToast('还没有剧情时间线内容可复制。'); return; }
  copyText(txt);
});

/* 骰子：选面数 + 自定义每面内容 + 投出（重投 / 取消 / 附消息确认发出） */
var diceResultIdx = -1;   // 最近一次投出的面（0-based），-1 表示还没投
function diceLabels(){
  var n = settings.diceFaces, i;
  var out = [];
  for(i=0;i<n;i++) out.push(String(i+1));
  if(Array.isArray(settings.diceLabels) && settings.diceLabels.length === n){
    for(i=0;i<n;i++) if(typeof settings.diceLabels[i] === 'string') out[i] = settings.diceLabels[i];
  }
  return out;
}
function saveDiceLabels(){
  var rows = $('diceList').querySelectorAll('input');
  var labs = [];
  for(var i=0;i<rows.length;i++) labs.push(rows[i].value.trim());
  settings.diceLabels = labs;
  save();
}
function openDice(){
  var cv = current();
  if(!cv){ showToast('还没有打开任何会话。'); return; }
  diceResultIdx = -1;
  renderDiceFaces();
  renderDiceList();
  $('diceResult').classList.add('hidden');
  $('diceResult').innerHTML = '';
  $('diceSend').classList.add('hidden');
  $('diceMsg').value = '';
  $('diceRoll').textContent = '投骰子';
  $('diceModal').classList.remove('hidden');
}
function renderDiceFaces(){
  var box = $('diceFaces');
  box.innerHTML = '';
  DICE_FACE_SETS.forEach(function(n){
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'dice-face';
    b.textContent = n + ' 面';
    b.classList.toggle('on', settings.diceFaces === n);
    b.addEventListener('click', function(){ setDiceFaces(n); });
    box.appendChild(b);
  });
}
function setDiceFaces(n){
  if(settings.diceFaces === n) return;
  var old = diceLabels();   // 保留已编辑的内容，不够的补默认数字
  settings.diceFaces = n;
  settings.diceLabels = old.slice(0, n);
  while(settings.diceLabels.length < n) settings.diceLabels.push(String(settings.diceLabels.length + 1));
  save();
  diceResultIdx = -1;
  renderDiceFaces();
  renderDiceList();
  $('diceResult').classList.add('hidden');
  $('diceSend').classList.add('hidden');
  $('diceRoll').textContent = '投骰子';
}
function renderDiceList(){
  var box = $('diceList');
  box.innerHTML = '';
  var labs = diceLabels();
  for(var i=0;i<settings.diceFaces;i++){
    var row = document.createElement('div');
    row.className = 'dice-row';
    var idx = document.createElement('span');
    idx.className = 'dice-idx';
    idx.textContent = (i+1) + '.';
    var inp = document.createElement('input');
    inp.type = 'text';
    inp.value = labs[i];
    inp.placeholder = '第 ' + (i+1) + ' 面内容';
    inp.addEventListener('input', saveDiceLabels);
    row.appendChild(idx);
    row.appendChild(inp);
    box.appendChild(row);
  }
}
function rollDice(){
  var n = settings.diceFaces;
  diceResultIdx = Math.floor(Math.random() * n);
  var labs = diceLabels();
  var box = $('diceResult');
  box.innerHTML = '<b>' + (diceResultIdx + 1) + ' / ' + n + '</b><span>' + esc(labs[diceResultIdx] || (diceResultIdx + 1)) + '</span>';
  box.classList.remove('hidden');
  $('diceSend').classList.remove('hidden');
  $('diceRoll').textContent = '重投';
  $('diceMsg').focus();
}
function confirmDice(){
  var cv = current();
  if(!cv) return;
  if(generating){ showToast('AI 正在回复中，请稍候再确认…'); return; }
  if(diceResultIdx < 0){ showToast('请先点「投骰子」。'); return; }
  saveDiceLabels();
  var labs = diceLabels();
  var line = '🎲 投出 ' + settings.diceFaces + ' 面：' + (diceResultIdx + 1) + '「' + (labs[diceResultIdx] || (diceResultIdx + 1)) + '」';
  var msg = $('diceMsg').value.trim();
  $('diceModal').classList.add('hidden');
  doSend(cv, msg ? line + '\n' + msg : line);
}
$('diceRoll').addEventListener('click', rollDice);
$('diceConfirm').addEventListener('click', confirmDice);
$('diceMsg').addEventListener('keydown', function(e){
  if(e.key === 'Enter'){ e.preventDefault(); $('diceConfirm').click(); }
});
$('diceCancel').addEventListener('click', function(){ $('diceModal').classList.add('hidden'); });

$('importMemFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(f) importBackup(f);
  this.value = '';
});
function leaveChat(){ document.body.classList.remove('chat-open'); drawConversations(); closePopup(); }
$('btnBack').addEventListener('click',leaveChat);

function renderChatHeader(){
  var cv = current();
  syncComposer(cv);
  document.body.classList.toggle('no-conv', !cv);
  intro.querySelector('.setup-key').hidden = !cv || !missingKey(cv);
  if(!cv){
    $('convName').textContent = '';
    $('headerAvatar').innerHTML = '';
    $('headerSub').textContent = '';
    return;
  }
  $('convName').textContent = cv.name;
  $('headerAvatar').className = 'header-avatar' + (cv.mode === 'story' ? ' story' : '');
  $('headerAvatar').innerHTML = convAvatarInner(cv);
  var realCount = (cv.chars || []).filter(function(c){ return !isTransChar(c); }).length;
  $('headerSub').textContent = isPlain(cv) ? groupModel(cv) : (cv.mode === 'dm') ? (cv.chars[0] ? cv.chars[0].name : '未设置智能体') : ('成员 '+realCount);   // 私聊显示智能体名，其余显示成员数（「转场」不计入成员）
  updateSummaryBtn();
  $('btnGroupSettings').innerHTML = ICON_GEAR;
  $('btnGroupSettings').setAttribute('aria-label', settingsLabel(cv));
  applyModeUI(cv);

}
/* 每会话 UI 切换：私聊隐藏「下轮对话」条、FAB「关系/附件」互换、提示语与设置标题随模式变化 */
function applyModeUI(cv){
  var dm = acceptsFiles(cv);
  document.body.classList.toggle('dm', dm);
  document.body.classList.toggle('plain', isPlain(cv));
  document.querySelectorAll('#fabMenu .fab-item').forEach(function(b){
    var act=b.dataset.act;
    var visible=isPlain(cv) ? ['search','cost','image','attach'].includes(act) :
      act==='rel' ? !dm : act==='attach' ? dm : true;
    b.style.display = visible ? '' : 'none';
  });
  closeChipExpand();
  if(dm){
    $('input').placeholder = '输入消息…';
    $('inputHint').textContent = 'Enter 发送 · Shift+Enter 换行';
    $('btnGroupSettings').title = isPlain(cv) ? '聊天设置 · 会话名称 / API / 重要操作' : '私聊设置 · 智能体 / 世界观 / 玩家设定 / API / 重要操作';
    if(dmAttach) showAttachBar(dmAttach.name, dmAttach.content.length);
    else hideAttachBar();
  } else {
    $('input').placeholder = '输入消息，@ 提及角色…';
    $('inputHint').textContent = '多人回复依次进行 · Enter 发送 · Shift+Enter 换行';
    $('btnGroupSettings').title = '群聊设置 · AI成员 / 世界观 / 玩家设定 / API / 重要操作';
    hideAttachBar();
  }
}

/* ---------- 消息渲染 ---------- */
var intro = $('introTemplate').content.firstElementChild.cloneNode(true);
intro.querySelector('.setup-key').addEventListener('click', openSettings);
/* 空会话共用一幅离线插画。 */
function drawLake(container){
  var canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 480;
  canvas.setAttribute('aria-hidden', 'true');
  var ctx = canvas.getContext('2d');
  if(!ctx) return;
  ctx.scale(2, 2);
  var seed = 917;
  function random(){
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647;
  }
  function gradient(top, bottom, a, b){
    var g = ctx.createLinearGradient(0, top, 0, bottom);
    g.addColorStop(0, a);
    g.addColorStop(1, b);
    return g;
  }
  function paint(path, color){
    ctx.fillStyle = color;
    ctx.fill(new Path2D(path));
  }
  function star(x, y, size, color){
    ctx.save();
    ctx.translate(x,y);
    ctx.scale(size, size);
    paint('M0 -1 Q.08 -.08 .8 0 Q.08 .08 0 1 Q-.08 .08 -.8 0 Q-.08 -.08 0 -1',color);
    ctx.restore();
  }
  var sky = ctx.createRadialGradient(300,137,15,300,137,224);
  sky.addColorStop(0,'#ffdbce');
  sky.addColorStop(.43,'#eadbff');
  sky.addColorStop(1,'#cecaff00');
  ctx.fillStyle = sky;
  ctx.fillRect(0,0,600,234);
  paint('M303 32 A45 45 0 1 0 353 89 A43 43 0 0 1 303 32', gradient(32,114,'#8066e6','#b9a0fb'));
  star(335,58,13,'#f6ae50');
  star(310,80,6,'#fff');
  star(346,40,4,'#fff');
  star(265,73,5,'#eee8ff');
  for(var i=0;i<52;i++){
    var x = 65 + random()*470;
    var y = 12 + random()*107;
    if(Math.abs(x-305)>58) star(x,y,1+random()*4, i%4 ? '#fff' : '#b69bfa');
  }
  paint('M91 95 Q104 83 121 85 C127 60 162 56 175 78 Q195 68 209 88 Q232 87 243 95Z M350 106 Q365 99 382 100 Q392 82 412 87 C431 63 463 71 471 94 Q495 88 514 106Z','#fff9f1cc');
  function ridge(base, peaks, top, bottom, trees){
    ctx.beginPath();
    ctx.moveTo(0,base);
    var segment = 1;
    for(var x=0;x<600;x+=2){
      if(x>peaks[segment][0]) segment++;
      var a = peaks[segment-1], b = peaks[segment];
      var height = a[1]+(b[1]-a[1])*(x-a[0])/(b[0]-a[0]);
      var y = base - height*(1+.055*Math.sin(x*.13)+.09*random());
      ctx.lineTo(x,y);
      if(trees && height>6 && random()<.52){
        ctx.lineTo(x+1.8,y-height*(.16+random()*.7));
        ctx.lineTo(x+4,y);
      }
    }
    ctx.lineTo(600,base);
    ctx.fillStyle = gradient(base-46,base,top,bottom);
    ctx.fill();
  }
  ridge(154,[[0,0],[100,10],[190,39],[212,30],[245,42],[307,12],[390,36],[430,29],[600,0]],'#d6baf5','#fbe2dd');
  ridge(154,[[0,0],[154,51],[235,17],[270,24],[315,5],[405,31],[465,52],[600,0]],'#a498e9','#d5c6fd');
  ctx.fillStyle = gradient(154,226,'#cec2fb','#e8dbfa');
  ctx.fillRect(0,154,600,73);
  for(var j=0;j<184;j++){
    var waterY = random()*71;
    var waterX = 300 + (random()-.5)*(j%3 ? 80+waterY : 460);
    ctx.fillStyle = j%3 ? '#fff2dcbc' : '#ffffff80';
    ctx.fillRect(waterX,154+waterY,2+random()*24,random()*2);
  }
  ridge(159,[[0,0],[115,35],[180,21],[240,0],[368,0],[453,27],[502,33],[600,0]],'#746ac3','#a496e6',true);
  ridge(177,[[0,0],[96,42],[136,33],[209,0],[415,0],[492,32],[600,0]],'#6159b3','#8473ca',true);
  paint('M278 175 L320 175 L312 182 H287Z','#635493');
  paint('M299 130 L299 172 H280 Q295 153 299 130','#fff');
  paint('M302 136 L302 172 H318Z','#ffab76');
  ctx.globalCompositeOperation = 'destination-in';
  var fade = ctx.createLinearGradient(0,0,600,0);
  fade.addColorStop(0,'transparent');
  fade.addColorStop(.34,'black');
  fade.addColorStop(.66,'black');
  fade.addColorStop(1,'transparent');
  ctx.fillStyle = fade;
  ctx.fillRect(0,0,600,240);
  ctx.fillStyle = gradient(162,226,'black','transparent');
  ctx.fillRect(0,0,600,240);
  ctx.globalCompositeOperation = 'source-over';
  star(181,43,9,'#b49af6');
  star(430,59,7,'#ffc06d');
  star(116,113,7,'#fff');
  star(386,158,7,'#fff');
  container.prepend(canvas);
}
function showIntro(list, cv){
  var heading = '今天，想和谁聊聊？';
  var hint = '在下方点选角色，或在消息中 @ 对方。多位角色将依次回复。';
  if(!cv){
    heading = '开启一段新对话';
    hint = '选择已有会话，或点击「＋」开始聊天、私聊或群聊。';
  } else if(isPlain(cv)){
    heading = '有什么想聊的？';
    hint = '直接提问，或添加图片和文本附件。' + (settings.webSearch && cv.webSearch ? '输入「搜索 关键词」查找网页。' : '');
  } else if(cv.mode === 'story'){
    heading = '群聊从这里开始';
    hint = cv.chars.some(function(c){return !isTransChar(c);}) ? '写下开场，选择下方角色一起演绎下一幕。' : '点右上角齿轮，在「AI成员」添加人物或导入角色卡。';
  } else if(cv.mode === 'dm'){
    heading = cv.chars.length ? '和' + cv.chars[0].name + '聊聊' : '开始私聊';
    hint = cv.chars.length ? '直接发送消息，对方就会回复。' : '点右上角齿轮，在「智能体」填写名字和人设，或导入角色卡。';
  }
  intro.querySelector('h1').textContent = heading;
  intro.querySelector('p').textContent = hint;
  if(!intro.querySelector('canvas') && window.CanvasRenderingContext2D && window.Path2D) drawLake(intro);
  list.appendChild(intro);
}
// 搜索远处的消息时直接显示命中处的一页，避免同步创建中间数千个消息节点。
var HISTORY_PAGE = 48, firstRendered = 0, nextPage = null;
function appendHistoryPage(){
  if(nextPage === null) return;
  var cv = current(), end = Math.min(cv.history.length,nextPage+HISTORY_PAGE);
  var fragment = document.createDocumentFragment();
  cv.history.slice(nextPage,end).forEach(function(m){ appendMsgEl(fragment,m); });
  nextPage = end < cv.history.length ? end : null;
  $('msgList').appendChild(fragment);
}
function prependHistory(){
  var cv = current(), list = $('msgList');
  if(!cv || !firstRendered) return;
  var old = list.scrollHeight, pos = list.scrollTop, end = firstRendered;
  firstRendered = Math.max(0, end - HISTORY_PAGE);
  var fragment = document.createDocumentFragment();
  cv.history.slice(firstRendered,end).forEach(function(m){ appendMsgEl(fragment,m); });
  list.prepend(fragment);
  list.scrollTop = pos + list.scrollHeight - old;
}
function renderMsgs(around){
  closePopup();
  var list = $('msgList');
  firstRendered = 0; nextPage = null;
  list.replaceChildren();
  msgEls = {};
  var cv = current();
  if(!cv || !cv.history.length){
    showIntro(list, cv);
    list.scrollTop = 0;
    syncScrollDown();
    return;
  }
  var start = Math.max(0,cv.history.length-HISTORY_PAGE);
  firstRendered = Number.isInteger(around) ? Math.min(start,Math.max(0,around-HISTORY_PAGE/2)) : start;
  nextPage = firstRendered;
  appendHistoryPage();
  if(!Number.isInteger(around)) scrollBottom();
}
function appendMsgEl(list, m){
  if(intro.parentNode === list) intro.remove();
  var cv = current();
  var wrap = document.createElement('div');
  wrap.className = 'msg ' + (m.speakerId === 'user' ? 'user' : 'ai');
  wrap.dataset.id = m.id;
  var av;
  if(m.speakerId === 'user'){ av = '<div class="avatar">我</div>'; }
  else if(m.npcRole){ av = '<div class="avatar">'+avatarHtml({ avatar: npcRoleAvatar(m.npcRole) })+'</div>'; }
  else { av = '<div class="avatar">'+avatarHtml(getChar(cv, m.speakerId))+'</div>'; }
  var nameHtml = (m.speakerId === 'user') ? '' : '<div class="name">'+esc(msgLabel(m))+'</div>';
  var attachHtml = (m.attach && m.attach.name) ? '<div class="msg-attach">📎 '+esc(m.attach.name)+'</div>' : '';
  var imgsHtml = (m.images && m.images.length)
    ? '<div class="msg-imgs">' + m.images.map(function(im){ return '<img src="'+esc(im.url)+'" alt="'+esc(im.name || '图片')+'">'; }).join('') + '</div>'
    : '';
  wrap.innerHTML =
    '<div class="msg-side">'+ av + '<span class="msg-count"></span></div>' +
    '<div class="bubble">' + nameHtml +
      attachHtml +
      imgsHtml +
      '<div class="text"></div>' +
      '<div class="status"></div>' +
      '<div class="msg-actions">' +
        messageTools +
      '</div>' +
    '</div>';
  list.appendChild(wrap);
  msgEls[m.id] = wrap;
  setMsgText(m);
  if(list === $('msgList')) wrap.classList.add('arriving');
}
function setMsgText(m){
  var wrap = msgEls[m.id];
  if(!wrap) return;
  var textEl = wrap.querySelector('.text');
  var cv = current();
  // NPC 扮演的路人角色在生成结束才解析出来：此时把名字和头像切到对应角色
  if(m.speakerId !== 'user'){
    var nameEl = wrap.querySelector('.name');
    if(nameEl && nameEl.textContent !== msgLabel(m)) nameEl.textContent = msgLabel(m);
    if(m.npcRole){
      var avEl = wrap.querySelector('.avatar');
      if(avEl) avEl.innerHTML = avatarHtml({ avatar: npcRoleAvatar(m.npcRole) });
    }
  }
  if(!textEl) return;
  var base = (m.speakerId === 'user') ? m.text : cleanNamePrefix(m.speaker, m.text);
  if(cv && cv.mode === 'story' && m.speakerId !== 'user') textEl.innerHTML = storyHtml(storyBodyText(base));
  else textEl.textContent = base;
  updateNarration(wrap, m, base);
  textEl.classList.toggle('streaming', m.status === 'streaming');
  var st = wrap.querySelector('.status');
  st.textContent = m.status === 'streaming' ? '正在输入…' : '';
  var wc = wrap.querySelector('.msg-count');
  if(wc) wc.textContent = Array.from(textEl.textContent).length + '字';
  if(m.status!=='streaming') renderSources(wrap,m.search);
  else if(wrap.querySelector('.web-sources')) renderSources(wrap,null);
}
function storyBodyText(text){
  // 去掉回复开头的一行「旁白：…」——旁白会单独成块（见 updateNarration）
  var lines = String(text || '').split('\n');
  if(lines.length && /^[【\[]?(旁白|叙述)[】\]]?[：:]/.test(lines[0].trim())) return lines.slice(1).join('\n');
  return text;
}
function storyNarrText(text){
  // 取回复开头的「旁白：…」内容（没有则返回空串）
  var lines = String(text || '').split('\n');
  var m = lines[0] && lines[0].trim().match(/^[【\[]?(旁白|叙述)[】\]]?[：:]\s*(.*)$/);
  return m ? m[2] : '';
}
function updateNarration(wrap, m, base){
  // 把「旁白」渲染成独立的一块，插到这条人物消息的上面（即两条消息之间）
  var parent = wrap.parentNode;
  if(!parent) return;
  var cv = current();
  var narrText = (cv && cv.mode === 'story' && m.speakerId !== 'user') ? storyNarrText(base) : '';
  var narrEl = wrap.previousElementSibling;
  if(narrEl && narrEl.dataset.next !== String(m.id)) narrEl = null;
  if(narrText){
    if(!narrEl){
      narrEl = document.createElement('div');
      narrEl.className = 'msg narr';
      narrEl.dataset.next = m.id;
      narrEl.innerHTML = '<div class="narr-text"></div><div class="msg-actions">'+messageAction('narr-copy','复制旁白',ICON_COPY)+'</div>';
      parent.insertBefore(narrEl, wrap);

    }
    narrEl.querySelector('.narr-text').textContent = narrText;
  } else if(narrEl){
    narrEl.parentNode.removeChild(narrEl);
  }
}
function storyHtml(text){
  // 解析 AI 在故事里的回复：神态/描写(灰斜体) / 台词(只有“ ”包起来的话才是橙色)
  var lines = String(text || '').split('\n');
  var out = [];
  for(var i=0;i<lines.length;i++){
    var line = lines[i].trim();
    if(!line) continue;
    // 去掉 markdown 星号等装饰（如 *神态：…*、**“…”**），再做分类
    var core = line.replace(/^[\s*（(\[【]+/, '').replace(/[\s*）)\]]】+$/, '').trim();
    var m = core.match(/^[【\[]?(旁白|叙述)[】\]]?[：:]\s*(.*)$/);
    if(m){ out.push('<div class="story-narr">'+storyQ(m[2])+'</div>'); continue; }
    m = core.match(/^[【\[]?(神态|动作)[】\]]?[：:]\s*(.*)$/);
    if(m){ out.push('<div class="story-act">'+storyQ(m[2])+'</div>'); continue; }
    // 剩下的行：没引号的都是神态/描写（灰）；含引号的台词部分用 storyQ 高亮成橙色，其余仍是灰
    out.push('<div class="story-act">'+storyQ(line)+'</div>');
  }
  return out.join('');
}
function storyQ(t){
  // 段落里被“ ”包起来的部分也标成台词橙色（如「神态：小美说“……”」）
  var re = /“[^”]*”/g;
  var out = '', last = 0, m;
  while((m = re.exec(t))){
    if(m.index > last) out += esc(t.slice(last, m.index));
    out += '<span class="story-q">'+esc(m[0])+'</span>';
    last = m.index + m[0].length;
  }
  if(last < t.length) out += esc(t.slice(last));
  return out || esc(t);
}

/* ---------- 消息操作：编辑 / 复制 / 重置 ---------- */
function findMsg(cv, mid){
  if(!cv) return null;
  for(var i=0;i<cv.history.length;i++){ if(cv.history[i].id === mid) return cv.history[i]; }
  return null;
}
function restoreMsgView(wrap, mid){
  // 从编辑态恢复：把 textarea 换回 .text，并还原 编辑/复制/重置 按钮
  if(!wrap.querySelector('.text')){
    var eb = wrap.querySelector('.edit-box');
    var fresh = document.createElement('div');
    fresh.className = 'text';
    if(eb) eb.parentNode.replaceChild(fresh, eb);
    else wrap.querySelector('.bubble').appendChild(fresh);
  }
  var actions = wrap.querySelector('.msg-actions');
  var m = mid ? findMsg(current(), mid) : null;
  actions.innerHTML = messageTools;
  if(m) setMsgText(m);
}
function enterEdit(mid){
  var cv = current(), m = findMsg(cv, mid);
  if(!m || m.status === 'streaming') return;
  var wrap = msgEls[mid];
  if(!wrap) return;
  var textEl = wrap.querySelector('.text');
  var h = textEl ? textEl.offsetHeight : 0;   // 记录原文高度，让编辑框保持原消息大小不变
  var ta = document.createElement('textarea');
  ta.className = 'edit-box';
  ta.value = m.text;
  if(h > 0) ta.style.minHeight = h + 'px';
  ta.placeholder = '改写这条消息的内容，保存后会被记忆…';
  textEl.parentNode.replaceChild(ta, textEl);
  var actions = wrap.querySelector('.msg-actions');
  actions.innerHTML =
    '<button type="button" data-act="edit-save">保存</button>' +
    '<button type="button" data-act="edit-cancel">取消</button>';
  ta.focus();
  ta.addEventListener('keydown', function(e){
    if(e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); editSave(mid); }
  });
}
function editSave(mid){
  var cv = current(), m = findMsg(cv, mid);
  if(!m) return;
  var wrap = msgEls[mid];
  if(!wrap) return;
  var ta = wrap.querySelector('.edit-box');
  if(!ta) return;
  var t = ta.value.trim();
  if(!t){ showToast('内容不能为空'); ta.focus(); return; }
  if(m.text !== t) reviseHistory(cv,cv.history.indexOf(m));
  m.text = t;
  m.status = 'done';
  cv.lastActiveAt = Date.now();
  save();
  restoreMsgView(wrap, mid);
  renderConvList();
  showToast('已编辑并保存');
}
function editCancel(mid){
  var wrap = msgEls[mid];
  if(wrap) restoreMsgView(wrap, mid);
}
function copyText(text){
  function ok(){ showToast('已复制'); }
  function legacy(){
    try{
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
      ok();
    }catch(e){ showToast('复制失败，请手动选择'); }
  }
  if(navigator.clipboard && navigator.clipboard.writeText){
    navigator.clipboard.writeText(text).then(ok, legacy);
  } else legacy();
}
function copyMsg(mid){
  var m = findMsg(current(), mid);
  if(!m) return;
  copyText(m.text);
}
function resetMsg(mid){
  var cv = current();
  if(!cv) return;
  var m = findMsg(cv, mid);
  if(!m) return;
  if(generating || m.status === 'streaming'){ showToast('生成中的消息不能重置'); return; }
  if(missingKey(cv)){ showToast(keyNote(cv)); return; }
  stopAll();
  var idx = cv.history.indexOf(m);
  if(idx < 0) return;
  if(m.speakerId === 'user'){
    // 我的消息：保留本条，只删掉它之后的 AI 回复（含旁白），再让 AI 重新回应本条 —— 不丢内容，新回复也正确接在这条后面
    reviseHistory(cv, idx + 1, cv.history.splice(idx + 1));
    cv.lastActiveAt = Date.now();
    save(); renderMsgs(); renderConvList();
    var sel = replyTargets(cv, m.text);
    if(sel.absent.length) addNote('「'+sel.absent.map(function(c){return c.name;}).join('、')+'」不在场，未响应。');
    if(!sel.targets.length){ addNote('本轮没有选择任何在场 AI，也没有 @ 提到他们，未重新生成。'); return; }
    if(missingKey(cv)){ addNote(keyNote(cv)); return; }
    stopFlag = false;
    setGenerating(true);
    runSequence(sel.targets, cv);
    return;
  }
  var c = getChar(cv, m.speakerId);
  if(!c) return;
  // 流式预览使用独立草稿。成功前原消息和所有后续轮次都留在存档里。
  stopFlag = false;
  setGenerating(true);
  runSequence([c], cv, m);
}
function delMsg(mid){
  var cv = current();
  if(!cv) return;
  var m = findMsg(cv, mid);
  if(!m) return;
  if(m.status === 'streaming'){ showToast('生成中的消息不能删除'); return; }
  stopAll();
  // 该条消息的记忆也一并删除：从所属角色当前记忆里剥掉这条消息的内容（含「名字：内容」与去掉名字前缀的形态）
  if(m.speakerId !== 'user'){
    var c = getChar(cv, m.speakerId);
    if(c && typeof c.memory === 'string' && m.text){
      var frags = [m.text];
      if(m.speaker && m.speaker !== '我') frags.push(m.speaker + '：' + m.text, m.speaker + ':' + m.text);
      var base = cleanNamePrefix(m.speaker, m.text);
      if(base && base !== m.text) frags.push(base);
      var mem = c.memory;
      for(var i=0;i<frags.length;i++){
        var f = frags[i];
        if(!f || f.length < 4) continue;   // 太短的片段不剥，避免误删记忆里的常用字
        var idx;
        while((idx = mem.indexOf(f)) !== -1){ mem = mem.slice(0, idx) + mem.slice(idx + f.length); }
      }
      mem = mem.replace(/\n{3,}/g, '\n\n').replace(/^\s+|\s+$/g, '');
      if(mem !== c.memory) c.memory = mem;
    }
  }
  var pos = cv.history.indexOf(m);
  reviseHistory(cv,pos,cv.history.splice(pos,1));
  cv.lastActiveAt = Date.now();
  save(); renderMsgs(); renderConvList();
}
$('msgList').addEventListener('click', function(e){
  var btn = e.target.closest('[data-act]');
  if(!btn) return;
  var act = btn.getAttribute('data-act');
  if(act === 'narr-copy'){
    var narr = btn.closest('.msg.narr');
    if(narr){ var nt = narr.querySelector('.narr-text'); if(nt) copyText(nt.textContent); }
    return;
  }
  var wrap = btn.closest('.msg[data-id]');
  if(!wrap) return;
  var mid = Number(wrap.dataset.id);
  if(act === 'del') delMsg(mid);
  else if(act === 'edit') enterEdit(mid);
  else if(act === 'edit-save') editSave(mid);
  else if(act === 'edit-cancel') editCancel(mid);
  else if(act === 'copy') copyMsg(mid);
  else if(act === 'reset') resetMsg(mid);
});

/* 只在触屏/窄屏启用长按。复用消息本身的操作，避免复制一套编辑和删除逻辑。 */
(function(){
  var list = $('msgList'), hold, blockClickUntil = 0;
  function mobile(){ return window.innerWidth <= 780 || isTouchUI(); }
  function cancel(){ if(hold) clearTimeout(hold.timer); hold = null; }
  function open(msg,x,y){
    cancel();
    if(!msg.isConnected || msg.querySelector('.edit-box,.streaming')) return;
    var menu = document.createElement('div');
    menu.className = 'message-menu';
    msg.querySelectorAll('.msg-tool').forEach(function(tool){
      var b = tool.cloneNode(true);
      b.append(tool.title);
      b.onclick = function(){ closePopup(); tool.click(); };
      menu.appendChild(b);
    });
    if(!menu.childElementCount) return;
    showPopup(menu,{left:x-18,top:y,bottom:y});
    blockClickUntil = Date.now()+800;
  }
  list.addEventListener('pointerdown',function(e){
    cancel(); blockClickUntil = 0;
    if(!mobile() || !e.isPrimary || e.button !== 0 || e.target.closest('button,textarea,input,a')) return;
    var msg = e.target.closest('.msg[data-id],.msg.narr');
    if(!msg) return;
    var x = e.clientX, y = e.clientY;
    hold = {x:x,y:y,timer:setTimeout(function(){ open(msg,x,y); },470)};
  });
  list.addEventListener('pointermove',function(e){
    if(hold && Math.hypot(e.clientX-hold.x,e.clientY-hold.y)>9) cancel();
  },{passive:true});
  ['pointerup','pointercancel','scroll','pointerleave'].forEach(function(event){ list.addEventListener(event,cancel,{passive:true}); });
  list.addEventListener('contextmenu',function(e){
    var msg = e.target.closest('.msg[data-id],.msg.narr');
    if(!mobile() || !msg || e.target.closest('textarea,button')) return;
    e.preventDefault(); if(!popup) open(msg,e.clientX,e.clientY);
  });
  list.addEventListener('click',function(e){
    if(e.isTrusted && Date.now()<blockClickUntil){ e.preventDefault(); e.stopImmediatePropagation(); }
  },true);
})();
function addNote(text){
  var list = $('msgList');
  var n = document.createElement('div');
  n.className = 'msg note';
  n.innerHTML = '<div class="note-text">'+esc(text)+'</div>';
  list.appendChild(n);
  scrollBottom();
}
var toastTimer = null;
function showToast(text){
  var t = $('toast');
  if(!t) return;
  t.querySelector('.toast-txt').textContent = text;
  t.classList.add('show');
  if(toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(function(){ t.classList.remove('show'); }, 2000);
}
function fullMotion(){ return settings.motion === 'full' && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches); }
function scrollBottom(smooth){
  if(nextPage !== null){ renderMsgs(); return; }
  var l = $('msgList');
  if(smooth && l.scrollTo){ try{ l.scrollTo({ top:l.scrollHeight, behavior:fullMotion() ? 'smooth' : 'auto' }); }catch(e){ l.scrollTop = l.scrollHeight; } }
  else l.scrollTop = l.scrollHeight;
  syncScrollDown();
}
function isNearBottom(){
  var l = $('msgList');
  return l.scrollTop + l.clientHeight >= l.scrollHeight - 90;
}

/* 把某条消息的顶部对齐到对话区顶部（「生成回复时留在回复开头」用） */
function stickMsgTop(el){
  var l = $('msgList');
  if(!el || !l) return;
  var d = el.getBoundingClientRect().top - l.getBoundingClientRect().top;
  l.scrollTop = Math.max(0, l.scrollTop + d - 8);
  syncScrollDown();
}
function afterAppendScroll(el){
  if(settings.keepReplyTop !== false && el) stickMsgTop(el);
  else scrollBottom();
}

/* ---------- 下轮对话选择条 ---------- */
$('btnRandom').insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c2 0 3-2 4-3m4-6c1-2 2-3 4-3h3m-3-3 3 3-3 3"/></svg>');
function renderChips(){
  var cv = current();
  var box = $('chipBox');
  box.innerHTML = '';
  if(!cv) return;
  cv.chars.forEach(function(c){
    if(!c.present) return;
    var idx = cv.selectedNext.indexOf(c.id);
    var selected = idx !== -1;
    var chip = document.createElement('button');
    chip.className = 'chip' + (selected ? ' on' : '');
    chip.dataset.id = c.id;
    chip.setAttribute('aria-pressed', String(selected));
    chip.title = selected && !cv.randomOrder ? (c.name+'（第 '+(idx+1)+' 个回复）') : c.name;
    var order = (!cv.randomOrder && selected) ? '<span class="chip-order">'+(idx+1)+'</span>' : '';
    chip.innerHTML = (settings.hideChipAvatar ? '' : '<span class="chip-av">'+avatarHtml(c)+'</span>')+'<span class="chip-name">'+esc(c.name)+'</span>'+order;
    chip.addEventListener('click', function(){ toggleChip(c.id); });
    box.appendChild(chip);
  });
  var rb = $('btnRandom');
  rb.classList.toggle('on', cv.randomOrder);
  rb.setAttribute('aria-pressed', String(cv.randomOrder));
}
$('btnRandom').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  cv.randomOrder = !cv.randomOrder;
  save(['convs']); renderChips();
});
function toggleChip(id){
  var cv = current();
  if(!cv) return;
  var i = cv.selectedNext.indexOf(id);
  if(i === -1) cv.selectedNext.push(id);
  else cv.selectedNext.splice(i, 1);
  save(['convs']); renderChips();
}

/* 下轮对话角色横排可滚动：桌面滚轮 + 左键拖动（拖动结束吞掉误触点击）；手机端交给原生触摸滑动 */
(function(){
  var sc = $('chipScroll');
  if(!sc) return;
  var down = false, moved = false, startX = 0, startL = 0;
  function onMove(e){
    if(!down) return;
    var dx = e.clientX - startX;
    if(Math.abs(dx) > 4) moved = true;
    sc.scrollLeft = startL - dx;
  }
  function onUp(){
    if(!down) return;
    down = false;
    sc.classList.remove('dragging');
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    if(moved){
      var stop = function(ev){ ev.stopPropagation(); ev.preventDefault(); };
      window.addEventListener('click', stop, true);
      setTimeout(function(){ window.removeEventListener('click', stop, true); }, 60);
    }
  }
  sc.addEventListener('wheel', function(e){
    if(sc.scrollWidth <= sc.clientWidth + 2) return;   // 没有溢出时不劫持滚轮，不影响页面上下滚动
    e.preventDefault();
    sc.scrollLeft += (e.deltaY || e.deltaX || 0);
  }, { passive:false });
  sc.addEventListener('pointerdown', function(e){
    if(e.pointerType !== 'mouse' || e.button !== 0) return;   // 手机端用原生触摸滑动
    down = true; moved = false;
    startX = e.clientX; startL = sc.scrollLeft;
    sc.classList.add('dragging');
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
  });
})();

/* 「下轮对话」展开面板：向上列出全部在场角色，越重要越靠前 */
function renderChipExpand(){
  var cv = current();
  var box = $('chipExpandBox');
  box.innerHTML = '';
  if(!cv) return;
  var order = { main:0, minor:1, extra:2 };
  var sorted = cv.chars.filter(function(c){ return c.present; }).slice().sort(function(a, b){
    var r = order[roleOf(a)] - order[roleOf(b)];
    return r !== 0 ? r : (a.id - b.id);
  });
  sorted.forEach(function(c){
    var idx = cv.selectedNext.indexOf(c.id);
    var sel = idx !== -1;
    var row = document.createElement('button');
    row.type = 'button';
    row.className = 'chip-ex-row' + (sel ? ' on' : '');
    row.innerHTML =
      '<span class="chip-av">'+avatarHtml(c)+'</span>' +
      '<span class="chip-ex-name">'+esc(c.name)+'</span>' +
      '<span class="char-role char-role-'+roleOf(c)+'">'+({main:'主要角色',minor:'次要角色',extra:'路人角色'})[roleOf(c)]+'</span>' +
      '<span class="chip-ex-check">'+(sel ? '✓' : '')+'</span>';
    row.addEventListener('click', function(){ toggleChip(c.id); renderChipExpand(); });
    box.appendChild(row);
  });
}
function closeChipExpand(){
  var box = $('chipExpandBox');
  if(box && !box.classList.contains('hidden')) box.classList.add('hidden');
}
$('btnChipExpand').addEventListener('click', function(e){
  e.stopPropagation(); closeFabMenu();
  var box = $('chipExpandBox');
  if(box.classList.contains('hidden')){ renderChipExpand(); box.classList.remove('hidden'); }
  else box.classList.add('hidden');
});
$('chipExpandBox').addEventListener('click', function(e){ e.stopPropagation(); });   // 面板内点击不触发外层关闭
document.addEventListener('click', closeChipExpand);

/* ---------- 私聊「附件」：选文本文件随消息发给 AI 读取 ---------- */
var dmAttach = null;
var draftOwner=null, composerDrafts=new WeakMap();
function syncComposer(cv){
  if(draftOwner===cv) return;
  if(draftOwner){
    composerDrafts.set(draftOwner,{text:$('input').value,attach:dmAttach,images:pendingImgs});
  }
  var draft=composerDrafts.get(cv) || {};
  draftOwner=cv;
  $('input').value=draft.text || '';
  dmAttach=draft.attach || null;
  pendingImgs=draft.images || [];
  renderImgBar();
  if(!dmAttach) hideAttachBar();
}
function hideAttachBar(){ $('attachBar').style.display = 'none'; $('attachName').textContent = ''; }
function showAttachBar(name, n){
  $('attachName').textContent = '📎 ' + name + '（' + n + ' 字）';
  $('attachBar').style.display = 'flex';
}
$('attachFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var owner=current();
  var reader = new FileReader();
  reader.onload = function(){
    if(current()!==owner) return;
    var content = String(reader.result || '');
    dmAttach = { name:f.name, content: content };
    showAttachBar(f.name, dmAttach.content.length);
  };
  reader.onerror = function(){ showToast('读取文件失败'); };
  reader.readAsText(f);
  this.value = '';
});
$('attachX').addEventListener('click', function(){ dmAttach = null; hideAttachBar(); });

/* ---------- 发送 & 顺序回复 ---------- */
function send(){
  if(generating) return;
  var cv = current();
  if(!cv) return;
  if(!isPlain(cv) && !cv.chars.length){
    showToast(cv.mode==='dm' ? '请先在私聊设置中添加智能体。' : '请先在群聊设置中添加 AI 成员。');
    openGroupSettings();
    return;
  }
  if(missingKey(cv)){ addNote(keyNote(cv)); return; }
  var text = $('input').value.trim();
  var profile = profileFor(cv);
  if(pendingImgs.length && !profile.image){ showToast('当前模型未开启图片输入，请切换模型或移除图片。'); return; }
  if(!profile.text && (text || (acceptsFiles(cv) && dmAttach) || !pendingImgs.length)){
    showToast('当前模型未开启文本输入，请切换模型或仅发送图片。'); return;
  }
  if(!text && !(acceptsFiles(cv) && dmAttach) && !pendingImgs.length) return;   // 允许只发附件 / 只发图片
  if(cv.autoSummary && estimateContextTokens(cv) >= autoSumLimit(cv) && cv.history.length - contextStart(cv) >= MIN_SUMMARY_MSGS){
    generating = true; setGenerating(true);
    addNote('上下文已达「上下文长度」的 '+cv.autoSummary+'%（约 '+fmtTokens(autoSumLimit(cv))+' 字），正在自动总结压缩…');
    summarizeContext(cv).then(function(content){
      if(content){
        applySummary(cv, content);
        if(cv.compressMem) compressMemories(cv);   // 压缩角色记忆（后台进行，不阻塞发送）
      }
      else addNote('自动总结失败，跳过本次压缩。');
      generating = false; setGenerating(false);
      doSend(cv, text);
    }).catch(function(){
      generating = false; setGenerating(false);
      addNote('自动总结出错，跳过本次压缩。');
      doSend(cv, text);
    });
    return;
  }
  doSend(cv, text);
}
function replyTargets(cv, text){
  if(isPlain(cv)) return {targets:[assistant],absent:[]};
  var selected = core('targets',{mode:cv.mode, selected:cv.selectedNext, random:cv.randomOrder,
    text:text, chars:cv.chars.map(function(c){
      return {id:c.id,name:c.name,present:c.present,isTrans:c.isTrans};
    })});
  function member(i){return cv.chars[i];}
  return {targets:selected.targets.map(member),absent:selected.absent.map(member)};
}
function doSend(cv, text){
  if(current() !== cv) return;
  if(nextPage !== null) renderMsgs();
  $('input').value = '';
  var attach = (acceptsFiles(cv) && dmAttach) ? { name:dmAttach.name, content:dmAttach.content } : null;
  var imgsMeta = pendingImgs.length ? pendingImgs.map(function(im){ return { name:im.name, url:im.dataUrl }; }) : null;
  cv.history.push({ id:seq++, speakerId:'user', speaker:'我', role:'user', text:text, attach:attach, images:imgsMeta, status:'done' });
  if(attach){ dmAttach = null; hideAttachBar(); }
  if(pendingImgs.length){ pendingImgs = []; renderImgBar(); }
  cv.lastActiveAt = Date.now();
  save(['convs']);
  renderConvList();
  var list = $('msgList');
  list.querySelectorAll('.msg.note').forEach(function(note){ note.remove(); });
  appendMsgEl(list, cv.history[cv.history.length-1]);
  scrollBottom();
  // 剧情日期：还没定过就先按角色卡 / 世界书推导一次；已经定了就按用户消息里的「过了多久」先本地推进
  var needDate = !isPlain(cv) && !parseDate(cv.calDate);
  if(!needDate && !isPlain(cv)){
    var shift = heuristicDateShift(cv, text);
    if(shift > 0){ cv.calDate = addDaysStr(cv.calDate, shift); save(); }
  }

  var sel = replyTargets(cv, text);
  var targets = sel.targets, absent = sel.absent;
  if(absent.length) addNote('「'+absent.map(function(c){return c.name;}).join('、')+'」不在场，未响应。');
  if(!targets.length){
    addNote('本轮没有选择任何在场 AI，也没有 @ 提到他们，未调用 API。');
    return;
  }
  if(missingKey(cv)){ addNote(keyNote(cv)); return; }
  stopFlag = false;
  setGenerating(true);
  if(needDate){
    addNote('正在按角色卡 / 世界书确定剧情日期…');
    var guard = new Promise(function(res){ setTimeout(res, 8000); });   // 万一接口卡住，最多等 8 秒就用兜底日期继续
    Promise.race([ensureCalDate(cv), guard]).then(function(){ runSequence(targets, cv); });
  } else {
    runSequence(targets, cv);
  }
}
/* @dreamchat-search */
/* 多人轮流回复：一个说完 -> 间隔 -> 下一个；后一个能看到前一个的消息 */
async function runSequence(targets, cv, original){
  try{
    if(stopFlag || current()!==cv) return;
    var end=original ? cv.history.indexOf(original) : cv.history.length;
    var context=original ? Object.assign({},cv,{history:cv.history.slice(0,end)}) : cv;
    var question=null;
    for(var i=end-1;i>=0;i--){
      if(cv.history[i].speakerId==='user'){question=cv.history[i];break;}
    }
    var search=await prepareSearch(context,question);
    for(var j=0;j<targets.length;j++){
      if(stopFlag || current()!==cv) return;
      await generateReply(targets[j],cv,context,original,search);
      if(stopFlag || current()!==cv) return;
      if(j+1<targets.length) await new Promise(function(done){setTimeout(done,REPLY_GAP);});
    }
  }catch(e){
    if(!stopFlag && current()===cv) showToast('未能生成回复，'+e.message);
  }finally{
    if(original || stopFlag || current()!==cv) setGenerating(false);
    else finishSequence(cv);
  }
}
/* 一轮回复结束：每过若干条消息，让 AI 按剧情把剧情日期往后推一次（静默） */
function finishSequence(cv){
  setGenerating(false);
  if(!cv || isPlain(cv) || !parseDate(cv.calDate)) return;
  if(cv.history.length - (cv.calAt || 0) < 6) return;
  cv.calAt = cv.history.length;
  save();
  advanceCalDate(cv);
}
// Never pass credentials, the author's private summary or other members'
// memories into the prompt builder.
function buildMessages(c, cv){
  var trans = isTransChar(c);
  var ctx = recentMessages(cv, trans ? 14 : cv.history.length);
  var profile=profileFor(cv);
  return core('messages',{
    cv:{mode:cv.mode,name:cv.name,world:cv.world,player:cv.player,breakPrompt:cv.breakPrompt,
        forceOn:cv.forceOn,forceLen:cv.forceLen,minReplyLen:cv.minReplyLen,
        maxReplyLen:cv.maxReplyLen,worldKeywords:cv.worldKeywords},
    member:{id:c.id,name:c.name,isTrans:trans,persona:c.persona,memory:c.memory,keywords:c.keywords},
    chars:trans ? cv.chars.map(function(x){return {isTrans:x.isTrans,name:x.name};}) : [],
    narration:!trans && cv.mode==='story' && Math.random()<0.5,
    style:trans ? transStyleOf(c) : '', format:trans ? transFormatOf(c) : '', date:dateBlock(cv),
    history:ctx.map(function(m){
      var entry={speakerId:m.speakerId,label:msgLabel(m),text:String(m.text || '')};
      if(trans) entry.text=entry.text.slice(0,320);
      if(m.speakerId==='user'){
        if(!trans && profile.text) entry.attach=m.attach;
        if(m.images && m.images.length){
          if(profile.image) entry.images=m.images;
          else entry.text+='\n[此消息含图片，当前模型未接收图片内容，不能假设已看过。]';
        }
      }
      return entry;
    })
  });
}
function generateReply(c, cv, context, original, search){
  if(!original && nextPage !== null) renderMsgs();
  var msgs=buildMessages(c,context);
  var promptChars=contextChars(context);
  var msg={id:original ? original.id : seq++, speakerId:c.id,speaker:c.name,role:'ai',text:'',status:'streaming'};
  if(search) addSearchContext(msgs,search,msg);
  if(original){
    setMsgText(msg);
  }else{
    cv.history.push(msg);
    cv.lastActiveAt=Date.now();
    appendMsgEl($('msgList'),msg);
    afterAppendScroll(msgEls[msg.id]);
  }

  var paint = 0;
  function paintReply(){
    paint = 0;
    if(current() !== cv || !msgEls[msg.id]) return;
    var follow = settings.keepReplyTop === false && isNearBottom();
    setMsgText(msg);
    if(follow) scrollBottom(); else queueScrollDown();
  }
  var ctrl = new AbortController();
  activeCtrls[c.id] = ctrl;
  var usage = null;   // 接口回报的真实 token 用量（拿不到就退回估算）

  var body = core('options',{model:groupModel(cv),level:thinkLevelOf(cv),
    official:isDeepseek(cv),temperature:convTemp(cv)});
  body.messages = msgs;

  var hdrs = { 'Content-Type':'application/json' };
  var endpoint=apiUrl(cv);
  var gk = groupKey(cv);
  if(gk && gk.trim()) hdrs['Authorization'] = 'Bearer '+gk;   // 无 Key 时不带 Authorization（避免发空的 Bearer token）
  function postReq(withUsage){
    var payload = Object.assign({},body);
    if(!withUsage) delete payload.stream_options;
    return fetch(endpoint, {
      method:'POST',
      headers: hdrs,
      body: JSON.stringify(payload),
      signal: ctrl.signal
    });
  }
  return postReq(true).then(function(res){
    // 少数接口不认 stream_options，会直接 400：去掉它再试一次，避免整条回复失败
    if((res.status === 400 || res.status === 422) && body.reasoning_effort && !isDeepseek(cv)){
      return res.clone().text().then(function(error){
        if(/reasoning[_ ]effort/i.test(error)){
          delete body.reasoning_effort;
          showToast('接口不支持该思考等级，改用模型默认设置');
        }
        return postReq(false);
      });
    }
    if(res.status === 400 && body.stream_options) return postReq(false);
    return res;
  }).then(function(res){
    if(!res.ok){
      return res.text().then(function(t){ throw new Error('HTTP '+res.status+' ' + (t||'').slice(0,300)); }, function(){ throw new Error('HTTP '+res.status); });
    }
    if(res.headers && /application\/json/i.test(res.headers.get('content-type') || '')){
      return res.json().then(function(data){
        usage=data.usage;
        msg.text=String(data.choices[0].message.content || '');
      });
    }
    var reader = res.body.getReader();
    var decoder = new TextDecoder();
    var buf = '';
    function pump(){
      return reader.read().then(function(r){
        if(r.done && !buf) return;
        buf += r.done ? decoder.decode()+'\n' : decoder.decode(r.value,{stream:true});
        var lines = buf.split('\n');
        buf = lines.pop();
        var cap = forceLenActive(cv) ? Math.ceil(cv.forceLen * 1.1) : (cv.maxReplyLen||0);
        var frame = core('stream',{lines:lines,cap:cap,text:cap ? msg.text : ''});
        if(frame.usage) usage=frame.usage;
        if(frame.delta){
          msg.text += frame.delta;
          if(frame.cut !== null) msg.text=msg.text.slice(0,frame.cut);
          if(!paint) paint = window.requestAnimationFrame ? window.requestAnimationFrame(paintReply) : setTimeout(paintReply,16);
        }
        if(frame.stop || r.done) return;
        return pump();
      });
    }
    return pump();
  }).then(function(){
    if(ctrl.signal.aborted || stopFlag) throw new DOMException('停止','AbortError');
    finalizeMsg(cv,msg);
    if(!msg.text.trim()) throw Error('模型没有返回内容，请确认输入能力和接口格式。');
    msg.status = 'done';
    if(usage){
      recordUsage(cv, msg, usage);
      calibrateTokRatio(cv, promptChars, Number(usage.prompt_tokens) || 0);
    }
    if(original){
      var index=cv.history.indexOf(original);
      if(index<0) return;
      reviseHistory(cv,index);
      // Keep identity and imported metadata. Only this reply and its sources change.
      delete original.usage; delete original.search;
      Object.assign(original,msg);
      cv.lastActiveAt=Date.now();
    }
  }).catch(function(err){
    if(original){
      msg=original;
      if(current()===cv) showToast((err.name==='AbortError'?'重置已停止':'重置失败，'+err.message)+'，已保留原回复。');
      return;
    }
    if(/image|vision|multimodal|图片|图像/i.test(err.message || '')) err.message+='。请在模型配置中检测识图，或切换到支持图片的模型。';
    if(/^HTTP 401/.test(err.message || '')) err.message += '。所选接口需要有效的 API Key：请到 ⚙ 全局设置「API Key」里核对（要与「接口地址」对应服务一致）。';
    if(err.name === 'AbortError'){ msg.text += (msg.text ? '\n' : '') + '（已停止生成）'; }
    else { msg.text += (msg.text ? '\n' : '') + '（出错了：'+err.message+'）'; }
    finalizeMsg(cv, msg);
    msg.status = 'error';
  }).finally(function(){
    delete activeCtrls[c.id];
    if(paint){ if(window.cancelAnimationFrame) window.cancelAnimationFrame(paint); else clearTimeout(paint); }
    paintReply(); save(['convs']); renderConvList();
    if(!original && !isPlain(cv) && msg.status === 'done'){ updateMemory(c, cv); updateStoryline(cv); }
  });
}

/* ---------- 成员自动记忆 ---------- */
/* 记忆提炼只拿角色「亲历」的轮次：按「我」的发言把近期对话切成一轮一轮，
   角色只记住自己参与回复的轮次，避免把角色不在场、不知情时发生的事写进记忆 */
function memoryCtxFor(c, cv){
  var tail=cv.history.slice(-25);
  var indices=core('memory',{id:c.id,history:tail.map(function(m){
    return {speakerId:m.speakerId,status:m.status};
  })});
  return indices.map(function(i){return tail[i];});
}
var historyRevision = new WeakMap(), memoryJobs = new WeakMap();
function reviseHistory(cv, index, removed){
  historyRevision.set(cv, (historyRevision.get(cv)||0)+1);
  var result=core('revise',{index:index,through:cv.summaryThrough,
    before:removed ? userMsgCount(cv,index) : 0,lost:removed ? userMsgCount({history:removed}) : 0,
    members:cv.chars.map(function(c){return c.lastMemAt;}),world:cv.worldMemAt,date:cv.calAt,length:cv.history.length});
  if(result.invalidate){
    delete cv.summaryThrough; delete cv.contextStart; cv.summary = ''; cv.summaryTs = 0;
  }
  if(removed){
    cv.chars.forEach(function(c,i){c.lastMemAt=result.members[i];});
    cv.worldMemAt=result.world; cv.calAt=result.date;
  }
}
/* 模型偶尔超出字数上限。保留开头的核心信息和末尾新增事实，避免总是截掉新记忆。 */
function fitMemory(text, c){
  var limit = roleCap(c);
  if(text.length <= limit) return text;
  var head = Math.floor(limit * .55);
  return text.slice(0,head)+'\n…\n'+text.slice(-(limit-head-3));
}
function updateMemory(c, cv){
  if(isTransChar(c)) return;   // 「转场」不提炼记忆
  if(!cv.autoMemory) return;
  if(missingKey(cv)) return;
  var uc = userMsgCount(cv);
  if(!uc || (c.lastMemAt > 0 && uc - c.lastMemAt < 8)) return;
  var job = memoryJobs.get(c);
  if(job){ job.again = true; return; }
  var previous = c.memory, revision = historyRevision.get(cv), persona = c.persona;
  var ctrl = new AbortController();
  job = {again:false}; memoryJobs.set(c,job);
  var timeout = setTimeout(function(){ ctrl.abort(); }, 45000);
  var sys = '你是「'+c.name+'」，你的人设：\n' + (c.persona||'（无）') +
    '\n\n你当前的记忆：\n' + (c.memory || '（暂无）') +
    '\n\n你的关键词：\n' + (c.keywords && c.keywords.length ? c.keywords.map(function(k){ return '· '+k.key+'：'+(k.detail||'（无详情）'); }).join('\n') : '（无）');
  var msgs = [{ role:'system', content:sys }];
  var ctx = memoryCtxFor(c, cv);
  ctx.forEach(function(m){
    if(m.speakerId === 'user') msgs.push({ role:'user', content:'我：'+m.text });
    else msgs.push({ role:'assistant', content:msgLabel(m)+'：'+m.text });
  });
  msgs.push({ role:'user', content:'请从上面这段对话里，挑出值得长期记住的事实（人物关系、说过的重要的话、玩家的偏好、重要事件等），与已有记忆合并，输出更新后的记忆。只挑「你亲身经历、亲眼所见，或别人直接告诉你」的事；这段对话里发生在你没参与、你并不知晓的时刻的情节，不要当成你自己的记忆写进去。记忆要按事件发生的先后顺序排列——越早发生的写在越前面，合并新内容后也要保持这个顺序，不要打乱已有记忆的先后。直接输出要点式内容即可，不要其它说明；如果没什么值得记的，就原样输出当前记忆。\n'+roleInstr(c) +
    '\n\n另外，对照上面这段对话检查你的「关键词」（关键词不限于性格：也可以是某个时间、地点、物品、人物、事件、身份、目标、关系等，词长不限，不必是四个字，每个关键词带一句详情）：\n' +
    '- 更新：某个现有关键词代表的情况发生了变化（例如关键词「杀父之仇」，现已报仇，详情更新成「已复仇，放下了心结」）。\n' +
    '- 新增：这段剧情里发生了对你的塑造有长期重大影响的新事项（比如结识了某个重要的人、获得或失去了重要的东西、改变了人生的重大事件、立下新的目标、身份转变等），就把它新增为一个关键词。新增只挑真正重要、足以改变你的，数量按剧情自由、不要凑数；若你的关键词已接近 40 个，就只更新、不要再新增；新词不要与现有关键词重复或意思相近。\n' +
    '若有以上变化，就在记忆末尾单独输出关键词更新块，格式为：\n【关键词更新】\n关键词名：更新后的详情（更新现有关键词，名字必须与现有关键词完全一致）\n新增关键词：新关键词——一句话详情（新增的关键词）\n……\n若既无更新也无新增，就不要输出这个块。' +
    '\n\n另外，如果剧情推进让当前世界观发生了明显变化（例如世界发生重大事件、规则或势力格局改变、主角所处地区转变等），请在最后单独输出世界观更新，格式为：\n【世界观更新】\n更新后的世界观描述\n如果世界观没有明显变化，就不要加这一块。' });
  var ub = { model: groupModel(cv), messages:msgs, stream:false, temperature:0, max_tokens:roleTok(c) + 320 };
  if(isDeepseek(cv)) ub.thinking = { type:'disabled' };
  var uh = { 'Content-Type':'application/json' };
  var ugk = groupKey(cv);
  if(ugk && ugk.trim()) uh['Authorization'] = 'Bearer '+ugk;
  return fetch(apiUrl(cv), {
    method:'POST', signal:ctrl.signal,
    headers: uh,
    body: JSON.stringify(ub)
  }).then(function(r){
    if(r.ok === false) throw new Error('HTTP '+r.status);
    return r.json();
  }).then(function(j){
    if(!cv.autoMemory || !cv.chars.includes(c) || revision !== historyRevision.get(cv) || previous !== c.memory || persona !== c.persona) return;
    addUsage(cv, j);
    var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if(typeof content === 'string' && content.trim()){
      if(!content.split(/【(?:关键词|世界观)更新】/)[0].trim()) throw new Error('缺少记忆正文');
      if(!Array.isArray(c.keywords)) c.keywords = [];
      var wi = content.indexOf('【世界观更新】');   // 世界观随剧情演化：先剥掉世界观段，再解析记忆/关键词
      if(wi >= 0){
        var wt = content.slice(wi + 7).trim();
        if(wt && wt !== '（无变化）') cv.world = wt.slice(0, 2000);
        content = content.slice(0, wi);
      }
      var m2 = content.indexOf('【关键词更新】');   // 关键词详情随剧情更新：解析标记块写回 c.keywords
      if(m2 >= 0){
        var mem = content.slice(0, m2).trim();
        if(mem) c.memory = fitMemory(mem,c);
        content.slice(m2 + 7).split('\n').forEach(function(ln){
          ln = ln.trim();
          if(!ln || ln.charAt(0) === '【') return;            // 别的标记块残行，跳过
          var isNew = /^(新增|[＋+*])/.test(ln);              // 新增关键词：/ ＋ / + / *
          if(/^新增/.test(ln)) ln = ln.replace(/^新增(关键词)?/, '').replace(/^[：:—\-]+\s*/, '');
          else if(/^[＋+*]/.test(ln)) ln = ln.replace(/^[＋+*]/, '').trim();
          var norm = ln.replace(/——/g, '：');
          var ci = norm.indexOf('：');
          if(ci <= 0) return;
          var kk = norm.slice(0, ci).trim();
          var dd = norm.slice(ci + 1).trim();
          if(!kk) return;
          var hit = null;
          (c.keywords || []).forEach(function(k){ if(k && k.key === kk) hit = k; });
          if(hit){ hit.detail = dd; return; }                 // 与现有关键词同名 → 更新详情
          if(!isNew) return;                                   // 未标「新增」的非同名行不处理，防误新增近义词
          if(c.keywords.length >= 40) return;                  // 关键词软上限：只更新不再新增
          c.keywords.push({ id:seq++, key:kk.slice(0,40), detail:dd.slice(0,300) });
        });
      } else {
        c.memory = fitMemory(content.trim(),c);
      }
      c.lastMemAt = uc;
      // 仅刷新同一角色未修改的记忆字段；用户正在手工校对时不抢写。
      if(current() === cv){
        var field = cv.mode === 'dm' ? $('dmMemory') : $('emMemory');
        if((cv.mode === 'dm' || editCharId === c.id) && field.value === field.defaultValue){
          field.value = field.defaultValue = c.memory;
        }
      }
      save(['convs']);
      if(current() === cv) updateSummaryBtn();
    } else throw new Error('空记忆');
  }).catch(function(){
    if(current() === cv && cv.autoMemory) showToast(c.name+' 的记忆未更新，下次回复时重试');
  }).finally(function(){
    clearTimeout(timeout); memoryJobs.delete(c);
    if(job.again && cv.chars.includes(c)) updateMemory(c,cv);
  });
}

/* 剧情时间线（世界观记忆）自动续写：给作者维护一条旁观者视角的时间线。
   这条线角色看不到（buildMessages 不会注入 worldMem），只给作者/玩家看。
   与成员记忆共用 cv.autoMemory 开关（约每 8 条用户发言续写一次）。 */
function userMsgCount(cv,end){
  var n = 0, i, len = end == null ? cv.history.length : end;
  for(i=0;i<len;i++){ if(cv.history[i].speakerId === 'user') n++; }
  return n;
}
function updateStoryline(cv){
  if(!cv.autoMemory) return;
  if(missingKey(cv)) return;
  var uc = userMsgCount(cv);
  if(uc - (cv.worldMemAt||0) < 8) return;
  var cur = cv.worldMem || '';
  if(cur.length >= 8000) return;   // 已达上限：暂停自动追加，等作者在「设置」里手动精简
  function tr(s, n){ s = (s || '').replace(/\s+/g,' ').trim(); return s.length <= n ? s : s.slice(0, n) + '……'; }
  var names = ['我'];
  (cv.chars || []).forEach(function(ch){ if(ch && ch.name && names.indexOf(ch.name) === -1) names.push(ch.name); });
  var tail = cur.length > 1400 ? '……'+cur.slice(-1400) : (cur || '（还没有时间线）');
  var msgs = [{ role:'system', content:'你是梦语的「剧情时间线整理者」，负责为作者的会话维护一条只给作者看的剧情时间线。你不是故事里的角色，不要用任何角色视角说话。' }];
  msgs.push({ role:'user', content:'会话：「'+(cv.name||'')+'」（'+(kindLabel(cv))+'）\n当前世界观：'+(cv.world||'（无）')+'\n出场角色：'+names.join('、')+'\n\n已有时间线（末尾部分，只作避免重复的参考）：\n'+tail });
  cv.history.slice(-25).filter(function(m){ return m.status !== 'streaming'; }).slice(-24).forEach(function(m){
    if(m.speakerId === 'user') msgs.push({ role:'user', content:'我：'+tr(m.text, 500) });
    else msgs.push({ role:'assistant', content:(m.speaker||'？')+'：'+tr(m.text, 500) });
  });
  msgs.push({ role:'user', content:'请把上面这段对话里「推动剧情发展的新进展」挑出来，按发生顺序追加到已有时间线末尾。要求：只写这里新发生的事，已有时间线里记录过的不要重复；用旁观者视角写简短条目；每条一行，最多 6 条；直接输出要追加的文本，不要任何说明前缀。如果这段对话没有值得记录的剧情进展，只输出一行：（无进展）' });
  var body = { model: groupModel(cv), messages:msgs, stream:false, temperature:0.4, max_tokens:600 };
  if(isDeepseek(cv)) body.thinking = { type:'disabled' };
  var hdrs = { 'Content-Type':'application/json' };
  var gk = groupKey(cv);
  if(gk && gk.trim()) hdrs['Authorization'] = 'Bearer '+gk;
  fetch(apiUrl(cv), { method:'POST', headers:hdrs, body:JSON.stringify(body) })
    .then(function(r){ return r.json(); }).then(function(j){
      addUsage(cv, j);
      var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      cv.worldMemAt = uc;   // 无论有无进展都推进节流，避免反复读同一段历史
      if(typeof content === 'string' && content.trim()){
        var seg = content.trim();
        if(seg.indexOf('无进展') === -1){
          var prev = (cv.worldMem || '').replace(/\s+$/,'');
          cv.worldMem = (prev ? prev + '\n' : '') + seg.slice(0, 8000 - prev.length);
        }
      }
      save();
    }).catch(function(){}); // 时间线续写失败不影响聊天
}

var sendLabel = $('btnSend').innerHTML;
function setGenerating(b){
  generating = b;
  var btn = $('btnSend');
  btn.innerHTML = b ? '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="4" y="4" width="16" height="16" rx="3"/></svg><span>停止</span>' : sendLabel;
  btn.setAttribute('aria-label', b ? '停止' : '发送');
  btn.classList.toggle('stop', b);
}

/* ---------- 输入 ---------- */
$('btnSend').addEventListener('click', function(){
  if(generating){ stopAll(); return; }
  send();
});
$('input').addEventListener('keydown', function(e){
  if(e.key === 'Enter' && !e.shiftKey && !e.isComposing && e.keyCode !== 229){ e.preventDefault(); send(); }
});


/* ---------- 群设置 ---------- */
/* 设置共用切换逻辑，选中页始终从头显示。 */
function switchSettingsTab(tabs, tab){
  closePopup();
  var modal = tabs.parentNode;
  tabs.querySelectorAll('button').forEach(function(button){
    var active = button.dataset.tab === tab;
    button.classList.toggle('active', active);
    button.setAttribute('aria-pressed', String(active));
    if(active && tabs.scrollWidth > tabs.clientWidth) tabs.scrollLeft = button.offsetLeft - tabs.offsetLeft - 10;
  });
  modal.querySelectorAll('.gs-pane').forEach(function(pane){
    pane.classList.toggle('hidden', pane.dataset.pane !== tab);
  });
  modal.querySelector('.modal-body,.settings-scroll').scrollTop = 0;
}
function setGsMainTab(tab){ switchSettingsTab($('gsTabs'), tab); }
function setStTab(tab){ switchSettingsTab($('stTabs'), tab); }
/* 按当前表单查询 OpenAI 兼容接口。键或地址改变时，旧请求与候选列表立即失效。 */
function setupModelPicker(modal, base, key, model){
  var box = document.createElement('div');
  box.className = 'model-picker';
  box.innerHTML = '<div class="model-line"><button type="button" class="discover">识别模型</button></div>' +
    '<small role="status"></small><div class="model-results" hidden></div>';
  model.after(box);
  box.firstChild.prepend(model);
  var trigger = box.querySelector('button');
  var select = box.querySelector('.model-results');
  var status = box.querySelector('small');
  var pending;
  function report(text){
    status.textContent = text;
    // 只在按钮仍在表单可视区内时显示下方结果，避免异步响应把已滚走的用户拉回来。
    var body = modal.querySelector('.modal-body,.settings-scroll').getBoundingClientRect();
    var area = box.getBoundingClientRect();
    if(area.top >= body.top && area.top < body.bottom && area.bottom > body.bottom){
      box.scrollIntoView({block:'nearest'});
    }
  }
  function reset(){
    if(pending) pending.abort();
    pending = null;
    trigger.disabled = false;
    status.textContent = '';
    select.hidden = true;
    select.replaceChildren();
  }
  base.addEventListener('input', reset);
  key.addEventListener('input', reset);
  model.addEventListener('input', function(){
    trigger.disabled = !!pending; trigger.title = '';
    select.querySelectorAll('button').forEach(function(b){ b.classList.toggle('on',b.textContent === model.value.trim()); });
  });
  select.addEventListener('click', function(e){
    var item = e.target.closest('button');
    if(!item) return;
    model.value = item.textContent;
    model.dispatchEvent(new Event('input', {bubbles:true}));
  });
  trigger.addEventListener('click', async function(){
    reset();
    var token = key.value.trim();
    var address = base.value.trim() || DEFAULT_BASE;
    if(!token){ report('请先填写 API Key。'); return; }
    var url;
    try{
      url = new URL(address);
      if(!/^https?:$/.test(url.protocol) || url.username || url.password) throw new Error();
      url.pathname = url.pathname.replace(/\/+$/, '') + '/models';
    }catch(e){ report('请填写完整的 HTTP 或 HTTPS 接口地址。'); return; }
    var request = new AbortController();
    pending = request;
    var timer = setTimeout(function(){ request.abort(); }, 15000);
    trigger.disabled = true;
    status.textContent = '正在查询…';
    try{
      var response = await fetch(url.href, {
        headers:{Authorization:'Bearer ' + token, Accept:'application/json'},
        cache:'no-store', signal:request.signal
      });
      if(pending !== request) return;
      if(!response.ok){
        var denied = response.status === 401 || response.status === 403;
        report(denied ? '请检查 API Key 与模型访问权限。' : '查询失败（HTTP ' + response.status + '），可手动填写模型。');
        return;
      }
      var body = await response.json();
      if(pending !== request) return;
      var entries = Array.isArray(body) ? body : body && (body.data || body.models);
      var ids = new Set();
      if(Array.isArray(entries)) entries.forEach(function(item){
        var id = typeof item === 'string' ? item : item && (item.id || item.name);
        if(typeof id === 'string' && id.trim()) ids.add(id.trim());
      });
      if(!ids.size){ report('未找到可用模型，可手动填写。'); return; }
      var options = document.createDocumentFragment();
      ids.forEach(function(id){
        var b = document.createElement('button'); b.type = 'button';
        b.textContent = b.title = id; b.classList.toggle('on',id === model.value.trim());
        options.appendChild(b);
      });
      select.replaceChildren(options);
      select.hidden = false;
      report('已识别 ' + ids.size + ' 个模型，选择后点保存。');
    }catch(e){
      if(pending !== request) return;
      report(request.signal.aborted ? '查询超时，请重试。' : '未能读取模型列表，请检查接口地址或手动填写模型。');
    }finally{
      clearTimeout(timer);
      if(pending === request){ pending = null; trigger.disabled = false; }
    }
  });
  modal.addEventListener('reset-picker', reset);
}
function resetSettingsPanel(modal){
  if(modal === $('settingsView')) document.documentElement.dataset.motion = settings.motion;
  closePopup();
  modal.dispatchEvent(new Event('reset-picker'));
  modal.querySelectorAll('.help-toggle[aria-expanded="true"]').forEach(function(button){ button.click(); });
}
/* 说明与输入项绑定，切换时保留动态提示节点及其事件。 */
var popup = null;
function closePopup(){
  if(!popup) return;
  var p = popup; popup = null;
  p.node.hidden = true;
  if(p.anchor){ p.anchor.setAttribute('aria-expanded','false'); p.anchor.parentElement.after(p.node); }
  else p.node.remove();
}
function showPopup(node, rect, anchor){
  closePopup();
  popup = {node:node,anchor:anchor};
  document.body.appendChild(node);
  node.hidden = false;
  if(anchor) anchor.setAttribute('aria-expanded','true');
  var keyboard = parseInt(document.documentElement.style.getPropertyValue('--keyboard'),10) || 0;
  var bottom = Math.min(window.innerHeight-keyboard,window.visualViewport ? window.visualViewport.height : window.innerHeight) - 12;
  var x = Math.max(12, Math.min(rect.left, window.innerWidth-node.offsetWidth-12));
  var below = bottom-rect.bottom-6, above = rect.top-18;
  var up = below < node.offsetHeight && above > below;
  node.style.maxHeight = Math.max(60,Math.min(360,up ? above : below))+'px';
  node.style.left = x+'px';
  node.style.top = Math.max(12,up ? rect.top-node.offsetHeight-6 : rect.bottom+6)+'px';
  node.style.transformOrigin = up ? 'bottom left' : 'top left';
}
document.addEventListener('pointerdown',function(e){
  if(popup && !popup.node.contains(e.target) && !(popup.anchor && popup.anchor.contains(e.target))) closePopup();
},true);
document.addEventListener('scroll',function(e){ if(popup && !popup.node.contains(e.target)) closePopup(); },true);
window.addEventListener('resize',closePopup);
document.addEventListener('keydown',function(e){ if(e.key === 'Escape') closePopup(); });
function setupHelp(modal){
  var groups = new Map();
  modal.querySelectorAll('.gs-pane .hint-text:not(#gsTransferMsg)').forEach(function(hint){
    var target = hint.dataset.helpFor ? $(hint.dataset.helpFor) : hint.previousElementSibling;
    if(target && target.closest('.key-row')) target = target.closest('.key-row');
    while(target && !target.matches('label,h4,.temp-row,button[data-help-label]')) target = target.previousElementSibling;
    if(!target) return;
    if(!groups.has(target)) groups.set(target, []);
    groups.get(target).push(hint);
  });
  var helpIndex = 0;
  groups.forEach(function(hints, label){
    var line = document.createElement('div');
    line.className = 'help-line';
    var toggle = document.createElement('button');
    toggle.type = 'button';
    toggle.className = 'help-toggle';
    toggle.textContent = '？';
    toggle.setAttribute('aria-label', label.textContent.trim()+'说明');
    toggle.setAttribute('aria-expanded','false');
    var list = document.createElement('ul');
    list.className = 'help-list';
    list.id = modal.id + '-help-' + (++helpIndex);
    toggle.setAttribute('aria-controls', list.id);
    list.hidden = true;
    label.before(line);
    line.append(label,toggle);
    line.after(list);
    hints.forEach(function(hint){
      var item = document.createElement('li');
      item.append(hint);
      list.append(item);
    });
    toggle.addEventListener('click', function(){
      if(!list.hidden){ closePopup(); return; }
      list.style.maxHeight = '';
      showPopup(list,toggle.getBoundingClientRect(),toggle);
    });
  });
}
function setupSettings(){
  var icons = {
    model:'<path d="M5 3h14v18H5zM9 8h6M9 12h6M9 16h2"/>',
    ui:'<rect x="3" y="4" width="18" height="14" rx="2"/><path d="M12 18v3M8 21h8M3 9h18M9 9v9"/>',
    members:'<circle cx="9" cy="8" r="4"/><path d="M2 21v-2a5 5 0 0 1 5-5h4a5 5 0 0 1 5 5v2M16 4a4 4 0 0 1 0 8M18 14q4 1 4 6"/>',
    agent:'<path d="M12 2l2.7 7.3L22 12l-7.3 2.7L12 22l-2.7-7.3L2 12l7.3-2.7Z"/>',
    world:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
    break:'<path d="M3 4h18v14H9l-6 4zM8 9h8M8 13h4"/>',
    player:'<circle cx="12" cy="7" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
    api:'<circle cx="8" cy="16" r="5"/><path d="m12 12 9-9m-4 4 3 3m-1-5 3 3"/>',
    important:'<path d="M12 2 3 6v6c0 5 5 8 9 10 4-2 9-5 9-10V6zM12 8v5m0 3v.1"/>'
  };
  document.querySelectorAll('#gsTabs button,#stTabs button').forEach(function(button){
    button.insertAdjacentHTML('afterbegin', '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+icons[button.dataset.tab]+'</svg>');
  });
  document.querySelectorAll('#settingsView label,#groupSettingsModal label').forEach(function(label){
    var field = label.nextElementSibling;
    if(field && field.matches('.key-row')) field = field.querySelector('input');
    if(field && field.matches('input,textarea') && field.id) label.htmlFor = field.id;
  });
  $('gsImportCardDm').dataset.helpLabel = 'true';
  setupHelp($('settingsView'));
  setupHelp($('groupSettingsModal'));
  setupModelPicker($('settingsView'), $('stBaseUrl'), $('stKey'), $('stModelText'));
}
function updateMemberCount(cv){
  var people = cv.chars.filter(function(c){ return !isTransChar(c); });
  var present = people.filter(function(c){ return c.present; }).length;
  $('memberCount').textContent = present + ' / ' + people.length + ' 人在场';
}
function renderGroupMembers(){
  var cv = current();

  var list = $('gsMemberList');
  list.innerHTML = '';
  if(!cv) return;
  cv.chars.forEach(function(c){
    var row = document.createElement('div');
    row.className = 'member-row';
    row.dataset.id = c.id;
    if(isTransChar(c)){
      // 「转场」：永远在场、删不掉，只给一个「设置」入口
      row.classList.add('member-row-trans');
      row.innerHTML =
        '<div class="char-avatar">'+avatarHtml(c)+'</div>' +
        '<div class="char-info">' +
          '<div class="char-name">'+esc(c.name)+'</div>' +
          '<span class="char-role char-role-trans">剧情转场</span>' +
        '</div>' +
        '<div class="char-actions">' +
          '<button class="icon-btn" data-act="edit" title="设置转场风格与发言格式">'+ICON_EDIT+'</button>' +
        '</div>';
      list.appendChild(row);
      return;
    }
    var role = roleOf(c);
    var roleTag = '<span class="char-role char-role-'+role+'">'+({main:'主要角色',minor:'次要角色',extra:'路人角色'})[role]+'</span>';
    row.innerHTML =
      '<div class="char-avatar">'+avatarHtml(c)+'</div>' +
      '<div class="char-info">' +
        '<div class="char-name">'+esc(c.name)+(c.memory ? ' <span class="mem-badge" title="记忆：'+esc(c.memory.slice(0,80))+'">🧠</span>' : '')+'</div>' +
        roleTag +
      '</div>' +
      '<label class="switch" title="在场 / 离场"><input type="checkbox" data-act="presence"'+(c.present?' checked':'')+'><span></span></label>' +
      '<div class="char-actions">' +
        '<button class="icon-btn" data-act="edit" title="编辑（含记忆）">'+ICON_EDIT+'</button>' +
        '<button class="icon-btn danger" data-act="del" title="删除">'+ICON_TRASH+'</button>' +
      '</div>';
    list.appendChild(row);
  });
  updateMemberCount(cv);
  var add = $('gsAddChar');
  add.disabled = false;
  add.innerHTML = ICON_PLUS + ' 添加 AI 人物';
}
function setGsAvatarTab(tab){
  var btns = document.querySelectorAll('#gsAvTabs button');
  for(var i=0;i<btns.length;i++) btns[i].classList.toggle('active', btns[i].dataset.tab === tab);
  var panes = $('gsAvTabs').parentNode.querySelectorAll('.tabpane');
  for(var j=0;j<panes.length;j++) panes[j].classList.toggle('hidden', panes[j].dataset.pane !== tab);
}
function updateGsPreview(){
  $('gsAvPreview').innerHTML = avatarHtml({ avatar:gsAvatarDraft, name:'' });
}
function buildAvatarGrid(grid, choose, covers){
  var items = document.createDocumentFragment(), row = items;
  (covers ? coverIds : portraitIds).forEach(function(id, i){
    var group = covers ? 'cover' : femaleIds.includes(id) ? 'female' : 'male';
    var label = artCatalog[group][id];
    if(!covers && (i===0 || i===femaleIds.length)){
      var heading = document.createElement('span');
      heading.className = 'portrait-heading';
      heading.textContent = i===0 ? '女角色' : '男角色';
      row = document.createElement('div');
      row.className = 'portrait-row';
      row.setAttribute('role','group');
      row.setAttribute('aria-label',heading.textContent);
      row.style.setProperty('--portraits',Object.keys(artCatalog[group]).length);
      items.append(heading,row);
    }
    var button = document.createElement('button');
    button.type = 'button';
    button.title = label;
    button.setAttribute('aria-label',label);
    button.dataset.art = id;
    button.dataset.idx = i;
    button.innerHTML = avatarHtml({avatar:covers ? worldCover(id) : portraitAvatar(id)});
    if(covers){
      var caption=document.createElement('span');
      caption.textContent=label;
      button.appendChild(caption);
    }
    button.addEventListener('click', function(){ choose(id); });
    row.appendChild(button);
  });
  grid.replaceChildren(items);
}
function markAvatar(grid, draft){
  var selected = displayAvatar(draft).artId;
  grid.querySelectorAll('button').forEach(function(button){
    button.classList.toggle('selected', button.dataset.art === selected);
    button.setAttribute('aria-pressed', String(button.dataset.art === selected));
  });
}
/* 私聊「智能体」头像编辑器（仅群设置弹窗内使用，作用域限定在 agent pane） */
function setDmAvTab(tab){
  var btns = document.querySelectorAll('[data-pane="agent"] #dmAvTabs button');
  for(var i=0;i<btns.length;i++) btns[i].classList.toggle('active', btns[i].dataset.tab === tab);
  var panes = document.querySelectorAll('[data-pane="agent"] .avatar-editor .tabpane');
  for(var j=0;j<panes.length;j++) panes[j].classList.toggle('hidden', panes[j].dataset.pane !== tab);
}
function selectDmEmoji(id){
  dmAvatarDraft = portraitAvatar(id);
  updateDmPreview();
}

function updateDmPreview(){
  markAvatar($('dmEmojiGrid'), dmAvatarDraft);
  $('dmAvPreview').innerHTML = avatarHtml({ avatar:dmAvatarDraft, name:'' });
}
/* --- 危险操作：小窗口 5 秒确认 --- */
function updateGsClearInfo(){
  var cv = current();
  $('gsClearInfo').textContent = cv ? ('共 '+cv.history.length+' 条消息') : '';
}
function resetConfirm(){
  if(cmTimer){ clearInterval(cmTimer); cmTimer = null; }
  cmAction = null;
  var yes = $('cmYes');
  yes.disabled = true;
  yes.textContent = '确认（'+CLEAR_WAIT+'s）';
  $('confirmModal').classList.add('hidden');
}
function openConfirm(title, desc, action, instant){
  $('cmTitle').textContent = title;
  $('cmDesc').textContent = desc;
  cmAction = action;
  $('confirmModal').classList.remove('hidden');
  var yes = $('cmYes');
  if(cmTimer){ clearInterval(cmTimer); cmTimer = null; }
  if(instant){   // 轻量删除（关键词 / 便签）：不等待，直接可点
    yes.disabled = false;
    yes.textContent = '确认';
    return;
  }
  yes.disabled = true;
  yes.textContent = '确认（'+CLEAR_WAIT+'s）';
  var left = CLEAR_WAIT;
  cmTimer = setInterval(function(){
    left--;
    if(left <= 0){
      clearInterval(cmTimer); cmTimer = null;
      yes.disabled = false;
      yes.textContent = '确认';
    } else {
      yes.textContent = '确认（'+left+'s）';
    }
  }, 1000);
}
$('cmCancel').addEventListener('click', resetConfirm);
$('cmYes').addEventListener('click', function(){
  if(!cmAction) return;
  var act = cmAction;
  resetConfirm();
  act();
});
$('gsClearRec').addEventListener('click', function(){
  var cv = current();
  if(!cv || !cv.history.length){ showToast('本会话还没有对话记录。'); return; }
  openConfirm('清空记录', '确定清空「'+cv.name+'」的全部对话记录吗？清空后不可恢复。', function(){
    reviseHistory(cv,0,cv.history.splice(0));
    cv.lastActiveAt = Date.now();
    save(); renderConvList(); renderMsgs();
    updateGsClearInfo();
    addNote('本'+kindLabel(cv)+'对话记录已清空。');
  });
});
$('gsDelConv').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  openConfirm('删除'+kindLabel(cv), '确定删除「'+cv.name+'」这个'+kindLabel(cv)+'吗？其中的全部对话记录也会一并移出列表；删除后会放进主页侧边栏的「垃圾桶」，随时可以整份恢复。', function(){
    deleteConv(cv.id);
  });
});
/* ---------- 记忆转移（导出 / 载入） ---------- */
function exportBackup(){
  var cv = current();
  if(!cv) return;
  try{
    var data = core('backup',{conv:cv,now:new Date().toISOString()});
    var fname = Array.from(safeFileName(cv.name || '群聊')).slice(0,20).join('');
    saveExport('梦语-记忆-' + fname + '.json', JSON.stringify(data), 'application/json', cv);
  }catch(e){ $('gsTransferMsg').textContent = '生成备份失败，未保存文件。'; }
}
function importBackup(file){
  var reader = new FileReader();
  reader.onload = function(){
    var data, conv;
    try{
      data = JSON.parse(reader.result);
      if(!data || data.__mengyu_backup__ !== true || !data.conv) throw new Error('文件格式不正确，不是「梦语」的记忆转移备份文件。');
      conv = readConversation(data.conv,true);
    }catch(e){
      alert('载入失败：' + e.message);
      return;
    }
    stopAll();
    convs.push(conv);
    activeId = conv.id;
    save(); renderConvList(); renderMsgs(); renderChips(); renderChatHeader();
    addNote('已从备份载入会话「' + conv.name + '」，共 ' + conv.history.length + ' 条记录。可在「API」里选择本机模型。');
  };
  reader.onerror = function(){ alert('读取文件失败。'); };
  reader.readAsText(file);
}
$('gsExport').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  if(cv.chars.length < 1 && !cv.history.length){ showToast('本会话还没有任何内容可导出。'); return; }
  exportBackup();
});

/* ---------- 角色卡 / 世界书 库 ---------- */
function getCard(id){ for(var i=0;i<cards.length;i++){ if(cards[i].id===id) return cards[i]; } return null; }
function getWorld(id){ for(var i=0;i<worlds.length;i++){ if(worlds[i].id===id) return worlds[i]; } return null; }
function showPanelView(v){
  if(panelView === 'settings' && v !== 'settings'){
    resetSettingsPanel($('settingsView'));
    applyTheme(settings.theme);
    $('stKey').value = '';
    profileDrafts=[];
    resetVisionTest();
  }
  panelView = v;
  $('settingsView').classList.toggle('hidden',v!=='settings');
  $('btnSettings').classList.toggle('on',v==='settings');
  $('convView').classList.toggle('hidden', v!=='conv');
  $('cardView').classList.toggle('hidden', v!=='cards');
  $('worldView').classList.toggle('hidden', v!=='worlds');
  $('tavernView').classList.toggle('hidden', v!=='tavern');
  $('docsView').classList.toggle('hidden', v!=='docs');
  document.body.classList.toggle('reading',v==='docs');
  document.body.classList.toggle('collection',v==='settings' || v==='cards' || v==='worlds' || v==='tavern');
  toggleDocsNav(false);
  $('trashView').classList.toggle('hidden', v!=='trash');
  $('aboutView').classList.toggle('hidden', v!=='about');
  $('logView').classList.toggle('hidden', v!=='log');
  $('btnConvs').classList.toggle('on', v==='conv');
  $('btnCards').classList.toggle('on', v==='cards');
  $('btnWorlds').classList.toggle('on', v==='worlds');
  $('btnTavern').classList.toggle('on', v==='tavern');
  $('btnDocs').classList.toggle('on', v==='docs');
  $('btnTrash').classList.toggle('on', v==='trash');
  $('btnAbout').classList.toggle('on', v==='about' || v==='log');
  if(v==='cards') renderCardPanel();
  if(v==='worlds') renderWorldPanel();
  if(v==='tavern') renderTavern();
  if(v==='docs') showDocs();
  if(v==='trash') renderTrash();
}
function enterMobilePanel(){ if(window.innerWidth <= 780) document.body.classList.remove('chat-open'); }
$('btnConvs').addEventListener('click', function(){ enterMobilePanel(); showPanelView('conv'); });
$('btnTavern').addEventListener('click', function(){ enterMobilePanel(); showPanelView('tavern'); });
$('btnBackTavern').addEventListener('click', function(){ showPanelView('conv'); });
function openMeetModal(kind){
  if(kind === 'card'){
    $('mcName').value = ''; $('mcGender').value = ''; $('mcPersona').value = '';
    $('meetCardModal').classList.remove('hidden');
  } else {
    $('mwName').value = ''; $('mwType').value = ''; $('mwDesc').value = '';
    $('meetWorldModal').classList.remove('hidden');
  }
}
function closeMeetModal(kind){ $(kind === 'card' ? 'meetCardModal' : 'meetWorldModal').classList.add('hidden'); }
function meetGuard(){ if(meetBusy) return false; if(missingKey({})){ showToast('还没有配置 API Key：请先在 ⚙ 全局设置「API Key」里填写。'); return false; } return true; }
$('btnMeetCard').addEventListener('click', function(){ openMeetModal('card'); });
$('btnMeetWorld').addEventListener('click', function(){ openMeetModal('world'); });
$('meetCardCancel').addEventListener('click', function(){ closeMeetModal('card'); });
$('meetWorldCancel').addEventListener('click', function(){ closeMeetModal('world'); });
$('meetCardGo').addEventListener('click', function(){
  if(!meetGuard()) return;
  var info = { name:$('mcName').value, gender:$('mcGender').value, persona:$('mcPersona').value };
  closeMeetModal('card');
  runTavern('card', null, info);
});
$('meetWorldGo').addEventListener('click', function(){
  if(!meetGuard()) return;
  var info = { name:$('mwName').value, type:$('mwType').value, desc:$('mwDesc').value };
  closeMeetModal('world');
  runTavern('world', null, info);
});
$('btnDeriveWorld').addEventListener('click', function(){
  var c = getCard(Number($('tavernCardPick').value));
  if(!c){ showToast('请先选择一张角色卡'); return; }
  runTavern('deriveWorld', c);
});
$('btnDeriveCard').addEventListener('click', function(){
  var w = getWorld(Number($('tavernWorldPick').value));
  if(!w){ showToast('请先选择一本世界书'); return; }
  runTavern('deriveCard', w);
});
$('btnDocs').addEventListener('click', function(){ enterMobilePanel(); showPanelView('docs'); });
$('btnCards').addEventListener('click', function(){ enterMobilePanel(); showPanelView('cards'); });
$('btnWorlds').addEventListener('click', function(){ enterMobilePanel(); showPanelView('worlds'); });
$('btnAbout').addEventListener('click', function(){ enterMobilePanel(); showPanelView('about'); });
document.querySelector('.rail-logo').addEventListener('click', function(){ enterMobilePanel(); showPanelView('conv'); });
$('btnBackPanel').addEventListener('click', function(){ showPanelView('conv'); });
$('btnBackWorld').addEventListener('click', function(){ showPanelView('conv'); });
$('btnBackAbout').addEventListener('click', function(){ showPanelView('conv'); });
/* 关于面板的链接：点击先弹小窗确认，取消就不跳转 */
var QQ_GROUP_URL = 'https://qm.qq.com/q/JY41MrDQQy';
var linkDraft = null;
function openLinkConfirm(url, desc, after){
  linkDraft = { url:url, after:after || null };
  $('linkDesc').textContent = desc;
  $('linkModal').classList.remove('hidden');
}
function closeLinkConfirm(){ $('linkModal').classList.add('hidden'); linkDraft = null; }
$('linkCancel').addEventListener('click', closeLinkConfirm);
$('linkGo').addEventListener('click', function(){
  if(!linkDraft) return;
  var d = linkDraft;
  closeLinkConfirm();
  if(d.after) d.after();
  window.open(d.url, '_blank');
});
$('aboutGithub').addEventListener('click', function(){
  openLinkConfirm('https://github.com/mingyuezai0/Dreamchat', '将在新窗口打开「梦语」的开源仓库（GitHub）。');
});
$('aboutBili').addEventListener('click', function(){
  openLinkConfirm('https://space.bilibili.com/498726578', '将在新窗口打开作者的哔哩哔哩主页。');
});
$('aboutQQ').addEventListener('click', function(){
  openLinkConfirm(QQ_GROUP_URL, '将在新窗口打开「梦语」的 QQ 群，可在群里反馈问题、提建议。');
});
$('aboutSite').addEventListener('click', function(){ showToast('官方网站暂未开放，敬请期待'); });
function renderClList(){
  var box = $('clList');
  if(!box) return;
  box.innerHTML = '';
  CHANGELOG.forEach(function(e){
    var row = document.createElement('button');
    row.type = 'button';
    row.className = 'cl-row';
    row.innerHTML = '<b class="cl-ver">v' + e.v + '</b><span class="cl-tt">' + e.title + '</span><span class="cl-arr">›</span>';
    row.addEventListener('click', function(){ showLogView(e.v); });
    box.appendChild(row);
  });
}
function showLogView(v){
  var box = $('logDetail');
  box.innerHTML = '';
  CHANGELOG.forEach(function(e){
    if(v && e.v !== v) return;
    var ul = e.items.map(function(it){
      // 以 # 开头的是分类小标题（CHANGELOG 统一按「新增 / 修复 / 优化」三类书写）
      if(it.charAt(0) === '#') return '<li class="cl-cat">' + it.slice(1) + '</li>';
      return '<li>' + it + '</li>';
    }).join('');
    box.insertAdjacentHTML('beforeend', '<div class="cl-item"><div class="cl-head"><b>v' + e.v + '</b><span class="cl-date">' + e.date + '</span></div><ul>' + ul + '</ul></div>');
  });
  showPanelView('log');
}
$('btnBackLog').addEventListener('click', function(){ showPanelView('about'); });
$('btnAddCard').addEventListener('click', function(){ openLibEdit('card', null); });
$('btnAddWorld').addEventListener('click', function(){ openLibEdit('world', null); });
$('btnImportCard').addEventListener('click', function(){ $('cardImportModal').classList.remove('hidden'); });
$('btnCardImportText').addEventListener('click', function(){ $('cardImportModal').classList.add('hidden'); $('importCardTextFile').click(); });
$('btnCardImportJson').addEventListener('click', function(){ $('cardImportModal').classList.add('hidden'); $('importCardFile').click(); });
$('btnCardImportCancel').addEventListener('click', function(){ $('cardImportModal').classList.add('hidden'); });
$('btnImportWorld').addEventListener('click', function(){ $('worldImportModal').classList.remove('hidden'); });
$('btnWorldImportText').addEventListener('click', function(){ $('worldImportModal').classList.add('hidden'); $('importWorldTextFile').click(); });
$('btnWorldImportJson').addEventListener('click', function(){ $('worldImportModal').classList.add('hidden'); $('importWorldFile').click(); });
$('btnWorldImportCancel').addEventListener('click', function(){ $('worldImportModal').classList.add('hidden'); });
$('importCardFile').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importLibFile(f,'card'); this.value=''; });
$('importCardTextFile').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importCardText(f); this.value=''; });
$('importWorldFile').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importLibFile(f,'world'); this.value=''; });
$('importWorldTextFile').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importWorldText(f); this.value=''; });
$('btnCardImportPng').addEventListener('click', function(){ $('cardImportModal').classList.add('hidden'); $('importCardPng').click(); });
$('btnWorldImportPng').addEventListener('click', function(){ $('worldImportModal').classList.add('hidden'); $('importWorldPng').click(); });
$('importCardPng').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importLibPng(f,'card'); this.value=''; });
$('importWorldPng').addEventListener('change', function(){ var f=this.files&&this.files[0]; if(f) importLibPng(f,'world'); this.value=''; });

/* 导入酒馆 png：读出图里嵌的卡片数据，并把 png 本身裁成头像 */
function importLibPng(file, want){
  if(!file) return;
  if(!/\.png$/i.test(file.name || '')){ showToast('请选择 .png 文件。'); return; }
  var reader = new FileReader();
  reader.onload = function(){
    var u8;
    try{ u8 = new Uint8Array(reader.result); }catch(e){ showToast('读取失败。'); return; }
    var info = pngReadChunks(u8);
    if(!info){ showToast('这不是有效的 png 图片。'); return; }
    var json = pngEmbeddedJson(info);
    if(!json){ showToast('这张 png 里没有找到酒馆的卡片数据，只有图片本身。'); return; }
    var parsed = want === 'world' ? stToWorld(json) : stToCard(json);
    if(!parsed && want === 'card') parsed = stToCard(json);
    if(!parsed) parsed = stToWorld(json);
    if(!parsed){
      showToast('这张 png 里的数据既不是角色卡也不是世界书。');
      return;
    }
    var isWorld = !!(parsed.world !== undefined);
    pngBytesToAvatar(u8, function(av){
      var avatar = av ? { mode:'upload', value:av } : isWorld ? worldCover() : defaultAvatar();
      if(isWorld){
        var w = { id:seq++, name:parsed.name, avatar:avatar, world:parsed.world || '',
          keywords:(parsed.keywords || []).map(function(k){ return { id:seq++, key:k.key, detail:k.detail || '' }; }) };
        worlds.push(w); save(); renderWorldPanel();
        addNote('已从酒馆 png 导入世界书「' + w.name + '」，共 ' + w.keywords.length + ' 个关键词。' + (av ? '已用原图作为封面。' : '已使用默认封面。'));
      } else {
        var c = { id:seq++, name:parsed.name, avatar:avatar, persona:parsed.persona || '', memory:'',
          firstMes:parsed.firstMes || '',
          keywords:(parsed.keywords || []).map(function(k){ return { id:seq++, key:k.key, detail:k.detail || '' }; }) };
        cards.push(c); save(); renderCardPanel();
        addNote('已从酒馆 png 导入角色卡「' + c.name + '」，头像用了图片本身' + (c.firstMes ? '，还带上了开场白' : '') + '。');
      }
      showPanelView(isWorld ? 'worlds' : 'cards');
      showToast('导入成功。');
    });
  };
  reader.onerror = function(){ showToast('读取文件失败'); };
  reader.readAsArrayBuffer(file);
}

function renderLibrary(kind,items){
  var cardsMode = kind === 'card';
  var grid = cardsMode ? $('cardGrid') : $('worldGrid');
  var term = (cardsMode ? $('cardFilter') : $('worldFilter')).value.trim().toLowerCase();
  var fragment = document.createDocumentFragment();
  items.forEach(function(item){
    var desc = (cardsMode ? item.persona : item.world) || '';
    if(term && !(item.name+' '+desc).toLowerCase().includes(term)) return;
    var t = document.createElement('div');
    t.className = 'lib-card'; t.dataset.id = item.id;
    t.innerHTML = '<div class="lib-thumb">'+avatarHtml(item)+'</div>' +
      '<div class="lib-info"><div class="lib-name">'+esc(item.name)+'</div><p>'+esc(desc.slice(0,160) || (cardsMode?'未填写人设':'未填写世界观'))+'</p></div>' +
      '<div class="lib-actions"><button class="lib-act" data-act="export" title="导出">'+lineIcon('M12 15V3m-5 5 5-5 5 5M3 14v6h18v-6')+'</button>' +
      '<button class="lib-act danger" data-act="del" title="删除">'+ICON_TRASH+'</button></div>';
    fragment.appendChild(t);
  });
  (cardsMode ? $('cardTotal') : $('worldTotal')).textContent = (term ? fragment.childElementCount+' / ' : '') + items.length;
  if(!fragment.childElementCount){
    var empty = document.createElement('div'); empty.className = 'lib-empty';
    empty.innerHTML = $(cardsMode ? 'btnCards' : 'btnWorlds').querySelector('svg').outerHTML;
    empty.append(term ? '没有匹配的资料' : (cardsMode ? '还没有角色卡' : '还没有世界书')+'，可以创建或导入');
    fragment.appendChild(empty);
  }
  grid.replaceChildren(fragment);
}
function renderCardPanel(){ renderLibrary('card',cards); }
function renderWorldPanel(){ renderLibrary('world',worlds); }
$('cardFilter').addEventListener('input',renderCardPanel);
$('worldFilter').addEventListener('input',renderWorldPanel);
/* ---------- 酒馆：结识新角色（AI 一键生成角色卡 + 世界书，直接存入库） ---------- */
var meetBusy = false, lastMeet = null;
var TAVERN_BTN_IDS = ['btnMeetCard','btnMeetWorld','btnDeriveWorld','btnDeriveCard'];
$('innFaces').innerHTML = ['f01','m05','f06'].map(function(id){ return '<span class="av-svg">'+avatarHtml({avatar:portraitAvatar(id)})+'</span>'; }).join('');
$('innBooks').innerHTML = coverIds.map(function(id){ return '<i>'+avatarHtml({avatar:worldCover(id)})+'</i>'; }).join('');
function renderTavern(){
  var h = $('tavernHint');
  h.replaceChildren();
  if(missingKey({})){
    var configure = document.createElement('button');
    configure.textContent = '配置 API Key →';
    configure.addEventListener('click',openSettings);
    h.append('酒馆使用全局模型。',configure);
  }
  renderTavernPicks();
  if(lastMeet){
    var group = lastMeet.cards.map(getCard).filter(Boolean);
    var book = getWorld(lastMeet.world);
    if(group.length || book) renderTavernResult(group,book);
    else { lastMeet = null; $('tavernResult').classList.add('hidden'); }
  }
}
var innTrigger = null;
function setInnPick(button,item,empty){
  var label=document.createElement('span');
  label.textContent=item ? item.name : empty;
  button.replaceChildren(label);
  button.value=item ? String(item.id) : '';
  button.disabled=!item;
}
function renderTavernPicks(){
  function fill(button,items,empty){
    var picked=items.find(function(item){return String(item.id)===button.value;});
    setInnPick(button,picked || items[0],empty);
  }
  fill($('tavernCardPick'),cards,'暂无角色卡');
  fill($('tavernWorldPick'),worlds,'暂无世界书');
  tavernBtnState();
}
function renderInnOptions(){
  var box=$('innOptions'), query=$('innSearch').value.trim().toLowerCase();
  var items=innTrigger===$('tavernCardPick') ? cards : worlds;
  box.replaceChildren();
  items.forEach(function(item){
    if(!String(item.name || '').toLowerCase().includes(query)) return;
    var row=document.createElement('button');
    row.className='inn-option';
    row.setAttribute('aria-pressed',String(innTrigger.value===String(item.id)));
    row.innerHTML='<span class="char-avatar">'+avatarHtml(item)+'</span><span class="inn-name"></span>';
    row.lastElementChild.textContent=item.name;
    row.addEventListener('click',function(){setInnPick(innTrigger,item); closeInnPicker();});
    box.appendChild(row);
  });
  if(!box.children.length) box.innerHTML='<div class="lib-empty">没有匹配的资料</div>';
  box.scrollTop=0;
}
function openInnPicker(button){
  innTrigger=button;
  var type=button===$('tavernCardPick') ? '角色卡' : '世界书';
  $('innTitle').textContent='选择'+type;
  $('innSearch').placeholder='搜索'+type+'名称';
  $('innSearch').value='';
  $('innPicker').classList.remove('hidden');
  renderInnOptions();
  var active=$('innOptions').querySelector('[aria-pressed=true]');
  (active || $('innClose')).focus();
}
function closeInnPicker(){
  $('innPicker').classList.add('hidden');
  if(innTrigger) innTrigger.focus();
  innTrigger=null;
  $('innOptions').replaceChildren();
}
$('tavernCardPick').addEventListener('click',function(){openInnPicker(this);});
$('tavernWorldPick').addEventListener('click',function(){openInnPicker(this);});
$('innClose').addEventListener('click',closeInnPicker);
$('innSearch').addEventListener('input',renderInnOptions);
$('innPicker').addEventListener('keydown',function(e){
  if(e.key==='Escape'){e.preventDefault();closeInnPicker();return;}
  var choices=Array.from($('innOptions').querySelectorAll('button'));
  var pos=choices.indexOf(document.activeElement);
  if(e.key==='Tab'){
    var last=choices[choices.length-1] || $('innSearch');
    if(e.shiftKey && e.target===$('innClose')){e.preventDefault();last.focus();}
    else if(!e.shiftKey && e.target===last){e.preventDefault();$('innClose').focus();}
  }
  if(!choices.length) return;
  if(e.key==='Enter' && e.target===$('innSearch')){e.preventDefault();choices[0].click();}
  if(e.key==='ArrowDown' || e.key==='ArrowUp'){
    e.preventDefault();
    var next=e.key==='ArrowDown' ? (pos+1)%choices.length : (pos<=0?choices.length:pos)-1;
    choices[next].focus();
  }
});
function tavernBtnState(){
  $('btnMeetCard').disabled = meetBusy;
  $('btnMeetWorld').disabled = meetBusy;
  $('btnDeriveWorld').disabled = meetBusy || !cards.length;
  $('btnDeriveCard').disabled = meetBusy || !worlds.length;
  $('deriveCount').disabled = meetBusy || !worlds.length;
}
function runTavern(mode, base, info){
  if(meetBusy) return;
  if(missingKey({})){ showToast('还没有配置 API Key：请先在 ⚙ 全局设置「API Key」里填写。'); return; }
  meetBusy = true;
  var count=mode==='deriveCard' ? Number($('deriveCount').value) || 1 : 1;
  $('deriveCount').disabled = true;
  var btn = $('btnMeetCard');
  if(mode === 'world') btn = $('btnMeetWorld');
  if(mode === 'deriveWorld') btn = $('btnDeriveWorld');
  if(mode === 'deriveCard') btn = $('btnDeriveCard');
  var oldTexts = {};
  TAVERN_BTN_IDS.forEach(function(id){ var b = $(id); oldTexts[id] = b.innerHTML; b.disabled = true; });
  btn.innerHTML = '正在生成…';
  var usedNames = [];
  cards.forEach(function(c){ if(c.name && usedNames.indexOf(c.name) === -1) usedNames.push(c.name); });
  var isCard = (mode === 'card' || mode === 'deriveCard');
  var sys = '你是「梦语」的酒馆老板，负责为客人创作 AI 角色卡与世界书。';
  var instr;
  if(isCard){
    var hint = '';
    if(mode === 'card' && info){
      var cn = (info.name || '').trim(), cg = (info.gender || '').trim(), cp = (info.persona || '').trim();
      if(cn || cg || cp) hint = '客人想结识这样一位角色：' + (cn ? '姓名「' + cn + '」' : '') + (cg ? '性别「' + cg + '」' : '') + (cp ? '大致人设「' + cp + '」' : '') + '。请尽量贴合客人的构想：填了姓名就必须沿用这个名字，不要另起名；没填的部分由你自由发挥。\n\n';
    }
    instr = hint + (count>1 ? '请一起创作 '+count+' 位身份、性格和目标各异的 AI 角色。让他们的关系相互呼应，遵守同一世界的规则' : '请创作一位全新的、有魅力的 AI 角色') + (mode === 'deriveCard' ? '，其设定要与提供的世界书高度配套、契合' : '') + '。要求：\n' +
      '1. 角色名 2-8 个字' + (mode === 'card' && info && (info.name || '').trim() ? '（按上面客人填的姓名来）' : '，不要与已有名字重复（已有：' + (usedNames.length ? usedNames.join('、') : '无') + '）') + '。\n' +
      '2. 人设 1-2 句话，说清楚性格与身份背景。\n' +
      '3. 给出 1-3 个与该角色相关、容易随剧情发展而变化的关键词（关键词不限于性格：可以是身份、目标，也可以是某个时间、地点、物品、人物、事件、关系等，词长不限，不必是四个字），每个关键词配一句详情（例如关键词「杀父之仇」，详情可以是「父亲被杀，誓要手刃仇人」）。\n' +
      (mode === 'deriveCard' ? '4. 参考的已有世界书：\n书名《' + base.name + '》\n内容：' + base.world + '\n世界关键词：'+(base.keywords || []).map(function(k){return k.key+'：'+k.detail;}).join('；')+'\n请让每位角色在这部世界里成立、有存在感。\n' : '') +
      '只输出一个 JSON 对象，不要任何说明文字，格式为：\n' +
      (count>1 ? '{"chars":[{"name":"角色名","gender":"女、男或未定","persona":"人设","keywords":[{"key":"关键词","detail":"详情"}]}]}。chars 数组必须正好有 '+count+' 项，姓名互不重复。' :
       '{"char":{"name":"角色名","gender":"女、男或未定","persona":"人设","keywords":[{"key":"关键词","detail":"详情"}]}}');
  } else {
    var hint = '';
    if(mode === 'world' && info){
      var wn = (info.name || '').trim(), wt = (info.type || '').trim(), wd = (info.desc || '').trim();
      if(wn || wt || wd) hint = '客人想收集这样一部世界书：' + (wn ? '世界名「' + wn + '」' : '') + (wt ? '类型「' + wt + '」' : '') + (wd ? '大致世界观「' + wd + '」' : '') + '。请尽量贴合客人的构想：填了世界名就必须沿用这个名字，不要另起名；没填的部分由你自由发挥。\n\n';
    }
    instr = hint + '请创作一部全新的、有氛围的世界书' + (mode === 'deriveWorld' ? '，其设定要与提供的角色卡高度配套、契合' : '') + '。要求：\n' +
      '1. 书名 2-10 个字' + (mode === 'world' && info && (info.name || '').trim() ? '（按上面客人填的世界名来）' : '，不要与已有书名重复') + '。\n' +
      '2. 内容 2-4 句描述该世界的环境、势力与氛围。\n' +
      '3. 给出 1-3 个与该世界相关、容易随剧情发展而变化的关键词（关键词不限于设定词：也可以是这个世界里某个重要的时间、地点、物品、人物、事件、势力、关系等，词长不限，不必是四个字），每个关键词配一句详情。\n' +
      (mode === 'deriveWorld' ? '4. 参考的已有角色卡：\n角色名「' + base.name + '」\n人设：' + base.persona + '\n请让这部世界能容纳这个角色、适合 TA 的故事。\n' : '') +
      '只输出一个 JSON 对象，不要任何说明文字，格式为：\n' +
      '{"world":{"name":"书名","world":"世界观描述","keywords":[{"key":"关键词","detail":"详情"}]}}';
  }
  var msgs = [{ role:'system', content:sys }, { role:'user', content:instr }];
  var body = { model: groupModel({}), messages:msgs, stream:false, temperature:0.9, max_tokens:(isCard ? 600*count : 800) };
  if(isDeepseek({})) body.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey({});
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  fetch(apiUrl({}), { method:'POST', headers:hd, body:JSON.stringify(body) })
    .then(function(r){
      if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
      return r.json();
    })
    .then(function(j){
      var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
      var data=JSON.parse(content.trim().replace(/^```(?:json)?\s*|\s*```$/gi,''));
      var objects=count>1 ? (Array.isArray(data)?data:data.chars) : [isCard ? data.char : data.world];
      var batch=[], world=null, names=new Set();
      if(!Array.isArray(objects) || objects.length!==count) throw Error('incomplete');
      objects.forEach(function(obj,index){
        if(!obj || typeof obj.name!=='string' || !obj.name.trim()) throw Error('incomplete');
        var name=((info && info.name || '').trim() || obj.name.trim()).slice(0,20);
        if(names.has(name) || (count>1 && (usedNames.includes(name) || typeof obj.persona!=='string' || !obj.persona.trim()))) throw Error('incomplete');
        names.add(name);
        var kw=[];
        (Array.isArray(obj.keywords) ? obj.keywords : []).forEach(function(k){
          if(k && typeof k.key==='string' && k.key.trim()) kw.push({id:seq++,key:k.key,detail:typeof k.detail==='string'?k.detail:''});
        });
        if(isCard){
          var gender=String(info && info.gender || obj.gender || '').trim();
          var portraits=/^(男|male)/i.test(gender) ? maleIds : /^(女|female)/i.test(gender) ? femaleIds : index%2 ? maleIds : femaleIds;
          batch.push({id:seq++, name:name, avatar:portraitAvatar(portraits[(cards.length+index)%portraits.length]),
            persona:String(obj.persona || '').trim().slice(0,500), firstMes:String(obj.firstMes || '').trim().slice(0,2000),
            memory:'',keywords:kw});
        }else{
          world={id:seq++,name:name,avatar:worldCover(),world:String(obj.world || '').trim().slice(0,800),keywords:kw};
        }
      });
      // Validate the complete cast before committing any of it.
      var collection=isCard ? cards : worlds, storeKey=isCard ? 'cards' : 'worlds';
      var start=collection.length;
      if(isCard) cards.push.apply(cards,batch); else worlds.push(world);
      save([storeKey]);
      if(blockedKeys[storeKey] || _lsCache[storeKey]!==JSON.stringify(collection)){
        collection.length=start; throw Error('storage');
      }
      renderCardPanel(); renderWorldPanel();
      lastMeet={cards:batch.map(function(c){return c.id;}),world:world && world.id};
      renderTavernResult(batch,world);
      renderTavernPicks();
      if(panelView === 'tavern' && $('tavernResult').scrollIntoView) $('tavernResult').scrollIntoView({block:'nearest'});
      showToast(isCard ? '已存入 '+batch.length+' 张角色卡' : '收集成功：世界书《'+world.name+'》');
    })
    .catch(function(err){
      showToast(err.message==='storage'?'存储空间不足，未写入资料库。':err.message==='incomplete'?'生成内容缺失或重名，本次未保存，请重试。':'生成失败，请稍后再试');
    })
    .then(function(){
      meetBusy = false;
      tavernBtnState();
      TAVERN_BTN_IDS.forEach(function(id){ $(id).innerHTML = oldTexts[id]; });
    });
}
function renderTavernResult(batch, world){
  var box=$('tavernResult');
  box.classList.remove('hidden');
  var html='<h2>已存入'+(world ? '世界书库' : '角色卡库 · '+batch.length+' 张')+'</h2>';
  (world ? [world] : batch).forEach(function(item){
    html += '<button type="button" class="lib-card" data-id="'+item.id+'">'+
      '<span class="lib-thumb">'+avatarHtml(item)+'</span>'+
      '<span class="tavern-item-body"><span class="lib-name">'+esc(item.name)+'</span>'+
      '<span class="hint-text">'+esc(item.persona || item.world || '')+'</span>'+
      (item.keywords && item.keywords.length ? '<span class="hint-text">关键词：'+esc(item.keywords.map(function(k){return k.key;}).join('、'))+'</span>' : '')+
      '</span></button>';
  });
  box.innerHTML=html;
}
$('tavernResult').addEventListener('click',function(e){
  var b=e.target.closest('.lib-card');
  if(!lastMeet || !b) return;
  openLibEdit(lastMeet.world ? 'world' : 'card',Number(b.dataset.id));
});
function wireGrid(id, kind){
  $(id).addEventListener('click', function(e){
    var actBtn = e.target.closest('[data-act]');
    var tile = e.target.closest('.lib-card');
    if(!tile) return;
    var itemId = Number(tile.dataset.id);
    if(actBtn){
      if(actBtn.dataset.act === 'export'){
        var exItem = kind==='card' ? getCard(itemId) : getWorld(itemId);
        if(exItem) openExportModal(kind, exItem);
      } else if(actBtn.dataset.act === 'del'){
        var delItem = kind==='card' ? getCard(itemId) : getWorld(itemId);
        var nm = (delItem||{}).name || '';
        openConfirm('删除' + (kind==='card'?'角色卡':'世界书'),
          '确定删除' + (kind==='card'?'角色卡':'世界书') + '「' + nm + '」吗？删除后会放进主页侧边栏的「垃圾桶」，随时可以恢复。',
          function(){
            if(kind==='card'){
              pushTrash('card', getCard(itemId));   // 先存进垃圾桶再删，可恢复
              cards = cards.filter(function(x){ return x.id!==itemId; }); renderCardPanel();
            } else {
              pushTrash('world', getWorld(itemId));
              worlds = worlds.filter(function(x){ return x.id!==itemId; }); renderWorldPanel();
            }
            save();
            showToast('已删除「' + nm + '」，可在垃圾桶里恢复。');
          }, true);
      }
      return;
    }
    openLibEdit(kind, itemId);
  });
}
wireGrid('cardGrid', 'card');
wireGrid('worldGrid', 'world');

function toggleDocsNav(show){
  $('docsMenu').setAttribute('aria-expanded', String(show));
  $('docsView').classList.toggle('menu-open',show);
}
function openGuide(index){
  var page = guidePages[index];
  var article = $('docsArticle');
  var nav = $('docsNav');
  toggleDocsNav(false);
  nav.querySelectorAll('button').forEach(function(b,i){ b.setAttribute('aria-current', i === index ? 'page' : 'false'); });
  article.innerHTML = '<div class="docs-path">'+esc(page.group)+'　/　'+esc(page.title)+'</div>' +
    '<h1>'+esc(page.title)+'</h1><p class="docs-lead">'+esc(page.intro)+'</p>';
  var toc = $('docsToc');
  toc.innerHTML = '<strong>本页目录</strong>';
  var heads = [];
  page.sections.forEach(function(section){
    var h = document.createElement('h2');
    h.textContent = section[0];
    article.append(h);
    heads.push(h);
    section.slice(1).forEach(function(text){
      var p = document.createElement('p');
      p.textContent = text;
      article.append(p);
    });
    var button = document.createElement('button');
    button.textContent = section[0];
    button.addEventListener('click', function(){ article.scrollTop = h.offsetTop - 22; });
    toc.append(button);
  });
  var links = document.createElement('footer');
  [index-1,index+1].forEach(function(i){
    if(!guidePages[i]) return;
    var link = document.createElement('button');
    link.className = i > index ? 'next-page' : '';
    link.textContent = i > index ? guidePages[i].title+' →' : '← '+guidePages[i].title;
    link.addEventListener('click', function(){ openGuide(i); });
    links.append(link);
  });
  article.append(links);
  article.scrollTop = 0;
  var tocLinks = toc.querySelectorAll('button');
  article.onscroll = function(){
    var active = 0;
    heads.forEach(function(h,i){ if(h.offsetTop <= article.scrollTop + 50) active = i; });
    if(article.scrollTop && article.scrollTop + article.clientHeight >= article.scrollHeight - 2) active = heads.length-1;
    tocLinks.forEach(function(b,i){ b.classList.toggle('active', i === active); });
  };
  article.onscroll();
}
function showDocs(){
  var nav = $('docsNav');
  if(nav.childElementCount) return;
  // 不改写旧存档，保留包括用户编辑过的教程在内的全部便签。
  var notes;
  try{ notes = JSON.parse(localStorage.getItem(LS.board) || '[]'); }catch(e){ notes = []; }
  if(Array.isArray(notes) && notes.length){
    var sections = notes.filter(function(n){ return n && typeof n.text === 'string' && n.text.trim(); }).map(function(n,i){
      return ['便签 '+(i+1), n.text];
    });
    if(sections.length) guidePages.push({group:'归档',title:'旧版便签',intro:'这里保留了原设备上的便签和旧教程，可选中文字复制。',sections:sections});
  }
  var group;
  guidePages.forEach(function(page,index){
    if(group !== page.group){
      group = page.group;
      var heading = document.createElement('strong');
      heading.textContent = group;
      nav.append(heading);
    }
    var link = document.createElement('button');
    link.textContent = page.title;
    link.addEventListener('click',function(){ openGuide(index); });
    nav.append(link);
  });
  openGuide(0);
}
$('docsBack').addEventListener('click',function(){ showPanelView('conv'); });
$('docsMenu').addEventListener('click',function(){ toggleDocsNav(!$('docsView').classList.contains('menu-open')); });

// 普通下载没有写入回执，只能提示用户查看下载列表。
function requestDownload(name, blob){
  var url = URL.createObjectURL(blob);
  var a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  try{ a.click(); }
  finally{
    a.remove();
    setTimeout(function(){ URL.revokeObjectURL(url); }, 5000);
  }
}
var savingExport = false;
async function saveExport(name, data, type, conv){
  function report(message){
    if(conv && current() === conv && !$('groupSettingsModal').classList.contains('hidden')){
      $('gsTransferMsg').textContent = message;
    }else showToast(message);
  }
  if(savingExport){ showToast('请先完成上一次导出。'); return; }
  savingExport = true;
  if(conv){
    $('gsExport').disabled = true;
    report('请选择保存位置，完成前请勿关闭应用。');
  }
  var native = isNativeApp();
  try{
    var savedName;
    if(native){
      var plugins = window.Capacitor.Plugins;
      if(!plugins || !plugins.FileExport || typeof plugins.FileExport.save !== 'function'){
        report('无法打开保存窗口，请先更新安卓版梦语。');
        return;
      }
      var result = await plugins.FileExport.save({name:name, data:type === 'image/png' ? bytesToBase64(data) : data});
      if(result && result.cancelled){ report('已取消导出，未保存文件。'); return; }
      if(!result || result.saved !== true) throw Error('未确认写入，请检查所选文件夹。');
      savedName = result.name;
    }else if(typeof window.showSaveFilePicker === 'function'){
      var handle = await window.showSaveFilePicker({suggestedName:name});
      var stream = await handle.createWritable();
      try{
        await stream.write(new Blob([data], {type:type}));
        await stream.close();
      }catch(e){
        try{ await stream.abort(); }catch(ignored){}
        throw e;
      }
      savedName = handle.name;
    }else{
      requestDownload(name, new Blob([data], {type:type}));
      report('已请求下载「' + name + '」，请在下载列表中确认。');
      return;
    }
    report(savedName ? '已保存到所选位置：' + savedName : '文件已保存到所选位置。');
  }catch(e){
    if(e && e.name === 'AbortError') report('已取消导出，未保存文件。');
    else report('导出失败。' + (native && e && e.message ? e.message : '请检查剩余空间或改选其他文件夹后重试。'));
  }finally{
    savingExport = false;
    if(conv) $('gsExport').disabled = false;
  }
}
function downloadFile(name, obj){
  saveExport(name, JSON.stringify(obj), 'application/json');
}
function exportCard(card){
  downloadFile('梦语-角色卡-' + safeFileName(card.name) + '.json',
    { __mengyu_card__:true, version:1, app:'梦语', card: JSON.parse(JSON.stringify(card)) });
}
function exportWorld(w){
  downloadFile('梦语-世界书-' + safeFileName(w.name) + '.json',
    { __mengyu_world__:true, version:1, app:'梦语', world: JSON.parse(JSON.stringify(w)) });
}
/* ---------- 导出角色卡 / 世界书：先选文件格式（md / markdown / 梦语 json） ---------- */
var exportDraft = null;   // { kind:'card'|'world', item:对象 }
function safeFileName(name){ return String(name||'未命名').replace(/[\\/:*?"<>|]/g,'_'); }
function safeText(s){ return String(s == null ? '' : s).replace(/\r\n?/g, '\n').trim(); }
function kwText(list){
  if(!Array.isArray(list) || !list.length) return '（无）';
  return list.map(function(k){ return '- ' + safeText(k && k.key) + '：' + (safeText(k && k.detail) || '（无详情）'); }).join('\n');
}
/* md / markdown：纯文本，方便阅读编辑与分享；导入时走「AI 整理」路径可还原成角色卡 / 世界书 */
function libMarkdown(kind, item){
  var name = safeText(item.name) || '未命名';
  if(kind === 'card'){
    return '# ' + name + '\n\n' +
      '## 人设\n' + (safeText(item.persona) || '（无）') + '\n\n' +
      '## 关键词\n' + kwText(item.keywords) + '\n';
  }
  return '# ' + name + '\n\n' +
    '## 世界观\n' + (safeText(item.world) || '（无）') + '\n\n' +
    '## 关键词\n' + kwText(item.keywords) + '\n';
}
function downloadText(name, text){
  saveExport(name, text, 'text/plain;charset=utf-8');
}

/* ================= 酒馆 PNG 角色卡 / 世界书（读写都自己实现，不依赖任何库） ================= */
/* --- CRC32 / Adler32 / deflate 存储块 --- */
var _crcTab = null;
function crcTable(){
  if(_crcTab) return _crcTab;
  var t = new Int32Array(256);
  for(var n=0;n<256;n++){
    var c = n;
    for(var k=0;k<8;k++) c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c;
  }
  _crcTab = t;
  return t;
}
function crc32(u8){
  var t = crcTable(), c = -1;
  for(var i=0;i<u8.length;i++) c = t[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}
function adler32(u8){
  var a = 1, b = 0;
  for(var i=0;i<u8.length;i++){ a = (a + u8[i]) % 65521; b = (b + a) % 65521; }
  return ((b << 16) | a) >>> 0;
}
/* 用 deflate 的「存储块」（不压缩）拼一个合法 zlib 流：省掉 zlib 库，体积换简单 */
function deflateStore(u8){
  var blocks = Math.max(1, Math.ceil(u8.length / 65535));
  var out = new Uint8Array(2 + u8.length + blocks * 5 + 4);
  var p = 0;
  out[p++] = 0x78; out[p++] = 0x01;
  var i = 0;
  for(var bi=0; bi<blocks; bi++){
    var n = Math.min(65535, u8.length - i);
    var last = (bi === blocks - 1) ? 1 : 0;
    out[p++] = last;
    out[p++] = n & 0xFF; out[p++] = (n >>> 8) & 0xFF;
    out[p++] = (~n) & 0xFF; out[p++] = ((~n) >>> 8) & 0xFF;
    out.set(u8.subarray(i, i + n), p); p += n;
    i += n;
  }
  var ad = adler32(u8);
  out[p++] = (ad >>> 24) & 0xFF; out[p++] = (ad >>> 16) & 0xFF; out[p++] = (ad >>> 8) & 0xFF; out[p++] = ad & 0xFF;
  return out;
}
function pngChunk(type, data){
  var len = data.length;
  var out = new Uint8Array(12 + len);
  out[0] = (len >>> 24) & 255; out[1] = (len >>> 16) & 255; out[2] = (len >>> 8) & 255; out[3] = len & 255;
  for(var i=0;i<4;i++) out[4+i] = type.charCodeAt(i);
  out.set(data, 8);
  var c = crc32(out.subarray(4, 8 + len));
  out[8+len] = (c >>> 24) & 255; out[9+len] = (c >>> 16) & 255; out[10+len] = (c >>> 8) & 255; out[11+len] = c & 255;
  return out;
}
function latin1Bytes(str){ var s = String(str); var o = new Uint8Array(s.length); for(var i=0;i<s.length;i++) o[i] = s.charCodeAt(i) & 0xFF; return o; }
function latin1Str(u8){ var s = ''; for(var i=0;i<u8.length;i++) s += String.fromCharCode(u8[i]); return s; }
function utf8Bytes(str){ return new TextEncoder().encode(String(str)); }
function utf8Str(u8){ try{ return new TextDecoder().decode(u8); }catch(e){ return latin1Str(u8); } }
function bytesToBase64(u8){
  var s = '', CH = 0x8000;
  for(var i=0;i<u8.length;i+=CH) s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(i+CH, u8.length)));
  return btoa(s);
}
function base64ToBytes(b64){
  var bin = atob(String(b64).replace(/[^A-Za-z0-9+/=]/g, ''));
  var o = new Uint8Array(bin.length);
  for(var i=0;i<bin.length;i++) o[i] = bin.charCodeAt(i);
  return o;
}
/* 组一张 8bit RGB 的 PNG；texts = [{keyword, text}]（写成 tEXt 块，酒馆就是靠这个读卡片数据） */
function pngEncode(w, h, rgba, texts){
  var stride = w * 3 + 1;
  var raw = new Uint8Array(stride * h);
  for(var y=0;y<h;y++){
    var ro = y * stride, io = y * w * 4;
    raw[ro] = 0;   // filter: None
    for(var x=0;x<w;x++){
      raw[ro + 1 + x*3]     = rgba[io + x*4];
      raw[ro + 1 + x*3 + 1] = rgba[io + x*4 + 1];
      raw[ro + 1 + x*3 + 2] = rgba[io + x*4 + 2];
    }
  }
  var ihdr = new Uint8Array(13);
  ihdr[0]=(w>>>24)&255; ihdr[1]=(w>>>16)&255; ihdr[2]=(w>>>8)&255; ihdr[3]=w&255;
  ihdr[4]=(h>>>24)&255; ihdr[5]=(h>>>16)&255; ihdr[6]=(h>>>8)&255; ihdr[7]=h&255;
  ihdr[8]=8; ihdr[9]=2; ihdr[10]=0; ihdr[11]=0; ihdr[12]=0;   // 8 位 / 真彩色 RGB
  var chunks = [pngChunk('IHDR', ihdr)];
  (texts || []).forEach(function(t){
    var kw = latin1Bytes(t.keyword), tx = latin1Bytes(t.text);
    var d = new Uint8Array(kw.length + 1 + tx.length);
    d.set(kw, 0); d[kw.length] = 0; d.set(tx, kw.length + 1);
    chunks.push(pngChunk('tEXt', d));
  });
  chunks.push(pngChunk('IDAT', deflateStore(raw)));
  chunks.push(pngChunk('IEND', new Uint8Array(0)));
  var total = 8 + chunks.reduce(function(a,c){ return a + c.length; }, 0);
  var out = new Uint8Array(total);
  out.set([137,80,78,71,13,10,26,10], 0);
  var p = 8;
  chunks.forEach(function(c){ out.set(c, p); p += c.length; });
  return out;
}
/* 读 PNG 的 tEXt / iTXt 文本块（酒馆把卡片 JSON 以 base64 存在 chara / ccv3 里） */
function pngReadChunks(u8){
  if(!u8 || u8.length < 8) return null;
  var sig = [137,80,78,71,13,10,26,10];
  for(var i=0;i<8;i++){ if(u8[i] !== sig[i]) return null; }
  var out = { texts:{}, width:0, height:0 };
  var p = 8;
  while(p + 12 <= u8.length){
    var len = (((u8[p]<<24)>>>0) + (u8[p+1]<<16) + (u8[p+2]<<8) + u8[p+3]) >>> 0;
    var type = String.fromCharCode(u8[p+4], u8[p+5], u8[p+6], u8[p+7]);
    var d = u8.subarray(p + 8, Math.min(p + 8 + len, u8.length));
    if(type === 'IHDR' && d.length >= 8){
      out.width = ((d[0]<<24)>>>0) + (d[1]<<16) + (d[2]<<8) + d[3];
      out.height = ((d[4]<<24)>>>0) + (d[5]<<16) + (d[6]<<8) + d[7];
    } else if(type === 'tEXt'){
      var z = d.indexOf(0);
      if(z > 0) out.texts[latin1Str(d.subarray(0, z))] = latin1Str(d.subarray(z + 1));
    } else if(type === 'iTXt'){
      var z1 = d.indexOf(0);
      if(z1 > 0){
        var kw = latin1Str(d.subarray(0, z1));
        var compFlag = d[z1 + 1];
        var q = z1 + 3;
        var z2 = d.indexOf(0, q);
        var z3 = d.indexOf(0, z2 + 1);
        out.texts[kw] = (compFlag === 0) ? utf8Str(d.subarray(z3 + 1)) : '';
      }
    }
    if(type === 'IEND') break;
    p += 12 + len;
  }
  return out;
}
function pngEmbeddedJson(info){
  if(!info) return null;
  var keys = ['ccv3', 'chara', 'Chara', 'CHARA', 'character'];
  for(var i=0;i<keys.length;i++){
    var raw = info.texts[keys[i]];
    if(!raw) continue;
    var txt = String(raw).trim();
    // 有的是 base64，有的直接是 JSON（iTXt 里常见）
    if(txt.charAt(0) === '{'){ try{ return JSON.parse(txt); }catch(e){} }
    try{ return JSON.parse(utf8Str(base64ToBytes(txt))); }catch(e){}
  }
  return null;
}
/* --- 我们的角色卡 / 世界书 ←→ 酒馆 v2 卡片 --- */
function cardToST(card){
  var kw = (card.keywords || []).filter(function(k){ return k && k.key; });
  return {
    spec:'chara_card_v2', spec_version:'2.0',
    data:{
      name: card.name || '未命名',
      description: card.persona || '',
      personality:'', scenario:'',
      first_mes: card.firstMes || '',
      mes_example:'', creator_notes:'', system_prompt:'', post_history_instructions:'',
      alternate_greetings:[], character_book:null,
      tags: kw.map(function(k){ return k.key; }),
      creator:'梦语', character_version:'',
      extensions:{ mengyu:{ kind:'card', keywords: kw.map(function(k){ return { key:k.key, detail:k.detail || '' }; }) } }
    }
  };
}
function stToCard(j){
  var d = (j && j.data && typeof j.data === 'object') ? j.data : j;
  if(!d || typeof d !== 'object') return null;
  var name = String(d.name || '').trim().slice(0, 20);
  if(!name) return null;
  var parts = [];
  if(d.description) parts.push(String(d.description).trim());
  if(d.personality) parts.push('性格：' + String(d.personality).trim());
  if(d.scenario) parts.push('场景：' + String(d.scenario).trim());
  var kw = [];
  var ext = d.extensions && d.extensions.mengyu;
  if(ext && Array.isArray(ext.keywords)){
    ext.keywords.forEach(function(k){ if(k && k.key) kw.push({ key:String(k.key).slice(0,40), detail:String(k.detail || '') }); });
  } else if(Array.isArray(d.tags)){
    d.tags.forEach(function(t){ var s = String(t || '').trim(); if(s) kw.push({ key:s.slice(0,40), detail:'' }); });
  }
  return { name:name, persona:parts.join('\n\n').trim(), firstMes:String(d.first_mes || d.first_message || '').trim(), keywords:kw };
}
function worldToST(w){
  return { mengyu_world:true, name:w.name || '未命名', world:w.world || '',
    keywords:(w.keywords || []).filter(function(k){ return k && k.key; }).map(function(k){ return { key:k.key, detail:k.detail || '' }; }) };
}
function stToWorld(j){
  if(!j || typeof j !== 'object') return null;
  if(j.mengyu_world){
    return { name:String(j.name || '未命名').slice(0, 20), world:String(j.world || ''),
      keywords:(Array.isArray(j.keywords) ? j.keywords : []).map(function(k){ return { key:String((k && k.key) || ''), detail:String((k && k.detail) || '') }; }).filter(function(k){ return k.key; }) };
  }
  // 酒馆原生世界书：{ entries: { "0": { keys:[...], content:"…" } } }
  if(j.entries && typeof j.entries === 'object'){
    var body = [], kw = [];
    Object.keys(j.entries).forEach(function(k){
      var e = j.entries[k];
      if(!e) return;
      var content = String(e.content || '').trim();
      if(!content) return;
      var keys = Array.isArray(e.keys) ? e.keys : (e.key ? [e.key] : []);
      keys = keys.map(function(x){ return String(x || '').trim(); }).filter(Boolean);
      body.push(keys.length ? ('【' + keys.join(' / ') + '】\n' + content) : content);
      keys.forEach(function(kk){ kw.push({ key:kk.slice(0,40), detail:content.slice(0, 200) }); });
    });
    if(!body.length) return null;
    return { name:String(j.name || '导入的世界书').slice(0, 20), world:body.join('\n\n'), keywords:kw };
  }
  return null;
}
/* --- 把头像画成 320×320 的方形 dataURL（导出 png 与导入酒馆卡都用它） --- */
function avatarImageSource(av, cb){
  av = displayAvatar(av);
  if((av.mode === 'upload' || av.mode === 'url') && av.value) return cb(av.value);
  if(av.mode === 'svg' && av.value){
    var svg = String(displaySvg(av.value)).replace(/currentColor/g, '#4f6ef7');
    return cb('data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg));
  }
  return cb(null);
}
function drawEmojiAvatar(g, av, w, h){
  g.fillStyle = '#eef1f6'; g.fillRect(0, 0, w, h);
  var emo = (av && av.value && av.mode !== 'svg' && av.mode !== 'upload' && av.mode !== 'url') ? String(av.value) : '🤖';
  g.fillStyle = '#4f6ef7';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = Math.round(Math.min(w, h) * 0.5) + 'px "Apple Color Emoji","Segoe UI Emoji",sans-serif';
  g.fillText(emo, w / 2, h / 2);
}
function drawCover(g, img, W, H){
  var iw = img.naturalWidth || img.width, ih = img.naturalHeight || img.height;
  if(!iw || !ih) return;
  var k = Math.max(W / iw, H / ih);
  var dw = iw * k, dh = ih * k;
  g.drawImage(img, (W - dw) / 2, (H - dh) / 2, dw, dh);
}
/* 把一张 png 字节裁成方形头像（竖版角色卡取偏上部分，脸一般在那儿） */
function pngBytesToAvatar(u8, cb){
  var url = URL.createObjectURL(new Blob([u8], { type:'image/png' }));
  var img = new Image();
  img.onload = function(){
    try{
      var iw = img.naturalWidth, ih = img.naturalHeight;
      var s = Math.min(iw, ih);
      var sx = (iw - s) / 2;
      var sy = (ih > iw) ? Math.round((ih - s) * 0.22) : 0;
      var c = document.createElement('canvas');
      c.width = 320; c.height = 320;
      var g = c.getContext('2d');
      g.fillStyle = '#fff'; g.fillRect(0, 0, 320, 320);
      g.drawImage(img, sx, sy, s, s, 0, 0, 320, 320);
      var out = c.toDataURL('image/jpeg', 0.9);
      URL.revokeObjectURL(url);
      cb(out);
    }catch(e){ URL.revokeObjectURL(url); cb(null); }
  };
  img.onerror = function(){ URL.revokeObjectURL(url); cb(null); };
  img.src = url;
}
/* --- 导出为酒馆 png：头像画成 400×600 的图，卡片数据嵌进图片 --- */
function exportLibPng(kind, item){
  var W = 400, H = 600;
  var cvs = document.createElement('canvas');
  cvs.width = W; cvs.height = H;
  var g = cvs.getContext('2d');
  var done = function(){
    var data;
    try{ data = g.getImageData(0, 0, W, H).data; }
    catch(e){ showToast('这张头像来自外部地址，浏览器不允许读取像素，导出失败。'); closeExportModal(); return; }
    var json = kind === 'card' ? cardToST(item) : worldToST(item);
    var b64 = bytesToBase64(utf8Bytes(JSON.stringify(json)));
    var png;
    try{ png = pngEncode(W, H, data, [{ keyword:'chara', text:b64 }]); }
    catch(e){ showToast('生成 png 失败：' + e.message); closeExportModal(); return; }
    closeExportModal();
    saveExport('梦语-' + (kind === 'card' ? '角色卡' : '世界书') + '-' + safeFileName(item.name) + '.png', png, 'image/png');
  };
  avatarImageSource(item.avatar, function(src){
    if(!src){ drawEmojiAvatar(g, item.avatar, W, H); return done(); }
    var img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = function(){ g.fillStyle = '#eef1f6'; g.fillRect(0, 0, W, H); drawCover(g, img, W, H); done(); };
    img.onerror = function(){ drawEmojiAvatar(g, item.avatar, W, H); done(); };
    img.src = src;
  });
}

function openExportModal(kind, item){
  if(!item) return;
  exportDraft = { kind:kind, item:item };
  $('exportKind').textContent = kind === 'card' ? '角色卡' : '世界书';
  $('exportName').textContent = '「' + (safeText(item.name) || '未命名') + '」';
  $('exportModal').classList.remove('hidden');
}
function closeExportModal(){ $('exportModal').classList.add('hidden'); exportDraft = null; }
function doExport(ext){
  if(!exportDraft) return;
  var kind = exportDraft.kind, item = exportDraft.item;
  var base = '梦语-' + (kind === 'card' ? '角色卡' : '世界书') + '-' + safeFileName(item.name);
  if(ext === 'json'){
    if(kind === 'card') exportCard(item); else exportWorld(item);
    closeExportModal();
    return;
  }
  if(ext === 'png'){ exportLibPng(kind, item); return; }   // 自己负责关弹窗与提示
  downloadText(base + '.' + ext, libMarkdown(kind, item));
  closeExportModal();
}
$('btnExportMd').addEventListener('click', function(){ doExport('md'); });
$('btnExportTxt').addEventListener('click', function(){ doExport('txt'); });
$('btnExportJson').addEventListener('click', function(){ doExport('json'); });
$('btnExportPng').addEventListener('click', function(){ doExport('png'); });
$('btnExportCancel').addEventListener('click', closeExportModal);
function importLibFile(file, kind){
  var reader = new FileReader();
  reader.onload = function(){
    var data;
    try{
      data = JSON.parse(reader.result);
      if(kind === 'card'){
        if(!data || data.__mengyu_card__ !== true || !data.card) throw new Error('不是有效的「角色卡」备份文件。');
        var c = data.card;
        if(typeof c.name !== 'string' || !c.name) throw new Error('角色卡缺少名称。');
        c.avatar = personAvatar(c.avatar);
        if(typeof c.persona !== 'string') c.persona = '';
        c.memory = '';
        c.id = seq++;
        cards.push(c);
        save(); renderCardPanel(); showPanelView('cards');
      } else {
        if(!data || data.__mengyu_world__ !== true || !data.world) throw new Error('不是有效的「世界书」备份文件。');
        var w = data.world;
        if(typeof w.name !== 'string' || !w.name) throw new Error('世界书缺少名称。');
        w.avatar = bookAvatar(w.avatar);
        if(typeof w.world !== 'string') w.world = '';
        w.id = seq++;
        worlds.push(w);
        save(); renderWorldPanel(); showPanelView('worlds');
      }
    }catch(e){
      alert('导入失败：' + e.message);
    }
  };
  reader.onerror = function(){ alert('读取文件失败。'); };
  reader.readAsText(file);
}
function importWorldText(file){
  readLibText(file, 'world');
}
function importCardText(file){
  readLibText(file, 'card');
}
function readLibText(file, kind){
  var reader = new FileReader();
  reader.onload = function(){
    var txt = String(reader.result || '');
    if(!txt.trim()){ alert('导入失败：文件内容为空。'); return; }
    if(txt.length > 100000){
      alert('文件较大（' + txt.length + ' 字），已截取前 100000 字导入。');
      txt = txt.slice(0, 100000);
    }
    var base = ((file.name || '未命名').replace(/\.[^.]+$/, '') || '未命名').trim();
    adoptOrConvert(kind, txt, base);
  };
  reader.onerror = function(){ alert('读取文件失败。'); };
  reader.readAsText(file);
}
/* 导入 txt / md / markdown 时先看是否符合本软件「角色卡 / 世界书」格式：
   1) 文本本身就是可解析的结构化 JSON（含梦语备份导出）→ 直接入库；
   2) 普通散文 → 配置了 API Key 就调 AI 整理成符合格式（人设 / 世界观内容不改变、关键词用 AI 提炼，数量随重要程度而定）；
   3) 没配 Key → 退化为直接按原文导入，提示未提炼关键词。 */
function adoptOrConvert(kind, txt, base){
  if(libJsonFromText(txt, kind)) return;
  if(missingKey({})){
    pushRawLib(kind, txt, base);
    showToast('未配置 API Key，已按原文直接导入' + (kind === 'card' ? '角色卡' : '世界书') + '（未提炼关键词）。配置 Key 后可重新导入或使用「提取」补上。');
    return;
  }
  aiConvertLibText(kind, txt, base);
}
/* 文本若能解析为结构化 JSON 且匹配本软件角色卡 / 世界书形状，就直接入库（符合格式，无需 AI） */
function libJsonFromText(txt, kind){
  var m = /```(?:json)?\s*([\s\S]*?)```/.exec(txt.trim());
  var raw = m ? m[1] : txt.trim();
  if(raw.charAt(0) !== '{') return false;
  var data;
  try{ data = JSON.parse(raw); }catch(e){ return false; }
  if(kind === 'card'){
    var c = (data && data.__mengyu_card__ === true) ? data.card : data;
    if(!c || typeof c !== 'object' || typeof c.name !== 'string' || !c.name) return false;
    if(typeof c.persona !== 'string') c.persona = '';
    c.avatar = personAvatar(c.avatar);
    c.memory = '';
    c.id = seq++;
    cards.push(c);
    save(); renderCardPanel(); showPanelView('cards');
    showToast('已导入角色卡《' + c.name + '》。');
    return true;
  }
  var w = (data && data.__mengyu_world__ === true) ? data.world : data;
  if(!w || typeof w !== 'object' || typeof w.name !== 'string' || !w.name) return false;
  if(typeof w.world !== 'string') w.world = '';
  w.avatar = bookAvatar(w.avatar);
  w.id = seq++;
  worlds.push(w);
  save(); renderWorldPanel(); showPanelView('worlds');
  showToast('已导入世界书《' + w.name + '》。');
  return true;
}
/* 未配置 API Key 的退化路径：按原文直接入库（世界书保留全文，角色卡人设最多存 2000 字） */
function pushRawLib(kind, txt, base){
  base = base.slice(0, 20);
  if(kind === 'card'){
    cards.push({ id:seq++, name:base, avatar:defaultAvatar(), persona:txt.trim().slice(0,2000), memory:'', keywords:[] });
    save(); renderCardPanel(); showPanelView('cards');
  } else {
    worlds.push({ id:seq++, name:base, avatar:worldCover(), world:txt.trim(), keywords:[] });
    save(); renderWorldPanel(); showPanelView('worlds');
  }
}
/* AI 整理：把普通散文整理成符合本软件「角色卡 / 世界书」格式。
   原文可直接作人设 / 世界观时返回空字符串 → 保留原文一字不改；否则忠实整理成正式人设 / 世界观。
   关键词由 AI 提炼，数量随剧情与人设重要程度而定（可能 0 个也可能多个）。 */
var libAiBusy = false;
function aiConvertLibText(kind, txt, base){
  if(libAiBusy) return;
  libAiBusy = true;
  var isCard = kind === 'card';
  var text = txt.length > 30000 ? txt.slice(0, 30000) : txt;
  var sys = isCard
    ? '你是「梦语」的角色卡整理助手，负责把导入的 txt / md / markdown 文本整理成符合本软件「角色卡」格式的内容。'
    : '你是「梦语」的世界书整理助手，负责把导入的 txt / md / markdown 文本整理成符合本软件「世界书」格式的内容。';
  var instr = isCard
    ? '下面这段文本将被导入成一张「角色卡」。一张「角色卡」包含三个部分：name（角色名）、persona（人设）、keywords（关键词）。\n判断这段文本是否已经可以直接当作该角色的「人设」：如果已经是一段通顺、可直接作人设的文字，请把 persona 设为空字符串 ""（表示「原文已可直接使用」，软件会原样保留它，人设内容一字不改）；只有当文本是小说、故事、零散资料等没法直接当人设的内容时，才把 persona 写成整理后的正式人设（身份、性格、经历、人物关系等），并且必须忠于原文，不得新增原文没有的设定、也不得改变原文已有的人物事实。\n再提炼该角色的「关键词」（keywords 数组，每项为 {"key":"关键词","detail":"详情"}；关键词不限于性格：可以是身份、目标、关系，也可以是某个时间、地点、物品、人物、事件等，词长不限，不必是四个字）：数量不设固定值，按这个角色在剧情与人设里的重要程度自由决定，可能一个都没有（那时 keywords 给空数组 []），也可能有多个；每个关键词各配一句详情。\n角色名：如果文件名《' + base + '》看起来像角色名就优先采用它；否则从文本里挑最贴切的主要角色名（必须是文本中出现过的名字）。\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"name":"角色名","persona":"整理后的人设；若原文可直接使用则填空字符串 \\\"\\\"","keywords":[{"key":"关键词","detail":"详情"}]}\n\n文件名：《' + base + '》\n\n文本内容：\n' + text
    : '下面这段文本将被导入成一本「世界书」。一本「世界书」包含三个部分：name（名称）、world（世界观描述）、keywords（关键词）。\n判断这段文本是否已经可以直接当作「世界观」描述：如果已经是一段通顺、可直接作世界观描述的文字，请把 world 设为空字符串 ""（表示「原文已可直接使用」，软件会原样保留它，世界观内容一字不改）；只有当文本是小说、故事、零散资料等没法直接当世界观的内容时，才把 world 写成整理后的正式世界观（时代背景、地理与势力、规则体系、氛围基调等），并且必须忠于原文，不得新增原文没有的设定。\n再提炼「关键词」（keywords 数组，每项为 {"key":"关键词","detail":"详情"}；关键词不限于设定词：也可以是这个世界里某个重要的时间、地点、物品、人物、事件、势力、关系等，词长不限，不必是四个字）：数量不设固定值，按这个世界观要素在剧情里的重要程度自由决定，可能一个都没有（那时 keywords 给空数组 []），也可能有多个；每个关键词各配一句详情。\n名称：如果文件名《' + base + '》看起来可用就优先采用它；否则从文本里挑一个贴切的名字。\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"name":"名称","world":"整理后的世界观；若原文可直接使用则填空字符串 \\\"\\\"","keywords":[{"key":"关键词","detail":"详情"}]}\n\n文件名：《' + base + '》\n\n文本内容：\n' + text;
  var msgs = [{ role:'system', content:sys }, { role:'user', content:instr }];
  var body = { model: groupModel({}), messages:msgs, stream:false, temperature:0.3, max_tokens: 8000 };
  if(isDeepseek({})) body.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey({});
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  showToast('正在用 AI 把文件整理成' + (isCard ? '角色卡' : '世界书') + '…');
  fetch(apiUrl({}), {
    method:'POST',
    headers:hd,
    body:JSON.stringify(body)
  }).then(function(r){
    if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
    return r.json();
  }).then(function(j){
    var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
    var fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
    var data;
    try{ data = JSON.parse(fenced ? fenced[1] : content); }catch(e){}
    if(!data || typeof data.name !== 'string' || !data.name.trim()) throw new Error('bad');
    var name = data.name.trim().slice(0, 20);
    if(isCard){
      var kw = [];
      (Array.isArray(data.keywords) ? data.keywords : []).forEach(function(k){
        if(k && typeof k.key === 'string' && k.key.trim()) kw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
      });
      var personaRaw = (typeof data.persona === 'string' ? data.persona : '').trim();
      var card = { id:seq++, name:name, avatar:defaultAvatar(), persona:(personaRaw ? personaRaw.slice(0,2000) : txt.trim()), memory:'', keywords:kw };
      cards.push(card);
      save(); renderCardPanel(); showPanelView('cards');
      showToast('导入成功：角色卡《' + card.name + '》。');
    } else {
      var wkw = [];
      (Array.isArray(data.keywords) ? data.keywords : []).forEach(function(k){
        if(k && typeof k.key === 'string' && k.key.trim()) wkw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
      });
      var worldRaw = (typeof data.world === 'string' ? data.world : '').trim();
      var world = { id:seq++, name:name, avatar:worldCover(), world:(worldRaw ? worldRaw.slice(0,2000) : txt.trim()), keywords:wkw };
      worlds.push(world);
      save(); renderWorldPanel(); showPanelView('worlds');
      showToast('导入成功：世界书《' + world.name + '》。');
    }
  }).catch(function(){ showToast('AI 整理失败，请稍后再试。'); })
    .then(function(){ libAiBusy = false; });
}

/* --- 世界书 AI 提取 / 模仿（txt / md / markdown → 生成世界书） --- */
var worldAiMode = 'extract';   // 'extract' | 'mimic'
var worldAiText = '';
var worldAiBusy = false;

function openWorldAi(mode){
  worldAiMode = mode;
  worldAiText = '';
  $('worldAiTitle').textContent = mode === 'mimic' ? '模仿世界书' : '提取世界书';
  $('worldAiReqBox').classList.toggle('hidden', mode !== 'mimic');
  $('worldAiFile').textContent = '未选择文件（支持 txt / md / markdown）';
  $('worldAiFileInput').value = '';
  $('worldAiReq').value = '';
  $('btnWorldAiGo').textContent = mode === 'mimic' ? '开始模仿' : '开始提取';
  $('worldAiModal').classList.remove('hidden');
}
function closeWorldAi(){ $('worldAiModal').classList.add('hidden'); }

$('btnExtractWorld').addEventListener('click', function(){ openWorldAi('extract'); });
$('btnMimicWorld').addEventListener('click', function(){ openWorldAi('mimic'); });
$('btnWorldAiPick').addEventListener('click', function(){ $('worldAiFileInput').click(); });
$('worldAiFileInput').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var reader = new FileReader();
  reader.onload = function(){
    worldAiText = String(reader.result || '');
    $('worldAiFile').textContent = f.name + '（' + worldAiText.length + ' 字）';
  };
  reader.onerror = function(){ showToast('读取文件失败'); };
  reader.readAsText(f);
  this.value = '';
});
$('btnWorldAiCancel').addEventListener('click', closeWorldAi);
$('btnWorldAiGo').addEventListener('click', function(){ runWorldAi(); });

function runWorldAi(){
  if(worldAiBusy) return;
  if(missingKey({})){ showToast('还没有配置 API Key：请先在 ⚙ 全局设置「API Key」里填写。'); return; }
  if(!worldAiText || !worldAiText.trim()){ showToast('请先选择要分析的 txt / md / markdown 文件。'); return; }
  worldAiBusy = true;
  var go = $('btnWorldAiGo');
  go.disabled = true;
  var oldText = go.textContent;
  go.textContent = worldAiMode === 'mimic' ? '正在模仿…' : '正在提取…';
  var full = (document.querySelector('input[name="worldAiMode"]:checked') || {}).value !== 'simple';
  var text = full ? worldAiText : worldAiText.slice(0, 20000);
  var req = $('worldAiReq').value.trim();
  var want = Math.max(50, Math.min(2000, parseInt($('worldAiLen').value, 10) || 200));
  var isMimic = worldAiMode === 'mimic';
  var sys = isMimic
    ? '你是「梦语」的世界观仿写助手，擅长按参考世界的整体风格，原创一个风格相似、设定全新的世界观。'
    : '你是「梦语」的世界观提取助手，擅长从小说文本中提炼世界观设定。';
  var instr = isMimic
    ? '请阅读下面这部小说的内容，理解它的世界观与整体风格，然后按照「模仿要求」，原创一个风格相似、设定全新的世界观（不要复述原文的具体设定与人物）。\n\n模仿要求：\n' + (req || '（未填写，就按原作的风格做同风格仿写）') +
      '\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"name":"新书名或世界观名称","world":"新世界观描述","keywords":[{"key":"关键词","detail":"详情"}]}\n新世界观描述请写约 ' + want + ' 字，风格与原著相似，但设定与人物必须原创；覆盖背景、势力、规则、氛围。再给出世界观关键词，每个配一句详情（例如关键词「灵气复苏」，详情「末法时代之后灵气重回大地」）。关键词不限于性格：也可以是某个时间、地点、物品、人物、事件、身份、关系等，词长不限，不必是四个字。关键词数量不设固定值：按这个新世界观里值得长期关注的核心设定自由决定，可能一个都没有（那时 keywords 给空数组 []），也可能有多个。\n\n参考小说内容：\n' + text
    : '请阅读下面这部小说的内容，提炼它的世界观：世界背景与时代、地理与势力分布、核心规则或力量体系、整体氛围基调，整理成一本「世界书」。\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"name":"书名或世界观名称","world":"世界观描述","keywords":[{"key":"关键词","detail":"详情"}]}\n世界观描述请写约 ' + want + ' 字，必须忠于原著内容，不要编造原文没有的设定；覆盖背景、势力、规则、氛围。再给世界观关键词（根据剧情提炼，每个配一句详情，例如关键词「灵气复苏」，详情「末法时代之后灵气重回大地」）：关键词不限于设定词：也可以是这个世界里某个重要的时间、地点、物品、人物、事件、势力、关系等，词长不限，不必是四个字。数量不设固定值，按这个世界观要素在剧情里的重要程度自由决定，可能一个都没有（keywords 给空数组 []），也可能有多个。\n\n小说内容：\n' + text;
  var msgs = [{ role:'system', content:sys }, { role:'user', content:instr }];
  var body = { model: groupModel({}), messages:msgs, stream:false, temperature: isMimic ? 0.9 : 0.3, max_tokens:Math.min(4000, want + 300) };
  if(isDeepseek({})) body.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey({});
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  fetch(apiUrl({}), {
    method:'POST',
    headers:hd,
    body:JSON.stringify(body)
  }).then(function(r){
    if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
    return r.json();
  }).then(function(j){
    var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
    var fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
    var data = null;
    try{ data = JSON.parse(fenced ? fenced[1] : content); }catch(e){}
    if(!data || typeof data.name !== 'string' || !data.name.trim()) throw new Error('bad');
    var wkw = [];
    (Array.isArray(data.keywords) ? data.keywords : []).forEach(function(k){
      if(k && typeof k.key === 'string' && k.key.trim()) wkw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
    });
    var world = { id:seq++, name:data.name.trim().slice(0,20), avatar:worldCover(), world:(typeof data.world === 'string' ? data.world : '').trim().slice(0,2000), keywords:wkw };
    worlds.push(world);
    save(); renderWorldPanel();
    closeWorldAi();
    showToast((isMimic ? '模仿' : '提取') + '成功：《' + world.name + '》');
  }).catch(function(){ showToast((isMimic ? '模仿' : '提取') + '失败，请稍后再试'); })
    .then(function(){
      worldAiBusy = false;
      go.disabled = false;
      go.textContent = oldText;
    });
}

/* --- 角色卡 AI 提取 / 模仿（txt / md / markdown + 角色名 → 生成角色卡） --- */
var cardAiMode = 'extract';   // 'extract' | 'mimic'
var cardAiText = '';
var cardAiBusy = false;

function openCardAi(mode){
  cardAiMode = mode;
  cardAiText = '';
  $('cardAiTitle').textContent = mode === 'mimic' ? '模仿角色' : '提取角色';
  $('cardAiFile').textContent = '未选择文件（支持 txt / md / markdown）';
  $('cardAiFileInput').value = '';
  $('cardAiName').value = '';
  $('cardAiLen').value = '200';
  $('btnCardAiGo').textContent = mode === 'mimic' ? '开始模仿' : '开始提取';
  $('cardAiModal').classList.remove('hidden');
}
function closeCardAi(){ $('cardAiModal').classList.add('hidden'); }

$('btnExtractCard').addEventListener('click', function(){ openCardAi('extract'); });
$('btnMimicCard').addEventListener('click', function(){ openCardAi('mimic'); });
$('btnCardAiPick').addEventListener('click', function(){ $('cardAiFileInput').click(); });
$('cardAiFileInput').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var reader = new FileReader();
  reader.onload = function(){
    cardAiText = String(reader.result || '');
    $('cardAiFile').textContent = f.name + '（' + cardAiText.length + ' 字）';
  };
  reader.onerror = function(){ showToast('读取文件失败'); };
  reader.readAsText(f);
  this.value = '';
});
$('btnCardAiCancel').addEventListener('click', closeCardAi);
$('btnCardAiGo').addEventListener('click', function(){ runCardAi(); });

function runCardAi(){
  if(cardAiBusy) return;
  if(missingKey({})){ showToast('还没有配置 API Key：请先在 ⚙ 全局设置「API Key」里填写。'); return; }
  if(!cardAiText || !cardAiText.trim()){ showToast('请先选择要分析的 txt / md / markdown 文件。'); return; }
  var name = $('cardAiName').value.trim();
  if(!name){ showToast('请先填写要' + (cardAiMode === 'mimic' ? '模仿' : '提取') + '的角色名。'); return; }
  cardAiBusy = true;
  var go = $('btnCardAiGo');
  go.disabled = true;
  var oldText = go.textContent;
  go.textContent = cardAiMode === 'mimic' ? '正在模仿…' : '正在提取…';
  var text = cardAiText.length > 30000 ? cardAiText.slice(0, 30000) : cardAiText;
  var want = Math.max(50, Math.min(2000, parseInt($('cardAiLen').value, 10) || 200));
  var isMimic = cardAiMode === 'mimic';
  var sys = isMimic
    ? '你是「梦语」的角色仿写助手，擅长参考原著角色的特点，原创一个风格相似、设定全新的角色。'
    : '你是「梦语」的角色提取助手，擅长从小说文本中提炼指定角色的设定。';
  var instr = isMimic
    ? '请阅读下面这段文本，找到名为「' + name + '」的角色作为参考。如果文本里根本没有这个角色，就只输出 {"found":false}。如果存在，请参考他的身份、性格、经历与人物关系，原创一个风格相似、设定全新的新角色（不要照搬原角色的姓名与具体设定）。\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"found":true,"name":"新角色名","persona":"人设","keywords":[{"key":"关键词","detail":"详情"}]}\n人设请写约 ' + want + ' 字，风格与原著角色相似，但姓名与设定必须原创。再给出该角色的关键词，每个配一句详情（例如关键词「剑痴」，详情「一生痴迷剑道，为剑而生」）。关键词不限于性格：也可以是某个时间、地点、物品、人物、事件、身份、关系等，词长不限，不必是四个字。关键词数量不设固定值：按这个角色值得长期关注的点自由决定，可能一个都没有（那时 keywords 给空数组 []），也可能有多个。\n\n参考文本内容：\n' + text
    : '请阅读下面这段文本，找到名为「' + name + '」的角色。如果文本里根本没有这个角色，就只输出 {"found":false}。如果存在，请根据剧情提炼他的身份、性格、经历与人物关系，写成人设，并给出关键词（根据剧情提炼，各配一句详情）。关键词不限于性格：也可以是某个时间、地点、物品、人物、事件、身份、关系等，词长不限，不必是四个字。关键词数量不设固定值：按这个角色在剧情里的重要程度自由决定，可能一个都没有（keywords 给空数组 []），也可能有多个。\n\n只输出一个 JSON 对象，不要任何说明文字，格式为：\n{"found":true,"name":"角色名","persona":"人设","keywords":[{"key":"关键词","detail":"详情"}]}\n人设请写约 ' + want + ' 字，必须忠于原著内容，不要编造原文没有的设定。\n\n文本内容：\n' + text;
  var msgs = [{ role:'system', content:sys }, { role:'user', content:instr }];
  var body = { model: groupModel({}), messages:msgs, stream:false, temperature: isMimic ? 0.9 : 0.3, max_tokens:Math.min(3000, want + 300) };
  if(isDeepseek({})) body.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey({});
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  fetch(apiUrl({}), {
    method:'POST',
    headers:hd,
    body:JSON.stringify(body)
  }).then(function(r){
    if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
    return r.json();
  }).then(function(j){
    var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
    var fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
    var data = null;
    try{ data = JSON.parse(fenced ? fenced[1] : content); }catch(e){}
    if(!data || data.found === false){ showToast('该文本没有该角色'); return; }
    if(typeof data.name !== 'string' || !data.name.trim()) throw new Error('bad');
    var kw = [];
    (Array.isArray(data.keywords) ? data.keywords : []).forEach(function(k){
      if(k && typeof k.key === 'string' && k.key.trim()) kw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
    });
    var card = { id:seq++, name:data.name.trim().slice(0,20), avatar:defaultAvatar(), persona:(typeof data.persona === 'string' ? data.persona : '').trim().slice(0,2000), memory:'', keywords:kw };
    cards.push(card);
    save(); renderCardPanel();
    closeCardAi();
    showToast((isMimic ? '模仿' : '提取') + '成功：《' + card.name + '》');
  }).catch(function(){ showToast((isMimic ? '模仿' : '提取') + '失败，请稍后再试'); })
    .then(function(){
      cardAiBusy = false;
      go.disabled = false;
      go.textContent = oldText;
    });
}

/* --- 群设置 / 故事设置 → 续写剧情（导入剧情文本 → 自动生成 AI 成员 / 世界观 / 玩家设定） --- */
var contText = '';
var contBusy = false;

/* 主页「＋ → 续写剧情」：选好会话类型后新建一个会话，把生成结果写进去 */
function newContinueConv(mode){
  var n = 0;
  convs.forEach(function(c){ if(c.mode === mode) n++; });
  var label = mode === 'dm' ? '私聊 ' : '续写群聊 ';
  return newConv(label + (n + 1), null, null, mode);
}
function openContModal(){
  contText = '';
  $('contFile').textContent = '未选择文件（支持 txt / md / markdown）';
  $('contTemp').value = curContTemp();
  $('contTempVal').textContent = curContTemp().toFixed(1);
  var radios = document.querySelectorAll('input[name="contMode"]');
  for(var i=0;i<radios.length;i++) radios[i].checked = (radios[i].value === 'story');
  $('contModal').classList.remove('hidden');
}
function closeContModal(){ $('contModal').classList.add('hidden'); }
function runContinue(){
  if(contBusy) return;
  var probe = {};   // 主页没有「当前会话」：接口配置一律走全局设置
  if(missingKey(probe)){ showToast('还没有配置 API Key：请先在 ⚙ 全局设置「API Key」里填写。'); return; }
  if(!contText || !contText.trim()){ showToast('请先选择要导入的 txt / md / markdown 文件。'); return; }
  var modeEl = document.querySelector('input[name="contMode"]:checked');
  var mode = modeEl && modeEl.value === 'dm' ? 'dm' : 'story';
  var cv = newContinueConv(mode);
  contBusy = true;
  var go = $('btnContGo');
  go.disabled = true;
  var oldText = go.textContent;
  go.textContent = '正在生成…';
  var text = contText.length > 30000 ? contText.slice(0, 30000) : contText;
  var charLen = Math.max(50, Math.min(1000, parseInt($('contCharLen').value, 10) || 200));
  var worldLen = Math.max(50, Math.min(2000, parseInt($('contWorldLen').value, 10) || 300));
  var playerLen = Math.max(30, Math.min(500, parseInt($('contPlayerLen').value, 10) || 150));
  var summaryLen = Math.max(50, Math.min(1000, parseInt($('contSummaryLen').value, 10) || 200));
  // 生成温度：和其它精炼度一样按输入框当前值即时生效（点「保存」后会记住）
  var contT = Number($('contTemp').value);
  if(!isFinite(contT) || contT < TEMP_MIN || contT > TEMP_MAX) contT = DEFAULT_CONT_TEMP;
  settings.contTemp = contT; save();
  var perEl = document.querySelector('input[name="contPer"]:checked');
  var per = perEl && perEl.value === 'third' ? 'third' : 'first';
  var perText = per === 'third'
    ? '选择了第三人称：主角作为 AI 成员生成（与其它角色同等处理，放进 members），「玩家设定」输出为空字符串 ""，留给玩家自己填写。'
    : '选择了第一人称：主角由玩家扮演，不生成主角的 AI 成员角色卡（主角不要放进 members），「玩家设定」就是主角设定（至少 ' + playerLen + ' 字：身份、性格、经历、与成员的关系）。';
  var scopeEl = document.querySelector('input[name="contScope"]:checked');
  var scopeAll = scopeEl && scopeEl.value === 'all';
  var memSpec = '记忆（按事件发生的时间顺序、要点式记录 TA 亲身经历过或别人当面告诉过 TA 的关键事件与人物关系，越早发生的写在越前面；TA 没有参与、并不知情的事不要写进 TA 的记忆）、关键词（可以是性格、身份、目标、关系，也可以是某个时间、地点、物品、人物、事件等，词长不限，不必是四个字；每个词配一句详情；数量按这个角色在剧情中的重要程度自由决定，可能一个都没有——那时 keywords 用空数组 []，也可能有多个）。';
  var scopeText = scopeAll
    ? '选择了「生成所有角色」：把剧情中所有出现过的角色（无论戏份多少）都作为 AI 成员生成出来，人数不限、不要遗漏。每个成员给出：姓名（2-8 个字）、人设（主要 / 次要角色至少 ' + charLen + ' 字：身份、性格、目标、立场；路人角色 1-2 句话简述即可）、' + memSpec
    : '选择了「生成重要角色」：只挑出对剧情有影响的重要角色——主要角色 1-3 位、次要角色 2-5 位、路人角色按需最多 2 位，合计不要超过 8 位。每个成员给出：姓名（2-8 个字）、人设（至少 ' + charLen + ' 字：身份、性格、目标、立场）、' + memSpec;
  var sys = '你是「梦语」的续写剧情助手，擅长从小说 / 剧情文本中分析人物、世界观与玩家身份，生成可直接用于续写的设定包。';
  var instr = '请阅读下面这段剧情文本，忠实于原文内容（不要编造原文没有的人物与设定），生成一份可直接用于续写的设定包：\n' +
    '1. AI 成员：' + scopeText + '\n' +
    '2. 世界观：概括这段剧情的世界（至少 ' + worldLen + ' 字：背景时代、地理与势力、核心规则或力量体系、氛围基调），另给世界观关键词（可以是这个世界里某个重要的时间、地点、物品、人物、事件、势力、关系等，词长不限，不必是四个字；各配一句详情；数量按这个世界观要素在剧情里的重要程度自由决定，可能没有——那时 keywords 用空数组 []，也可能有多个）。\n' +
    '3. 叙述视角：' + perText + '\n' +
    '4. 剧情总结：把整段文本的剧情流程概括成一段总结（至少 ' + summaryLen + ' 字：按时间顺序梳理关键剧情走向、重要事件与伏笔悬念，供后续续写引用），输出到 "summary" 字段，让原剧情流程在续写时不会被遗忘。\n' +
    '5. 剧情时间线：把整段文本里发生过的剧情，按时间先后拆成一条条简短条目（一件重要的事一条，一行一条，6-20 条；越早发生的排在越前面，用旁观者视角叙述），输出到 "timeline" 字段。这条时间线是后续续写时的事件先后依据，务必与原文一致。\n' +
    '只输出一个 JSON 对象，不要任何说明文字，格式为：\n' +
    '{"members":[{"name":"角色名","role":"main|minor|extra","persona":"人设","memory":"记忆","keywords":[{"key":"关键词","detail":"详情"}]}],"world":{"world":"世界观描述","keywords":[{"key":"世界观关键词","detail":"详情"}]},"player":"玩家设定（第三人称时为空字符串）","summary":"剧情总结","timeline":"第一件事\\n第二件事\\n第三件事"}\n\n剧情文本：\n' + text;
  var msgs = [{ role:'system', content:sys }, { role:'user', content:instr }];
  var maxTok = scopeAll
    ? Math.min(32000, 8000 + charLen*6 + worldLen + playerLen + summaryLen + 1200)   // 所有角色：人物可能很多，放宽输出上限（+ 时间线）
    : Math.min(8000, 2000 + charLen*6 + worldLen + playerLen + summaryLen + 1200);
  var body = { model: groupModel(probe), messages:msgs, stream:false, temperature:contT, max_tokens:maxTok };
  if(isDeepseek(probe)) body.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey(probe);
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  fetch(apiUrl(probe), { method:'POST', headers:hd, body:JSON.stringify(body) })
    .then(function(r){
      if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
      return r.json();
    })
    .then(function(j){
      var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
      var fenced = /```(?:json)?\s*([\s\S]*?)```/.exec(content);
      var data = null;
      try{ data = JSON.parse(fenced ? fenced[1] : content); }catch(e){}
      if(!data || !Array.isArray(data.members) || !data.members.length) throw new Error('bad');
      var used = {};
      var chars = [];
      data.members.forEach(function(m){
        if(!m || typeof m.name !== 'string' || !m.name.trim()) return;
        var name = m.name.trim().slice(0,20);
        if(used[name]) return;
        used[name] = true;
        var role = (m.role === 'main' || m.role === 'extra') ? m.role : 'minor';
        var kw = [];
        (Array.isArray(m.keywords) ? m.keywords : []).forEach(function(k){
          if(k && typeof k.key === 'string' && k.key.trim()) kw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
        });
        chars.push({ id:seq++, name:name, avatar:defaultAvatar(), persona:(typeof m.persona === 'string' ? m.persona : '').trim(), memory:(typeof m.memory === 'string' ? m.memory : '').trim(), present:true, role:role, keywords:kw });
      });
      if(!chars.length) throw new Error('bad');
      if(cv.mode === 'dm'){
        // 私聊只能有一位 AI：优先取主角（主要角色里的第一个）
        var pick = null;
        for(var pi=0; pi<chars.length; pi++){ if(chars[pi].role === 'main'){ pick = chars[pi]; break; } }
        cv.chars = [ pick || chars[0] ];
        cv.name = cv.chars[0].name;
      } else {
        cv.chars = chars;
        ensureTransChar(cv);   // 换完成员后补回「转场」
      }
      cv.selectedNext = [];
      var wd = data.world || {};
      cv.world = (typeof wd.world === 'string' ? wd.world : '').trim();
      var wkw = [];
      (Array.isArray(wd.keywords) ? wd.keywords : []).forEach(function(k){
        if(k && typeof k.key === 'string' && k.key.trim()) wkw.push({ id:seq++, key:k.key, detail:(typeof k.detail === 'string' ? k.detail : '') });
      });
      cv.worldKeywords = wkw;
      cv.player = per === 'third' ? '' : (typeof data.player === 'string' ? data.player : '').trim();
      if(typeof data.summary === 'string' && data.summary.trim()) cv.summary = data.summary.trim();
      // 剧情时间线（世界观记忆）：由原文顺序生成，方便接着往下续写；只给作者看，角色看不到。
      if(typeof data.timeline === 'string' && data.timeline.trim()){
        cv.worldMem = data.timeline.trim().slice(0, 8000);
        cv.worldMemAt = 0;   // 新时间线从零开始，之后按剧情自动续写
      }
      cv.lastActiveAt = Date.now();
      convs.push(cv);
      activeId = cv.id;
      save(); renderConvList(); renderMsgs(); renderChips(); renderChatHeader();
      closeContModal();
      if(window.innerWidth <= 780) document.body.classList.add('chat-open');
      showToast('续写剧情生成成功：' + (cv.mode === 'dm' ? '「' + cv.chars[0].name + '」' : chars.length + ' 位成员'));
      addNote('已根据你导入的剧情文本新建「' + cv.name + '」：' + (cv.mode === 'dm' ? '主角作为私聊对象' : chars.length + ' 位 AI 成员') +
        '、世界观与玩家设定都已就位' + (cv.mode === 'dm' ? '。' : '，还整理好了总结与剧情时间线，直接接着往下写就行。'));
    })
    .catch(function(){ showToast('续写剧情生成失败，请稍后再试'); })
    .then(function(){
      contBusy = false;
      go.disabled = false;
      go.textContent = oldText;
    });
}
$('btnContPick').addEventListener('click', function(){ $('contFileInput').click(); });
$('contFileInput').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  var reader = new FileReader();
  reader.onload = function(){
    contText = String(reader.result || '');
    $('contFile').textContent = f.name + '（' + contText.length + ' 字）';
  };
  reader.onerror = function(){ showToast('读取文件失败'); };
  reader.readAsText(f);
  this.value = '';
});
$('btnContGo').addEventListener('click', function(){ runContinue(); });
$('btnContCancel').addEventListener('click', closeContModal);

/* --- 角色卡 / 世界书 编辑器 --- */
$('libAvReset').addEventListener('click',function(){
  $('libFile').value='';
  libAvatarDraft=libMode==='world'?worldCover():defaultAvatar();
  setLibAvatarTab(libMode==='world'?'cover':'emoji'); updateLibPreview();
});
$('dmAvReset').addEventListener('click',function(){
  $('dmAvFile').value=''; dmAvatarDraft=defaultAvatar(); setDmAvTab('emoji'); updateDmPreview();
});
$('emAvReset').addEventListener('click',function(){
  $('emFile').value=''; avatarDraft=defaultAvatar(); setAvatarTab('emoji'); updatePreview();
});
function selectLibEmoji(id){
  if(libMode !== 'card') return;
  libAvatarDraft = portraitAvatar(id);
  updateLibPreview();
}
function selectLibCover(id){
  if(libMode !== 'world') return;
  libAvatarDraft = worldCover(id);
  updateLibPreview();
}
function setLibAvatarTab(tab){
  var btns = document.querySelectorAll('#libAvTabs button');
  for(var i=0;i<btns.length;i++) btns[i].classList.toggle('active', btns[i].dataset.tab === tab);
  var panes = document.querySelectorAll('#libModal .avatar-editor .tabpane');
  for(var j=0;j<panes.length;j++) panes[j].classList.toggle('hidden', panes[j].dataset.pane !== tab);
}
function updateLibPreview(){
  markAvatar($(libMode==='world'?'libCoverGrid':'libEmojiGrid'), libAvatarDraft);
  $('libPreview').innerHTML = avatarHtml({ avatar:libAvatarDraft, name:$('libName').value });
}
function openLibEdit(mode, id){
  libMode = mode;
  libId = (id != null) ? id : null;
  var item = (libId != null) ? (mode==='card' ? getCard(libId) : getWorld(libId)) : null;
  $('libTitle').textContent = mode==='card' ? '角色卡设定' : '世界书设定';
  $('libModal').classList.toggle('book',mode==='world');
  $('libCoverTab').hidden=mode!=='world';
  $('libPortraitTab').hidden=mode!=='card';
  $('libName').placeholder=mode==='world' ? '给这本世界书起个名字' : '给这张卡起个名字';
  $('libName').value = item ? item.name : '';
  $('libAvLabel').textContent = mode==='world' ? '封面' : '头像';
  $('libAvReset').textContent = mode==='world' ? '重置封面' : '重置头像';
  libAvatarDraft = Object.assign({},mode==='world' ? bookAvatar(item && item.avatar) : personAvatar(item && item.avatar));
  setLibAvatarTab((libAvatarDraft.mode === 'upload' || libAvatarDraft.mode === 'url') ? 'upload' : mode==='world' ? 'cover' : 'emoji');
  $('libFile').value = '';
  updateLibPreview();
  $('libCardFields').classList.toggle('hidden', mode !== 'card');
  $('libWorldField').classList.toggle('hidden', mode !== 'world');
  if(mode === 'card'){
    $('libPersona').value = item ? (item.persona || '') : '';
    $('libFirstMes').value = item ? (item.firstMes || '') : '';
  } else {
    $('libWorld').value = item ? (item.world || '') : '';
  }
  libKwDraft = kwDraftFrom(item ? item.keywords : null);
  renderKwBox($('libKeywords'), libKwDraft);
  $('libDel').classList.toggle('hidden', !item);
  $('libModal').classList.remove('hidden');
}
function closeLib(){ $('libModal').classList.add('hidden'); }
function saveLib(){
  var name = $('libName').value.trim();
  if(!name){ showToast('请填写名称'); return; }
  libAvatarDraft = libMode==='world' ? bookAvatar(libAvatarDraft) : personAvatar(libAvatarDraft);
  var avatar = { mode:libAvatarDraft.mode, value:libAvatarDraft.value };
  if(libMode === 'card'){
    if(libId == null){
      cards.push({ id:seq++, name:name, avatar:avatar, persona:$('libPersona').value.trim(), firstMes:$('libFirstMes').value.trim(), memory:'', keywords:kwDraftCommit(libKwDraft) });
    } else {
      var c = getCard(libId); if(!c){ closeLib(); return; }
      c.name = name; c.avatar = avatar; c.persona = $('libPersona').value.trim(); c.firstMes = $('libFirstMes').value.trim(); c.memory = ''; c.keywords = kwDraftCommit(libKwDraft);
    }
    save(); renderCardPanel();
  } else {
    if(libId == null){
      worlds.push({ id:seq++, name:name, avatar:avatar, world:$('libWorld').value.trim(), keywords:kwDraftCommit(libKwDraft) });
    } else {
      var w = getWorld(libId); if(!w){ closeLib(); return; }
      w.name = name; w.avatar = avatar; w.world = $('libWorld').value.trim(); w.keywords = kwDraftCommit(libKwDraft);
    }
    save(); renderWorldPanel();
  }
  closeLib();
  if(panelView === 'tavern') renderTavern();
}
function deleteLib(){
  var isCard = libMode === 'card';
  var label = isCard ? '角色卡' : '世界书';
  var item = isCard ? getCard(libId) : getWorld(libId);
  if(!item) return;
  var nm = item.name || '';
  var targetId = libId;
  openConfirm('删除' + label,
    '确定删除' + label + '「' + nm + '」吗？删除后会放进主页侧边栏的「垃圾桶」，随时可以恢复。',
    function(){
      if(isCard){
        pushTrash('card', getCard(targetId));
        cards = cards.filter(function(x){ return x.id !== targetId; });
        renderCardPanel();
      } else {
        pushTrash('world', getWorld(targetId));
        worlds = worlds.filter(function(x){ return x.id !== targetId; });
        renderWorldPanel();
      }
      save(); closeLib();
      if(panelView === 'tavern') renderTavern();
      showToast('已删除「' + nm + '」，可在垃圾桶里恢复。');
    }, true);
}
$('libAvTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(!b || b.hidden) return;
  var tab = b.dataset.tab;
  setLibAvatarTab(tab);
  updateLibPreview();
});
$('libFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  fileToAvatar(f, function(dataUrl){
    if(dataUrl){ libAvatarDraft = { mode:'upload', value:dataUrl }; updateLibPreview(); }
    else showToast('图片读取失败，请换一张试试。');
  },libMode==='world');
  this.value = '';
});
$('libName').addEventListener('input', updateLibPreview);
$('libSave').addEventListener('click', saveLib);
$('libCancel').addEventListener('click', closeLib);
$('libDel').addEventListener('click', deleteLib);

/* --- 群设置：从库导入 --- */
function renderCardPick(){
  var l = $('cardPickList');
  l.innerHTML = '';
  if(!cards.length){ l.innerHTML = '<p class="hint-text" style="padding:14px 6px;">还没有角色卡，先去主页点「🃏 角色卡」创建或导入吧。</p>'; return; }
  cards.forEach(function(c){
    var it = document.createElement('div');
    it.className = 'pick-item';
    it.dataset.id = c.id;
    it.innerHTML = '<div class="pick-av">'+avatarHtml(c)+'</div><div class="pick-name">'+esc(c.name)+'</div>';
    l.appendChild(it);
  });
}
var cardPickAction = 'add';   // 选卡后的动作：'add' 群聊/故事加入新成员；'dm' 私聊覆盖智能体
function openCardPick(action){
  cardPickAction = action || 'add';
  renderCardPick(); $('cardPickModal').classList.remove('hidden');
}
function closeCardPick(){ $('cardPickModal').classList.add('hidden'); }
$('gsImportCard').addEventListener('click', function(){ openCardPick('add'); });
$('gsImportCardDm').addEventListener('click', function(){ openCardPick('dm'); });
$('cardPickCancel').addEventListener('click', closeCardPick);
$('cardPickList').addEventListener('click', function(e){
  var it = e.target.closest('.pick-item');
  if(!it) return;
  var card = getCard(Number(it.dataset.id));
  if(!card) return;
  closeCardPick();
  if(cardPickAction === 'dm'){ dmImportCard(card); return; }
  var cv = current();
  if(!cv) return;
  var c = { id:seq++, name:card.name, avatar:JSON.parse(JSON.stringify(card.avatar)), persona:card.persona||'', firstMes:card.firstMes||'', present:true, memory:'', role:'minor', keywords:kwDraftFrom(card.keywords) };
  cv.chars.push(c);
  ensureTransChar(cv);
  save(); renderGroupMembers(); renderChips(); renderConvList();
  openEdit(c);
});

/* 私聊：用角色卡覆盖当前智能体 —— 3 秒确认弹窗，超时自动取消（不改变智能体） */
var dmCardPending = null;
var dmCardTimer = null;
function dmImportCard(card){
  var cv = current();
  if(!cv || cv.mode !== 'dm') return;
  dmCardReset();
  if(!cv.chars.length){ dmApplyCard(card); return; }
  dmCardPending = card;
  $('dmCardDesc').textContent = '是否用角色卡「'+card.name+'」覆盖当前智能体？会一并替换 TA 的名字、头像、人设、关键词与记忆。';
  $('dmCardCount').textContent = '3 秒内未选择将自动取消…';
  $('dmCardModal').classList.remove('hidden');
  var left = 3;
  dmCardTimer = setInterval(function(){
    left--;
    if(left <= 0){ dmCardReset(); addNote('已取消导入，智能体未改变。'); }
    else $('dmCardCount').textContent = left + ' 秒后自动取消…';
  }, 1000);
}
function dmCardReset(){
  if(dmCardTimer){ clearInterval(dmCardTimer); dmCardTimer = null; }
  dmCardPending = null;
  $('dmCardModal').classList.add('hidden');
}
function dmApplyCard(card){
  if(!card) return;
  var cv = current();
  if(!cv) return;
  var ai = (cv.chars && cv.chars[0]) || null;
  if(!ai){
    ai = { id:seq++, name:'', avatar:defaultAvatar(), persona:'', present:true, memory:'', role:'minor', keywords:[] };
    cv.chars.push(ai);
  }
  ai.name = String(card.name || '').slice(0, 12);
  ai.persona = String(card.persona || '');
  ai.firstMes = String(card.firstMes || '');
  ai.memory = String(card.memory || '');
  ai.keywords = kwDraftFrom(card.keywords);
  var av = (card.avatar && card.avatar.mode) ? { mode:card.avatar.mode, value:card.avatar.value||'' } : defaultAvatar();
  if((av.mode === 'url' || av.mode === 'upload') && !av.value) av = defaultAvatar();
  ai.avatar = av;
  save();
  // 同步刷新「智能体」页签的输入框与预览，改动即时可见（保存时也会一并写回）
  $('dmName').value = ai.name;
  $('dmPersona').value = ai.persona;
  $('dmFirstMes').value = ai.firstMes;
  $('dmMemory').value = $('dmMemory').defaultValue = ai.memory;
  dmKwDraft = kwDraftFrom(ai.keywords);
  renderKwBox($('dmKeywords'), dmKwDraft);
  dmAvatarDraft = { mode:ai.avatar.mode, value:ai.avatar.value||'' };
  setDmAvTab((dmAvatarDraft.mode === 'upload' || dmAvatarDraft.mode === 'url') ? 'upload' : 'emoji');
  $('dmAvFile').value = '';
  updateDmPreview();
  renderConvList(); renderMsgs(); renderChatHeader(); renderChips();
  addNote('已导入角色卡「'+card.name+'」。');
}
$('dmCardYes').addEventListener('click', function(){
  var card = dmCardPending;
  dmCardReset();
  dmApplyCard(card);
});
$('dmCardCancel').addEventListener('click', function(){
  dmCardReset();
  addNote('已取消导入，智能体未改变。');
});
function renderWorldPick(){
  var l = $('worldPickList');
  l.innerHTML = '';
  if(!worlds.length){ l.innerHTML = '<p class="hint-text" style="padding:14px 6px;">还没有世界书，先去主页点「📖 世界书」创建或导入吧。</p>'; return; }
  worlds.forEach(function(w){
    var it = document.createElement('div');
    it.className = 'pick-item';
    it.dataset.id = w.id;
    it.innerHTML = '<div class="pick-av">'+avatarHtml(w)+'</div><div class="pick-name">'+esc(w.name)+'</div>';
    l.appendChild(it);
  });
}
function openWorldPick(){ renderWorldPick(); $('worldPickModal').classList.remove('hidden'); }
function closeWorldPick(){ $('worldPickModal').classList.add('hidden'); }
$('gsImportWorld').addEventListener('click', openWorldPick);
$('worldPickCancel').addEventListener('click', closeWorldPick);
$('worldPickList').addEventListener('click', function(e){
  var it = e.target.closest('.pick-item');
  if(!it) return;
  var w = getWorld(Number(it.dataset.id));
  if(!w) return;
  $('gsWorld').value = w.world || '';
  gsKwDraft = kwDraftFrom(w.keywords);
  renderKwBox($('gsKeywords'), gsKwDraft);
  closeWorldPick();
  addNote('已填入世界书「'+w.name+'」，点「保存」生效。');
});

function updateKindLabels(cv){
  $('gsTitle').textContent = settingsLabel(cv);
  $('gsNameLabel').textContent = isPlain(cv) ? '会话名称' : kindLabel(cv) + '名称';
  $('gsName').placeholder = '填写'+$('gsNameLabel').textContent;
  $('groupSettingsModal').querySelector(isPlain(cv) ? '[data-pane=api]' : '[data-pane=world]').prepend($('gsNameField'));
  $('gsAvLabel').textContent = kindLabel(cv) + '头像';
  $('gsDelConv').textContent = '删除此' + kindLabel(cv);
  $('gsDelHint').textContent = '删除后，该' + kindLabel(cv) + '将移至垃圾桶，可恢复最近删除的记录。确认需等待 5 秒。';
}
/* 温度滑杆：两个页签（AI成员 / 智能体）共用同一个 cv.temperature，始终保持同步 */
var gsThinkDraft = 'off';
function setTempInputs(cv){
  var v = convTemp(cv);
  $('gsTemp').value = v; $('gsTempVal').textContent = v.toFixed(1);
  $('dmTemp').value = v; $('dmTempVal').textContent = v.toFixed(1);
}
function syncTempInputs(src){
  var v = Number(src.value);
  $('gsTemp').value = v; $('gsTempVal').textContent = v.toFixed(1);
  $('dmTemp').value = v; $('dmTempVal').textContent = v.toFixed(1);
}
function selectOption(box,value){
  box.querySelectorAll('button').forEach(function(b){
    var selected = (b.dataset.lv || b.dataset.motion) === value;
    b.classList.toggle('on',selected); b.setAttribute('aria-pressed',String(selected));
  });
}
function renderThinkLevel(){
  selectOption($('gsThinkLevel'),gsThinkDraft);
  $('gsThinkHint').textContent = '当前：'+THINK_LEVELS[gsThinkDraft]+'。';
}
[$('gsThinkLevel'),$('stThinkLevel')].forEach(function(box){
  Object.keys(THINK_LEVELS).forEach(function(level){
    var button = document.createElement('button');
    button.dataset.lv = level; button.textContent = THINK_LEVELS[level];
    button.onclick = function(){
      if(box === $('gsThinkLevel')){ gsThinkDraft = level; renderThinkLevel(); }
      else selectOption(box,level);
    };
    box.appendChild(button);
  });
});
$('stMotion').addEventListener('click',function(e){
  var button = e.target.closest('button');
  if(button){ selectOption(this,button.dataset.motion); document.documentElement.dataset.motion = button.dataset.motion; }
});
$('gsTemp').addEventListener('input', function(){ syncTempInputs(this); });
$('dmTemp').addEventListener('input', function(){ syncTempInputs(this); });
$('contTemp').addEventListener('input', function(){
  $('contTempVal').textContent = Number(this.value).toFixed(1);
  settings.contTemp = Number(this.value);
  save();
});
function openGroupSettings(tab){
  var cv = current();
  if(!cv) return;
  updateKindLabels(cv);
  var isDm = cv.mode === 'dm';
  var basic = ['api','important'];
  $('gsTabs').querySelectorAll('button').forEach(function(b){
    var t=b.dataset.tab;
    var show=isPlain(cv) ? basic.includes(t) : t==='members' ? !isDm : t==='agent' ? isDm : true;
    b.style.display=show ? '' : 'none';
  });
  if(isPlain(cv) && !basic.includes(tab)) tab='api';
  $('gsConvName').textContent = cv.name;
  $('gsIcon').innerHTML = convAvatarInner(cv);
  $('gsIcon').classList.toggle('story', cv.mode === 'story' && !cv.avatar);
  $('gsName').value = cv.name;
  $('gsWorld').value = cv.world || '';
  $('gsWorldMem').value = $('gsWorldMem').defaultValue = cv.worldMem || '';
  gsKwDraft = kwDraftFrom(cv.worldKeywords);
  renderKwBox($('gsKeywords'), gsKwDraft);
  $('gsPlayer').value = cv.player || '';
  $('gsBreakPrompt').value = cv.breakPrompt || '';
  $('gsModel').value=settings.profiles.some(function(p){return p.id===cv.profileId;})?cv.profileId:'';
  showProfileInfo();
  $('gsWebSearch').checked = cv.webSearch;
  $('gsWebStatus').textContent = settings.webSearch ? '' : '全局联网已关闭。重新开启后将使用此处的选择。';
  $('gsCtxLen').value = normalizeCtxLen(cv.ctxLen) ? String(normalizeCtxLen(cv.ctxLen)) : '';
  $('gsAutoMem').checked = !!cv.autoMemory;
  setTempInputs(cv);
  gsThinkDraft = thinkLevelOf(cv);
  renderThinkLevel();
  gsAvatarDraft = uploadedCover(cv.avatar) ? Object.assign({},cv.avatar) : convDefaultAv(cv);
  setGsAvatarTab(uploadedCover(gsAvatarDraft) ? 'upload' : 'default');
  $('gsAvFile').value = '';
  if(isDm){
    // 填充「智能体」页签：名字 / 头像 / 人设 / 关键词 / 记忆
    var ai = cv.chars && cv.chars[0];
    $('dmName').value = ai ? (ai.name || '') : '';
    $('dmPersona').value = ai ? (ai.persona || '') : '';
    $('dmFirstMes').value = ai ? (ai.firstMes || '') : '';
    $('dmMemory').value = $('dmMemory').defaultValue = ai ? (ai.memory || '') : '';
    dmKwDraft = kwDraftFrom(ai ? ai.keywords : []);
    renderKwBox($('dmKeywords'), dmKwDraft);
    dmAvatarDraft = Object.assign({},personAvatar(ai && ai.avatar));
    setDmAvTab((dmAvatarDraft.mode === 'upload' || dmAvatarDraft.mode === 'url') ? 'upload' : 'emoji');
    $('dmAvFile').value = '';
    $('dmAutoMem').checked = !!cv.autoMemory;
    updateDmPreview();
  }
  $('gsTransferMsg').textContent = isNativeApp() ? '导出时可选择文件夹和文件名，请保留 .json 后缀。' : '';
  updateGsPreview();
  setGsMainTab(tab || (isDm ? 'agent' : 'members'));
  renderGroupMembers();
  resetConfirm();
  updateGsClearInfo();
  $('groupSettingsModal').classList.remove('hidden');
}
function closeGroupSettings(){
  resetSettingsPanel($('groupSettingsModal'));
  resetConfirm();
  $('groupSettingsModal').classList.add('hidden');
}
function saveGroupSettings(){
  var cv = current();
  if(!cv) return;
  if(isPlain(cv) && !$('gsName').value.trim()){setGsMainTab('api');$('gsName').focus();showToast('请填写会话名称');return;}
  if(cv.mode === 'dm'){
    // 「智能体」页签：写回唯一那位 AI
    var ai = cv.chars && cv.chars[0];
    var dmNm = $('dmName').value.trim();
    if(!dmNm && (ai || $('dmPersona').value.trim() || $('dmFirstMes').value.trim() || $('dmMemory').value.trim() || dmKwDraft.length)){
      setGsMainTab('agent'); showToast('请填写智能体名称'); $('dmName').focus(); return;
    }
    if(dmNm){
      if(!ai){
        ai = {id:seq++,present:true,role:'minor',memory:'',lastMemAt:0};
        cv.chars.push(ai);
      }
      ai.name = dmNm.slice(0,12);
      ai.persona = $('dmPersona').value.trim();
      ai.firstMes = $('dmFirstMes').value.trim();
      if($('dmMemory').value !== $('dmMemory').defaultValue) ai.memory = $('dmMemory').value.trim();
      ai.keywords = kwDraftCommit(dmKwDraft);
      if((dmAvatarDraft.mode === 'url' || dmAvatarDraft.mode === 'upload') && !dmAvatarDraft.value) dmAvatarDraft = defaultAvatar();
      ai.avatar = { mode:dmAvatarDraft.mode, value:dmAvatarDraft.value };
    }
    cv.autoMemory = $('dmAutoMem').checked;
    cv.temperature = Number($('dmTemp').value);
  } else {
    cv.autoMemory = !isPlain(cv) && $('gsAutoMem').checked;
    cv.temperature = Number($('gsTemp').value);
  }
  cv.thinkLevel = gsThinkDraft;
  var nm = $('gsName').value.trim();
  if(nm) cv.name = nm.slice(0,20);
  cv.world = $('gsWorld').value.trim();
  if($('gsWorldMem').value !== $('gsWorldMem').defaultValue) cv.worldMem = $('gsWorldMem').value.trim();
  cv.worldKeywords = kwDraftCommit(gsKwDraft);
  cv.player = $('gsPlayer').value.trim();
  cv.breakPrompt = $('gsBreakPrompt').value.trim();
  if($('gsModel').value) cv.profileId=$('gsModel').value;
  else delete cv.profileId;
  cv.apiKey=cv.apiBase=cv.model='';
  delete cv.useGlobalKeyModel;
  cv.webSearch = $('gsWebSearch').checked;
  cv.ctxLen = normalizeCtxLen($('gsCtxLen').value);
  cv.avatar = uploadedCover(gsAvatarDraft) ? gsAvatarDraft : null;
  save(); renderConvList(); renderChatHeader(); renderMsgs(); renderChips();
  closeGroupSettings();
  addNote(settingsLabel(cv)+'已保存。');
}
$('gsModel').addEventListener('change', showProfileInfo);
$('btnGroupSettings').addEventListener('click', function(){ openGroupSettings(); });
$('gsClose').addEventListener('click', closeGroupSettings);
$('gsSave').addEventListener('click', saveGroupSettings);
$('gsTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(b) setGsMainTab(b.dataset.tab);
});
$('gsMemberList').addEventListener('click', function(e){
  var btn = e.target.closest('[data-act]');
  if(!btn) return;
  var row = e.target.closest('.member-row');
  if(!row) return;
  var cv = current();
  var c = getChar(cv, Number(row.dataset.id));
  if(!c) return;
  if(btn.dataset.act === 'edit') openEdit(c);
  else if(btn.dataset.act === 'del') deleteChar(c);
});
$('gsMemberList').addEventListener('change', function(e){
  var input = e.target.closest('[data-act=presence]');
  if(!input) return;
  var row = input.closest('.member-row');
  var cv = current();
  var c = getChar(cv, Number(row.dataset.id));
  if(!c) return;
  c.present = input.checked;
  save(['convs']); updateMemberCount(cv); renderChips(); renderConvList();
  if(!c.present) addNote('「'+c.name+'」已离场，被提及也不会回复。');
});
function deleteChar(c){
  if(!c || c.isTrans) return;   // 「转场」角色不可删除
  openConfirm('删除成员', '确定删除「'+c.name+'」吗？（其在聊天中的历史消息会保留）', function(){
    var cv = current();
    if(!cv) return;
    cv.chars = cv.chars.filter(function(x){ return x.id !== c.id; });
    var i = cv.selectedNext.indexOf(c.id);
    if(i !== -1) cv.selectedNext.splice(i, 1);
    save(); renderGroupMembers(); renderChips(); renderConvList(); renderMsgs();
    addNote('已移除「'+c.name+'」。');
  });
}
$('gsAddChar').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  // The draft is private to the editor; cancelling never creates a member.
  openEdit({id:null,name:'',avatar:defaultAvatar(),persona:'',present:true,memory:'',role:'minor'});
});
$('gsAvTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(!b) return;
  setGsAvatarTab(b.dataset.tab);
  if(b.dataset.tab === 'default'){ gsAvatarDraft = convDefaultAv(current()); $('gsAvFile').value = ''; }
  updateGsPreview();
});
$('gsAvFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  fileToAvatar(f, function(dataUrl){
    if(dataUrl){ gsAvatarDraft = { mode:'upload', value:dataUrl }; updateGsPreview(); }
    else alert('图片读取失败，请换一张试试。');
  });
  this.value = '';
});
$('dmAvTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(!b) return;
  setDmAvTab(b.dataset.tab);
  if(b.dataset.tab === 'upload' && dmAvatarDraft.mode !== 'upload' && !dmAvatarDraft.value) dmAvatarDraft = { mode:'upload', value:'' };
  updateDmPreview();
});
$('dmAvFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  fileToAvatar(f, function(dataUrl){
    if(dataUrl){ dmAvatarDraft = { mode:'upload', value:dataUrl }; updateDmPreview(); }
    else alert('图片读取失败，请换一张试试。');
  });
  this.value = '';
});
$('dmKwAdd').addEventListener('click', function(){
  dmKwDraft.push({ id:seq++, key:'', detail:'' });
  renderKwBox($('dmKeywords'), dmKwDraft);
});
/* ---------- 编辑人物 ---------- */
function selectEmoji(id){
  avatarDraft = portraitAvatar(id);
  updatePreview();
}
function setAvatarTab(tab){
  var tabs = document.querySelectorAll('#avatarTabs button');
  for(var i=0;i<tabs.length;i++) tabs[i].classList.toggle('active', tabs[i].dataset.tab === tab);
  var panes = document.querySelectorAll('#editModal .avatar-editor .tabpane');
  for(var j=0;j<panes.length;j++) panes[j].classList.toggle('hidden', panes[j].dataset.pane !== tab);
}
function updatePreview(){
  markAvatar($('emojiGrid'), avatarDraft);
  $('emPreview').innerHTML = avatarHtml({ avatar:avatarDraft, name:$('emName').value });
}
/* ---------- 上传头像：先裁剪（正方形取景 + 拖动 / 缩放 + 查看原图），再按高分辨率导出 ----------
   输出 320×320：比早先的 128 清晰得多（头像框最大显示约 160px，2 倍屏也够用），
   同时体积可控（不透明图走 JPEG，透明图走 PNG，避免相册照把 localStorage 撑爆）。 */
var AV_CROP_BOX = 240;      // 取景框边长（与 CSS .av-crop-box 一致）
var AV_CROP_OUT = 320;      // 导出边长
var avCrop = null;          // { img, iw, ih, base, zoom, tx, ty, cb }
function avCropEls(){ return { box:$('avCropBox'), img:$('avCropImg'), zoom:$('avCropZoom') }; }
function avCropApply(){
  if(!avCrop) return;
  var e = avCropEls();
  var w = avCrop.iw * avCrop.base * avCrop.zoom;
  var h = avCrop.ih * avCrop.base * avCrop.zoom;
  avCrop.tx = Math.min(0, Math.max(AV_CROP_BOX - w, avCrop.tx));   // 保证图片始终盖满取景框
  avCrop.ty = Math.min(0, Math.max(AV_CROP_BOX - h, avCrop.ty));
  e.img.style.width = w + 'px';
  e.img.style.height = h + 'px';
  e.img.style.transform = 'translate(' + avCrop.tx + 'px, ' + avCrop.ty + 'px)';
}
/* 改变缩放时以取景框中心为锚点，画面不会跳 */
function avCropZoomTo(z){
  if(!avCrop) return;
  var old = avCrop.zoom;
  z = Math.max(1, Math.min(4, z));
  if(z === old) return;
  var cx = (AV_CROP_BOX / 2 - avCrop.tx) / old;   // 取景框中心在「原始缩放」坐标系里的位置
  var cy = (AV_CROP_BOX / 2 - avCrop.ty) / old;
  avCrop.zoom = z;
  avCrop.tx = AV_CROP_BOX / 2 - cx * z;
  avCrop.ty = AV_CROP_BOX / 2 - cy * z;
  avCropApply();
}
function openAvatarCrop(file, cb, isBook){
  if(!file) return;
  var reader = new FileReader();
  reader.onload = function(){
    var dataUrl = String(reader.result || '');
    var img = new Image();
    img.onload = function(){
      if(!img.width || !img.height){ cb(null); return; }
      var base = Math.max(AV_CROP_BOX / img.width, AV_CROP_BOX / img.height);   // 最小缩放：恰好盖满取景框
      var e = avCropEls();
      avCrop = { img:img, iw:img.width, ih:img.height, base:base, zoom:1, tx:0, ty:0, cb:cb };
      e.img.src = dataUrl;
      e.zoom.value = '100';
      avCrop.tx = (AV_CROP_BOX - img.width * base) / 2;   // 初始居中
      avCrop.ty = (AV_CROP_BOX - img.height * base) / 2;
      avCropApply();
      $('avCropModal').querySelector('h3').textContent = isBook ? '裁剪封面' : '裁剪头像';
      $('btnAvCropOrigin').textContent = '查看原图';
      var ob = $('avCropOriginBox');
      ob.classList.add('hidden');
      $('avCropOriginImg').src = dataUrl;
      $('avCropModal').classList.remove('hidden');
    };
    img.onerror = function(){ cb(null); };
    img.src = dataUrl;
  };
  reader.onerror = function(){ cb(null); };
  reader.readAsDataURL(file);
}
function closeAvatarCrop(){
  $('avCropModal').classList.add('hidden');
  $('avCropOriginBox').classList.add('hidden');
  avCrop = null;
}
/* 是否含透明像素：决定导出 PNG（保留透明）还是 JPEG（体积小得多） */
function avCropHasAlpha(img, sx, sy, sw, sh){
  try{
    var c = document.createElement('canvas');
    c.width = 32; c.height = 32;
    var cx = c.getContext('2d');
    cx.drawImage(img, sx, sy, sw, sh, 0, 0, 32, 32);
    var d = cx.getImageData(0, 0, 32, 32).data;
    for(var i = 3; i < d.length; i += 4){ if(d[i] < 250) return true; }
  }catch(e){ return true; }   // 取不到像素（跨域等）时保守用 PNG
  return false;
}
function avCropExport(){
  if(!avCrop) return null;
  var k = avCrop.base * avCrop.zoom;                          // 显示尺寸 = 原始尺寸 × k
  var sx = -avCrop.tx / k, sy = -avCrop.ty / k;
  var sw = AV_CROP_BOX / k, sh = AV_CROP_BOX / k;
  var canvas = document.createElement('canvas');
  canvas.width = AV_CROP_OUT; canvas.height = AV_CROP_OUT;
  var cx = canvas.getContext('2d');
  var alpha = avCropHasAlpha(avCrop.img, sx, sy, sw, sh);
  if(!alpha){ cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, AV_CROP_OUT, AV_CROP_OUT); }   // JPEG 无透明通道，先铺白底
  cx.drawImage(avCrop.img, sx, sy, sw, sh, 0, 0, AV_CROP_OUT, AV_CROP_OUT);
  return alpha ? canvas.toDataURL('image/png') : canvas.toDataURL('image/jpeg', 0.9);
}
/* 所有头像上传（成员 / 群聊 / 私聊 / 角色卡 / 世界书）统一走这里：先裁剪，再回填草稿 */
function fileToAvatar(file, cb, isBook){
  openAvatarCrop(file, function(dataUrl){
    if(dataUrl){ cb(dataUrl); return; }
    cb(null);
  }, isBook);
}
$('avCropZoom').addEventListener('input', function(){ avCropZoomTo(parseInt(this.value, 10) / 100); });
$('btnAvCropOrigin').addEventListener('click', function(){
  var ob = $('avCropOriginBox');
  var show = ob.classList.contains('hidden');
  ob.classList.toggle('hidden', !show);
  this.textContent = show ? '收起原图' : '查看原图';
});
$('btnAvCropCancel').addEventListener('click', closeAvatarCrop);
$('btnAvCropOk').addEventListener('click', function(){
  if(!avCrop) return;
  var cb = avCrop.cb;
  var out = avCropExport();
  closeAvatarCrop();
  if(out) cb(out); else cb(null);
});
(function(){
  var box = $('avCropBox');
  var drag = null;
  box.addEventListener('pointerdown', function(e){
    if(!avCrop) return;
    e.preventDefault();
    drag = { x:e.clientX, y:e.clientY, tx:avCrop.tx, ty:avCrop.ty };
    box.classList.add('dragging');
    if(box.setPointerCapture) try{ box.setPointerCapture(e.pointerId); }catch(err){}
  });
  box.addEventListener('pointermove', function(e){
    if(!drag || !avCrop) return;
    e.preventDefault();
    avCrop.tx = drag.tx + (e.clientX - drag.x);
    avCrop.ty = drag.ty + (e.clientY - drag.y);
    avCropApply();
  });
  function endDrag(){ drag = null; box.classList.remove('dragging'); }
  box.addEventListener('pointerup', endDrag);
  box.addEventListener('pointercancel', endDrag);
  box.addEventListener('pointerleave', endDrag);
})();
/* ---------- 关键词编辑（成员 / 世界观 / 角色卡 / 世界书 通用） ---------- */
var editKwDraft = [], gsKwDraft = [], libKwDraft = [];
function kwRowHtml(k){
  return '<div class="kw-row">' +
    '<div class="kw-head">' +
      '<input type="text" class="kw-key" maxlength="40" placeholder="关键词" value="'+esc(k.key||'')+'">' +
      '<button type="button" class="kw-detail-btn" title="查看或编辑详情">详情</button>' +
      '<button type="button" class="kw-del" title="删除这个关键词">✕</button>' +
    '</div>' +
    '<div class="kw-detail-wrap' + (k._open ? '' : ' hidden') + '">' +
      '<textarea class="kw-detail" rows="3" placeholder="详情：有人提到这个关键词时，会看到这段内容…">'+esc(k.detail||'')+'</textarea>' +
    '</div>' +
  '</div>';
}
function renderKwBox(box, list){
  box.innerHTML = list.length || box.closest('#groupSettingsModal')
    ? list.map(kwRowHtml).join('')
    : '<p class="hint-text kw-empty">还没有关键词。添加关键词后，它被提及时 AI 会先查看详情，再按剧情需要选择性反应。</p>';
}
function bindKwEditor(box, getList, addBtn){
  box.addEventListener('click', function(e){
    var db = e.target.closest('.kw-detail-btn');
    if(db){
      var row = db.closest('.kw-row');
      if(!row) return;
      var list = getList();
      var rows = box.querySelectorAll('.kw-row');
      var i = Array.prototype.indexOf.call(rows, row);
      if(i < 0 || !list[i]) return;
      list[i]._open = !list[i]._open;
      var wasOpen = list[i]._open;
      renderKwBox(box, list);
      if(wasOpen){
        var rows2 = box.querySelectorAll('.kw-row');
        if(rows2[i]){ var ta = rows2[i].querySelector('.kw-detail'); focusSoft(ta); }
      }
      return;
    }
    var del = e.target.closest('.kw-del');
    if(!del) return;
    var row = del.closest('.kw-row');
    if(!row) return;
    var list = getList();
    var rows = box.querySelectorAll('.kw-row');
    var i = Array.prototype.indexOf.call(rows, row);
    if(i < 0 || !list[i]) return;
    var nm = list[i].key || '（未命名）';
    openConfirm('删除关键词', '确定删除关键词「'+nm+'」吗？', function(){ list.splice(i, 1); renderKwBox(box, list); }, true);
    return;
  });
  box.addEventListener('input', function(e){
    var t = e.target;
    if(!t.classList) return;
    var row = t.closest('.kw-row');
    if(!row) return;
    var list = getList();
    var rows = box.querySelectorAll('.kw-row');
    var i = Array.prototype.indexOf.call(rows, row);
    if(i < 0 || !list[i]) return;
    if(t.classList.contains('kw-key')) list[i].key = t.value.trim();
    else if(t.classList.contains('kw-detail')) list[i].detail = t.value;
  });
  addBtn.addEventListener('click', function(){
    var list = getList();
    list.push({ id:seq++, key:'', detail:'' });
    renderKwBox(box, list);
    var rows = box.querySelectorAll('.kw-row');
    if(rows.length){ var k = rows[rows.length-1].querySelector('.kw-key'); focusSoft(k); }
  });
}
function kwDraftFrom(list){
  return (list || []).map(function(k){ return { id:k.id, key:k.key||'', detail:k.detail||'' }; });
}
function kwDraftCommit(list){
  return list.filter(function(k){ return !!(k.key && k.key.trim()); }).map(function(k){
    return { id:k.id, key:k.key, detail:k.detail };
  });
}
function setRoleRadios(c){
  var cv = current();
  var counts = { main:0, minor:0, extra:0 };
  if(cv && cv.chars){ cv.chars.forEach(function(x){ if(!isTransChar(x) && x.id !== c.id) counts[roleOf(x)]++; }); }
  var radio = document.querySelector('input[name="emRole"][value="'+roleOf(c)+'"]');
  if(radio) radio.checked = true;
  var hint = $('emRoleHint');
  if(hint) hint.textContent = '主要角色 '+counts.main+'/10 · 次要角色 '+counts.minor+'/20 · 路人角色 '+counts.extra+'（无上限）';
}
function openEdit(c){
  if(isTransChar(c)){ openTransEdit(c); return; }   // 「转场」只能设转场风格与发言格式
  editCharId = c.id;
  $('emName').value = c.name || '';
  $('emPersona').value = c.persona || '';
  $('emMemory').value = $('emMemory').defaultValue = c.memory || '';
  editKwDraft = kwDraftFrom(c.keywords);
  renderKwBox($('emKeywords'), editKwDraft);
  $('emPresent').checked = !!c.present;
  setRoleRadios(c);
  avatarDraft = Object.assign({},personAvatar(c.avatar));
  var mode = avatarDraft.mode;
  setAvatarTab((mode === 'upload' || mode === 'url') ? 'upload' : 'emoji');
  $('emFile').value = '';
  updatePreview();
  $('editModal').classList.remove('hidden');
}
function closeEdit(){ $('editModal').classList.add('hidden'); }
$('avatarTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(!b) return;
  var tab = b.dataset.tab;
  setAvatarTab(tab);
  if(tab === 'upload' && avatarDraft.mode !== 'upload' && !avatarDraft.value) avatarDraft = { mode:'upload', value:'' };
  updatePreview();
});
$('emFile').addEventListener('change', function(){
  var f = this.files && this.files[0];
  if(!f) return;
  fileToAvatar(f, function(dataUrl){
    if(dataUrl){ avatarDraft = { mode:'upload', value:dataUrl }; updatePreview(); }
    else alert('图片读取失败，请换一张试试。');
  });
  this.value = '';
});
$('emName').addEventListener('input', updatePreview);
$('emSave').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  var creating = editCharId === null;
  var c = creating ? {id:null,memory:'',lastMemAt:0} : getChar(cv, editCharId);
  if(!c) return;
  var name = $('emName').value.trim();
  if(!name){ showToast('请填写姓名'); $('emName').focus(); return; }
  var role = (document.querySelector('input[name="emRole"]:checked')||{}).value || 'minor';
  if(role !== 'extra'){
    var cnt = 0;
    cv.chars.forEach(function(x){ if(!isTransChar(x) && x.id !== c.id && roleOf(x) === role) cnt++; });
    var max = role === 'main' ? 10 : 20;
    if(cnt >= max){ alert(role === 'main' ? '主要角色最多可标记 10 个' : '次要角色最多可标记 20 个'); return; }
  }
  c.name = name;
  c.persona = $('emPersona').value.trim();
  if($('emMemory').value !== $('emMemory').defaultValue) c.memory = $('emMemory').value.trim();
  c.keywords = kwDraftCommit(editKwDraft);
  c.present = $('emPresent').checked;
  c.role = role;
  if(avatarDraft.mode === 'url' && !avatarDraft.value) avatarDraft.mode = 'emoji';
  c.avatar = { mode:avatarDraft.mode, value:avatarDraft.value };
  if(creating){ c.id=seq++; cv.chars.push(c); ensureTransChar(cv); }
  save();
  renderGroupMembers(); renderChips(); renderConvList(); renderMsgs();
  closeEdit();
  addNote(creating ? '已添加「'+name+'」。' : '已更新「'+name+'」的资料。');
});
$('emCancel').addEventListener('click', closeEdit);
/* 绑定三个关键词编辑器（成员 / 世界观 / 角色卡·世界书） */
bindKwEditor($('emKeywords'), function(){ return editKwDraft; }, $('emKwAdd'));
bindKwEditor($('gsKeywords'), function(){ return gsKwDraft; }, $('gsKwAdd'));
bindKwEditor($('libKeywords'), function(){ return libKwDraft; }, $('libKwAdd'));
bindKwEditor($('dmKeywords'), function(){ return dmKwDraft; }, $('dmKwAdd'));

/* ---------- 全局设置 ---------- */
// The first swatch follows the original orange of the current theme.
var messageColors={orange:['橙色',null,null],rose:['玫红','#c83d64','#ff92ac'],purple:['紫色','#7950d5','#c3a3ff'],blue:['蓝色','#2064c7','#86beff'],teal:['青色','#087c76','#69dcc9'],green:['绿色','#397d38','#91d78a']};
function applyReading(size,color){
  var root=document.documentElement;
  size=Math.min(24,Math.max(12,Math.round(Number(size))||15));
  if(!Object.prototype.hasOwnProperty.call(messageColors,color))color='orange';
  root.style.setProperty('--message-size',size+'px');
  root.style.removeProperty('--message-accent');
  var index=root.dataset.theme==='dark'?2:1;
  Object.keys(messageColors).forEach(function(key){
    var b=$('stColors').querySelector('[data-color='+key+']');
    var value=messageColors[key][index];
    if(!value)value=root.dataset.theme==='dark'?'#f08a1e':root.dataset.theme==='scroll'?'#b8531e':'#e07a0f';
    b.style.setProperty('--swatch',value);
    b.setAttribute('aria-pressed',String(key===color));
    if(key===color && key!=='orange')root.style.setProperty('--message-accent',value);
  });
  $('stFontSize').value=size;$('stFontValue').textContent=size+' px';
  $('stColors').dataset.selected=color;
}
Object.keys(messageColors).forEach(function(key){
  var b=document.createElement('button');b.type='button';b.dataset.color=key;
  b.title=messageColors[key][0];b.setAttribute('aria-label',b.title);
  b.onclick=function(){applyReading($('stFontSize').value,key);};$('stColors').append(b);
});
$('stFontSize').addEventListener('input',function(){applyReading(this.value,$('stColors').dataset.selected);});
$('stReadReset').addEventListener('click',function(){applyReading(15,'orange');});
function applyTheme(theme){
  if(theme === 'dark') document.documentElement.setAttribute('data-theme','dark');
  else if(theme === 'scroll') document.documentElement.setAttribute('data-theme','scroll');
  else document.documentElement.removeAttribute('data-theme');
  applyReading(settings.messageSize,settings.messageColor);
  syncStatusBarColor(theme);
}
/* 手机端状态栏 / home 三键的颜色跟随当前主题（三主题各自的底色） */
var THEME_CHROME = { default:'#eef1f6', dark:'#12141a', scroll:'#eee2c8' };
function isNativeApp(){
  try{ return !!(window.Capacitor && window.Capacitor.getPlatform && window.Capacitor.getPlatform() !== 'web'); }catch(e){ return false; }
}
function themeBarsPlugin(){
  if(!isNativeApp()) return null;
  try{
    var C = window.Capacitor;
    if(C.Plugins && C.Plugins.ThemeBars) return C.Plugins.ThemeBars;
    if(typeof C.registerPlugin === 'function') return C.registerPlugin('ThemeBars');
  }catch(e){}
  return null;
}
function syncStatusBarColor(theme){
  var c = THEME_CHROME[theme] || THEME_CHROME['default'];
  var m = document.getElementById('metaTheme');
  if(m) m.setAttribute('content', c);
  var tb = themeBarsPlugin();
  if(!tb) return;
  try{
    var p = tb.setColors({ bg:c, light:(theme !== 'dark') });
    if(p && p.catch) p.catch(function(){});
  }catch(e){}
}
/* 弹窗底部按钮固定：把除标题 / 页签 / 操作栏之外的内容包进可滚动区，按钮永远贴在弹窗底部 */
function fixModalFooters(){
  var isKeep = function(el){
    return el.classList.contains('modal-actions') || el.tagName === 'H3' ||
           el.classList.contains('tabs') || el.classList.contains('panel-header') ||
           el.classList.contains('modal-corner');
  };
  Array.prototype.forEach.call(document.querySelectorAll('.modal'), function(m){
    if(m.classList.contains('flexed')) return;
    var acts = null;
    for(var i=0;i<m.children.length;i++){ if(m.children[i].classList.contains('modal-actions')) acts = m.children[i]; }
    if(!acts) return;   // 没有操作栏的弹窗维持原样
    var body = document.createElement('div');
    body.className = 'modal-body';
    var kids = Array.prototype.slice.call(m.children);
    kids.forEach(function(k){ if(k !== acts && !isKeep(k)) body.appendChild(k); });
    m.insertBefore(body, acts);
    m.classList.add('flexed');
  });
}
function syncThemeBtns(theme){
  var btns = document.querySelectorAll('#stThemeOpts button');
  for(var i=0;i<btns.length;i++) btns[i].classList.toggle('on', btns[i].dataset.theme === theme);
}
/* 所有模型的编辑共用一份草稿，取消/返回不会改变会话正在使用的配置。 */
var profileDrafts=[], editingProfile, defaultDraft, visionRequest;
function validEndpoint(value){
  try{
    var u=new URL(value);
    return /^https?:$/.test(u.protocol) && !u.username && !u.password && !u.search && !u.hash;
  }catch(e){return false;}
}
function providerName(p){
  return validEndpoint(p.apiBase) ? new URL(p.apiBase).host : '未配置接口';
}
function modelSummary(p, withHost){
  return [p.alias && p.model,withHost && providerName(p),p.text && '文本',p.image && '图片',fmtTokens(p.ctxLen || DEFAULT_CTX_LEN)].filter(Boolean).join(' · ');
}
function modelIcon(path){
  return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+path+'"/></svg>';
}
var modelArrow=modelIcon('m6 9 6 6 6-6');
function modelCopy(p,follow,withHost){
  var name=p.alias || p.model || '新模型';
  var desc=follow ? name+' · '+providerName(p) : modelSummary(p,withHost);
  return '<span class="model-copy"><b>'+esc(follow?'跟随默认':name)+'</b><small>'+esc(desc)+'</small></span>';
}
function modelTrigger(button,p,follow){
  button.value=follow?'':p.id;
  button.innerHTML='<span class="model-symbol">'+modelIcon('m12 3 10 5-10 5L2 8zM2 12l10 5 10-5M2 16l10 5 10-5')+'</span>'+modelCopy(p,follow,true)+modelArrow;
  button.title=(follow?'跟随默认 · ':'')+(p.alias || p.model)+' · '+modelSummary(p,true);
}
var modelOwner=null;
function drawModelOptions(){
  var global=modelOwner===$('stProfiles');
  var entries=global?profileDrafts:settings.profiles;
  var main=global?defaultDraft:settings.defaultProfile;
  var q=$('modelSearch').value.trim().toLowerCase();
  var list=$('modelOptions');list.replaceChildren();
  function option(p,follow){
    var id=follow?'':p.id;
    var label=[p.model,p.alias,providerName(p),follow?'跟随默认':id===main?'默认':''].join(' ');
    if(!label.toLowerCase().includes(q))return;
    var b=document.createElement('button');b.type='button';b.className='model-row';b.value=id;
    var active=id===modelOwner.value;
    b.setAttribute('aria-pressed',String(active));
    b.innerHTML=modelCopy(p,follow,true)+(id===main?'<em>默认</em>':'')+(active?modelIcon('m4 12 5 5L20 6'):'');
    list.append(b);
  }
  if(!global)option(profileFor(null),true);
  entries.forEach(function(p){option(p,false);});
  if(!list.childElementCount){var empty=document.createElement('p'); empty.textContent='没有匹配的模型';list.append(empty);}
  list.scrollTop=0;
}
function closeModelDialog(){
  var button=modelOwner;
  modelOwner=null;
  $('modelDialog').classList.add('hidden');
  $('modelOptions').replaceChildren();
  if(button){button.setAttribute('aria-expanded','false');button.focus({preventScroll:true});}
}
function openModelDialog(){
  closePopup();modelOwner=this;
  if(this===$('stProfiles')){readProfileForm();refreshProfileList();}
  this.setAttribute('aria-expanded','true');
  $('modelTitle').textContent=this===$('stProfiles')?'选择默认模型':'选择会话模型';
  $('modelSearch').value='';drawModelOptions();
  $('modelDialog').classList.remove('hidden');
  var current=$('modelOptions').querySelector('[aria-pressed=true]');
  if(current)current.focus(); else $('modelClose').focus();
}
$('stProfiles').addEventListener('click',openModelDialog);
$('gsModel').addEventListener('click',openModelDialog);
$('modelSearch').addEventListener('input',drawModelOptions);
$('modelClose').addEventListener('click',closeModelDialog);
$('modelOptions').addEventListener('click',function(e){
  var b=e.target.closest('button');if(!b || !modelOwner)return;
  if(modelOwner===$('stProfiles')){defaultDraft=b.value;refreshProfileList();}
  else{modelOwner.value=b.value;showProfileInfo();}
  closeModelDialog();
});
$('modelDialog').addEventListener('keydown',function(e){
  if(e.isComposing)return;
  var buttons=Array.from($('modelOptions').querySelectorAll('button'));
  if(e.key==='Escape'){e.preventDefault();closeModelDialog();}
  if(e.key==='Enter' && e.target===$('modelSearch') && buttons.length){e.preventDefault();buttons[0].click();}
  if((e.key==='ArrowDown'||e.key==='ArrowUp') && buttons.length){
    e.preventDefault();var i=buttons.indexOf(e.target);
    buttons[(i<0?(e.key==='ArrowDown'?0:buttons.length-1):i+(e.key==='ArrowDown'?1:-1)+buttons.length)%buttons.length].focus();
  }
  if(e.key==='Tab'){
    var fields=[$('modelClose'),$('modelSearch')].concat(buttons),index=fields.indexOf(e.target);
    e.preventDefault();fields[(index+(e.shiftKey?-1:1)+fields.length)%fields.length].focus();
  }
});
function showProfileInfo(){
  var p=profileFor({profileId:$('gsModel').value});
  modelTrigger($('gsModel'),p,!$('gsModel').value);
  $('gsCtxLen').placeholder='留空跟随模型（'+fmtTokens(p.ctxLen || DEFAULT_CTX_LEN)+'）';
  $('gsCapabilities').textContent=[p.text?'文本':'',p.image?'图片':'',fmtTokens(p.ctxLen || DEFAULT_CTX_LEN)+' 字上下文'].filter(Boolean).join(' · ');
}
function readProfileForm(){
  var p=profileDrafts.find(function(d){return d.id===editingProfile;});
  p.alias=$('stAlias').value.trim();
  p.apiBase=$('stBaseUrl').value.trim() || DEFAULT_BASE;
  p.model=$('stModelText').value.trim();
  p.apiKey=$('stKey').value.trim();
  p.text=$('stText').checked;
  p.image=$('stImage').checked;
  p.ctxLen=normalizeCtxLen($('stCtxLen').value) || DEFAULT_CTX_LEN;
  return p;
}
function refreshProfileList(){
  var editor=$('stEditor'), list=$('stList'), groups=new Map();
  modelTrigger($('stProfiles'),profileDrafts.find(function(p){return p.id===defaultDraft;}),false);
  $('stCount').textContent=profileDrafts.length;
  $('stDefault').textContent=defaultDraft===editingProfile?'当前默认':'设为默认';
  $('stDefault').disabled=defaultDraft===editingProfile;
  $('stRemove').disabled=profileDrafts.length===1;
  profileDrafts.forEach(function(p){
    var key=p.apiBase.replace(/\/+$/,'');
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(p);
  });
  var rows=document.createDocumentFragment();
  groups.forEach(function(group){
    var section=document.createElement('div');section.className='provider-block';
    var head=document.createElement('div');head.className='provider-name';
    head.innerHTML=modelIcon('M4 3h16v7H4zM4 14h16v7H4zM8 6.5h1m-1 11h1')+'<span>'+esc(providerName(group[0]))+'</span>';
    if(group.every(function(p){return p.apiKey===group[0].apiKey;}) && validEndpoint(group[0].apiBase)){
      var add=document.createElement('button'); add.type='button';add.textContent='＋ 同接口添加';
      add.onclick=function(){readProfileForm();addProfile(group[0]);};head.append(add);
    }
    section.append(head);
    group.forEach(function(p){
      var b=document.createElement('button');b.type='button';b.className='model-row';b.value=p.id;
      var expanded=editingProfile===p.id && !editor.hidden;
      b.setAttribute('aria-expanded',String(expanded));b.setAttribute('aria-controls','stEditor');
      b.innerHTML=modelCopy(p,false,false)+(p.id===defaultDraft?'<em>默认</em>':'')+modelArrow;
      b.title=(p.alias || p.model || '新模型')+' · '+modelSummary(p,false);
      b.onclick=function(){readProfileForm();editProfile(p.id,expanded);revealProfile();};
      section.append(b);if(p.id===editingProfile)section.append(editor);
    });
    rows.append(section);
  });
  list.replaceChildren(rows);
}
function revealProfile(){
  var row=$('stEditor').previousElementSibling;
  if(row && row.scrollIntoView)row.scrollIntoView({block:'nearest'});
  if(row)row.focus({preventScroll:true});
}
function editProfile(id,collapsed){
  $('stEditor').hidden=!!collapsed;
  var p=profileDrafts.find(function(d){return d.id===id;});
  editingProfile=id;
  $('settingsView').dispatchEvent(new Event('reset-picker'));
  $('stBaseUrl').value=p.apiBase;
  $('stKey').type='password';
  $('stToggle').textContent='显示';
  $('stKey').value=p.apiKey;
  $('stAlias').value=p.alias;
  $('stModelText').value=p.model;
  $('stImage').checked=p.image;
  $('stText').checked=p.text;
  $('stCtxLen').value=p.ctxLen===DEFAULT_CTX_LEN ? '1M' : String(p.ctxLen);
  refreshProfileList(); resetVisionTest();
}
function addProfile(source){
  var p=makeProfile(source?{apiBase:source.apiBase,apiKey:source.apiKey}:{});
  profileDrafts.push(p);editProfile(p.id);revealProfile();focusSoft(source?$('stModelText'):$('stAlias'));
}
$('stAdd').addEventListener('click',function(){readProfileForm();addProfile();});
$('stFold').addEventListener('click',function(){readProfileForm();editProfile(editingProfile,true);revealProfile();});
$('stDefault').addEventListener('click',function(){
  readProfileForm(); defaultDraft=editingProfile; refreshProfileList();
});
$('stRemove').addEventListener('click',function(){
  var id=editingProfile;
  if(convs.some(function(c){return c.profileId===id;})){
    showToast('有会话正在使用此模型，请先在会话的 API 中切换模型。'); return;
  }
  profileDrafts=profileDrafts.filter(function(p){return p.id!==id;});
  if(id===defaultDraft) defaultDraft=profileDrafts[0].id;
  editProfile(defaultDraft,true);revealProfile();
  showToast('保存设置后才会删除。取消可撤回。');
});
function resetVisionTest(){
  if(visionRequest) visionRequest.abort();
  visionRequest=null;
  $('stVisionTest').disabled=!$('stImage').checked;
  $('stVisionStatus').textContent=$('stImage').checked?'检测会向所选模型发送一张随机数字图，可能产生一次调用费用。':'已关闭图片输入，历史图片仍保存在本机。';
}
['stBaseUrl','stKey','stModelText','stImage'].forEach(function(id){$(id).addEventListener('input',resetVisionTest);});
$('stVisionTest').addEventListener('click',async function(){
  var p=readProfileForm(), status=$('stVisionStatus');
  if(!p.apiKey || !p.model || !validEndpoint(p.apiBase)){status.textContent='请先检查接口地址、API Key 和模型名称。';return;}
  // Only the pixels contain the challenge. Refer back to the first turn for the requested task.
  var code=String(Math.floor(Math.random()*90000)+10000);
  var canvas=document.createElement('canvas'); canvas.width=420; canvas.height=150;
  var ctx=canvas.getContext('2d');
  ctx.fillStyle='white';ctx.fillRect(0,0,420,150);ctx.fillStyle='#15172a';
  ctx.font='bold 96px monospace';ctx.textAlign='center';ctx.fillText(code,210,108);
  var test=core('messages',{cv:{mode:'plain'},history:[
    {speakerId:'user',text:'请读出下一张图中的五位数字，只回答数字。'},
    {speakerId:'assistant',text:'好的，请发图。'},
    {speakerId:'user',text:'按刚才的要求回答。',images:[{url:canvas.toDataURL('image/png')}]}
  ]});
  var ctrl=visionRequest=new AbortController(), timeout=setTimeout(function(){ctrl.abort();},45000);
  this.disabled=true; status.textContent='正在检测识图和上下文理解…';
  try{
    var res=await fetch(p.apiBase.replace(/\/+$/,'')+'/chat/completions',{
      method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+p.apiKey},
      body:JSON.stringify({model:p.model,messages:test,stream:false}),signal:ctrl.signal
    });
    if(!res.ok) throw Error('HTTP '+res.status);
    var reply=await res.json();
    if(visionRequest!==ctrl) return;
    var answer=String(reply.choices[0].message.content || '').trim().replace(/\s+/g,'');
    status.textContent=answer===code ? '识图检测通过，正确读出了 '+code+'。' :
      '检测未通过。图中是 '+code+'，模型返回「'+answer.slice(0,40)+'」。请核对模型是否支持图片。';
  }catch(e){
    if(visionRequest===ctrl) status.textContent='检测未完成，请检查网络、模型权限和图片支持。'+(ctrl.signal.aborted?'请求超时。':/^HTTP /.test(e.message)?e.message:'');
  }finally{
    clearTimeout(timeout);
    if(visionRequest===ctrl){visionRequest=null; this.disabled=false;}
  }
});
var settingsOrigin = 'conv', settingsFromChat = false;
function openSettings(){
  if(panelView === 'settings') return;
  settingsOrigin = panelView;
  settingsFromChat = document.body.classList.contains('chat-open');
  enterMobilePanel();
  showPanelView('settings');
  profileDrafts=settings.profiles.map(makeProfile);
  defaultDraft=settings.defaultProfile;
  editProfile(defaultDraft,profileDrafts.length>1 || !!settings.apiKey);
  $('stWebSearch').checked=settings.webSearch;
  $('stDeepSearch').checked=settings.deepSearch===true;
  $('stDeepSearch').disabled=!settings.webSearch;
  selectOption($('stThinkLevel'),newChatThinkLevel());
  selectOption($('stMotion'),settings.motion);
  $('stHideChipAv').checked = !!settings.hideChipAvatar;
  $('stKeepTop').checked = settings.keepReplyTop !== false;
  applyTheme(settings.theme);
  setStTab('model');
  syncThemeBtns(settings.theme);
}
function closeSettings(){
  showPanelView(settingsOrigin);
  if(settingsFromChat && window.innerWidth <= 780) document.body.classList.add('chat-open');
}
$('stBack').addEventListener('click',closeSettings);
$('btnSettings').addEventListener('click', openSettings);
$('stTabs').addEventListener('click', function(e){
  var b = e.target.closest('button[data-tab]');
  if(b) setStTab(b.dataset.tab);
});
$('stThemeOpts').addEventListener('click', function(e){
  var b = e.target.closest('button[data-theme]');
  if(!b) return;
  var size=$('stFontSize').value,color=$('stColors').dataset.selected;
  applyTheme(b.dataset.theme);
  applyReading(size,color);
  syncThemeBtns(b.dataset.theme);
});
$('stWebSearch').addEventListener('change',function(){$('stDeepSearch').disabled=!this.checked;});
$('stCancel').addEventListener('click', closeSettings);
$('stSave').addEventListener('click', function(){
  var drafts=profileDrafts;
  readProfileForm();
  for(var i=0; i<drafts.length; i++){
    var p=drafts[i];
    if(!p.model || !(p.text || p.image) || !validEndpoint(p.apiBase)){
      setStTab('model'); editProfile(p.id);
      var field=!p.model?'stModelText':!(p.text||p.image)?'stText':'stBaseUrl';
      $(field).focus();
      showToast(!p.model ? '请填写模型名称' : field==='stText' ? '至少选择一种输入能力' : '请填写完整的 HTTP 或 HTTPS 接口地址');
      return;
    }
  }
  var previous=settings;
  settings=Object.assign({},settings,{profiles:drafts,defaultProfile:defaultDraft,webSearch:$('stWebSearch').checked});
  syncProfileDefaults();
  settings.thinkLevel = $('stThinkLevel').querySelector('.on').dataset.lv;
  settings.motion = $('stMotion').querySelector('.on').dataset.motion;
  settings.hideChipAvatar = $('stHideChipAv').checked;
  settings.keepReplyTop = $('stKeepTop').checked;
  settings.deepSearch=$('stDeepSearch').checked;
  settings.messageSize=Number($('stFontSize').value);
  settings.messageColor=$('stColors').dataset.selected;
  var sel = document.querySelector('#stThemeOpts button.on');
  var th = sel && sel.dataset.theme;
  settings.theme = (th === 'dark' || th === 'scroll') ? th : 'default';
  save(['set']);
  if(blockedKeys.set || _lsCache.set !== JSON.stringify(settings)){
    settings=previous; showToast('配置没有保存，请检查本机存储空间。'); return;
  }
  renderChatHeader(); renderChips();
  if(current() && !current().history.length) renderMsgs();
  closeSettings();
  showToast('全局设置已保存');
});
$('stToggle').addEventListener('click', function(){
  var k = $('stKey');
  var show = k.type === 'password';
  k.type = show ? 'text' : 'password';
  this.textContent = show ? '隐藏' : '显示';
});

/* ---------- 总结（压缩上下文） ---------- */
var MIN_SUMMARY_MSGS = 8; // 至少这么多条消息才值得自动总结
function fmtTokens(n){
  if(n>=1000000) return (Math.round(n/10000)/100)+'M';
  if(n >= 1000) return (Math.round(n/100)/10).toString().replace(/\.0$/,'') + 'k';
  return String(n);
}
/* ---------- 真实用量统计：接口回报的 usage 累加到会话上（拿不到才退回估算） ---------- */
function addUsage(cv, j){
  if(!cv || !j || !j.usage) return;
  var i = Number(j.usage.prompt_tokens) || 0;
  var o = Number(j.usage.completion_tokens) || 0;
  if(i <= 0 && o <= 0) return;
  cv.usageIn = (cv.usageIn || 0) + Math.max(0, i);
  cv.usageOut = (cv.usageOut || 0) + Math.max(0, o);
  cv.usageCalls = (cv.usageCalls || 0) + 1;
  cv.usageAt = Date.now();
}
function recordUsage(cv, msg, u){
  if(!cv || !u) return;
  var i = Number(u.prompt_tokens) || 0, o = Number(u.completion_tokens) || 0;
  if(i <= 0 && o <= 0) return;
  msg.usage = { in:i, out:o };
  addUsage(cv, { usage:{ prompt_tokens:i, completion_tokens:o } });
}
function fmtMoney(cost){
  if(!isFinite(cost) || cost <= 0) return '$0';
  if(cost < 0.0001) return '<$0.0001';
  return '$' + cost.toFixed(4).replace(/0+$/,'').replace(/\.$/,'');
}
/* 上下文用量的单位一直是「字数」（estimateContextTokens 返回的是字数，不是 token）。
   为了让「上下文档位 / 自动总结百分比 / 费用」这些数字更准，这里用接口回报的真实
   prompt_tokens 反推「1 字 ≈ 多少 token」，并对每个会话做指数平滑校准（cv.tokRatio）。
   没校准过的会话 ratio=1，与旧行为完全一致。 */
function contextStart(cv){
  return Number.isSafeInteger(cv.contextStart) && cv.contextStart > 0 && cv.contextStart < cv.history.length ? cv.contextStart : 0;
}
function messageChars(m){
  return (m.text || '').length + (m.speaker || '').length +
    (m.attach && m.attach.content || '').length;
}
function recentMessages(cv, limit){
  // Keep the newest question intact, including its attachments. An old
  // summary boundary still takes precedence over a larger model window.
  var left=ctxLenOf(cv)/tokRatioOf(cv), start=contextStart(cv), history=[];
  var hasQuestion=false;
  for(var i=cv.history.length-1; i>=start && history.length<limit; i--){
    var m=cv.history[i];
    if(m.status==='streaming') continue;
    var size=messageChars(m)+4;
    if(hasQuestion && size>left) break;
    if(m.speakerId==='user') hasQuestion=true;
    history.push(m);
    left-=size;
  }
  return history.reverse();
}
function contextChars(cv){
  if(!cv) return 0;
  var chars = 0;
  if(cv.world) chars += cv.world.length;
  if(cv.player) chars += cv.player.length;
  (cv.chars||[]).forEach(function(c){
    if(c.persona) chars += c.persona.length;
    if(c.memory) chars += c.memory.length;
  });
  for(var i=contextStart(cv); i<cv.history.length; i++){
    var m = cv.history[i];
    chars += messageChars(m);
  }
  return Math.max(1, chars);
}
function tokRatioOf(cv){
  var r = cv && cv.tokRatio;
  return (typeof r === 'number' && r > 0.3 && r < 3) ? r : 1;
}
/* 用真实用量校准：chars 是发请求那一刻上下文大约多少字，pt 是接口回报的 prompt_tokens */
function calibrateTokRatio(cv, chars, pt){
  if(!cv) return;
  var ratio=core('calibration',{chars:chars,tokens:pt,ratio:cv.tokRatio});
  if(ratio!==null) cv.tokRatio=ratio;
}
function estimateContextTokens(cv){
  return Math.max(1, Math.round(contextChars(cv) * tokRatioOf(cv)));
}
function updateSummaryBtn(){
  var b = $('btnSummary');
  if(!b) return;
  var cv = current();
  var usage = cv ? ctxPctOf(cv) + '%' : '';
  b.innerHTML = ICON_SUMMARY + '<span>' + usage + '</span>';
  b.setAttribute('aria-label', '上下文占用 ' + usage + '，查看总结');
}
function openSummary(){
  var cv = current();
  if(!cv) return;
  $('sumConvName').textContent = cv.name;
  $('sumContent').value = cv.summary || '';
  $('sumCompressMem').checked = !!cv.compressMem;
  $('sumHint').textContent = '';
  renderSumMode();
  updateSumCtxPct();
  $('summaryModal').classList.remove('hidden');
}
function closeSummary(){ $('summaryModal').classList.add('hidden'); }
function renderSumMode(){
  var cv = current();
  if(!cv) return;
  var opts = document.querySelectorAll('#sumAutoArea .sum-opt');
  for(var i=0;i<opts.length;i++){
    var on = cv.autoSummary === Number(opts[i].dataset.t);
    opts[i].classList.toggle('on', on);
  }
  if(cv.autoSummary){
    $('sumModeText').textContent = '自动总结：上下文达到「上下文长度」的 '+cv.autoSummary+'%（约 '+fmtTokens(autoSumLimit(cv))+' 字）时，发送前自动压缩';
    $('sumAutoArea').classList.remove('hidden');
  } else {
    $('sumModeText').textContent = '手动模式：点「手动总结」立即压缩上下文';
    $('sumAutoArea').classList.add('hidden');
  }
  updateSummaryBtn();
}
/* 调用 DeepSeek API 生成总结（非流式） */
function summarizeContext(cv){
  var sys = '你是「梦语」群聊的上下文总结助手。请把下面这段群聊对话提炼成一段中文总结。要求：\n1. 保留所有关键信息：人物与关系、发生过的重要事件、说过的重要的话、玩家的身份/偏好/决定。\n2. 不要遗漏重要设定，也不要编造对话里没有的内容。\n3. 用要点式、简洁通顺的语句输出，长度控制在原文的十分之一以内。';
  var msgs = [{ role:'system', content:sys }];
  var parts = [];
  if(cv.world) parts.push('【世界观】'+cv.world);
  if(cv.player) parts.push('【玩家设定】'+cv.player);
  (cv.chars||[]).forEach(function(ch){ if(ch.persona) parts.push('【'+ch.name+'】'+ch.persona); });
  if(cv.summary) parts.push('【此前的总结】'+cv.summary);
  var lines = [];
  var through = cv.history.length, revision = historyRevision.get(cv);
  var from = cv.summary && Number.isSafeInteger(cv.summaryThrough) && cv.summaryThrough <= through
    ? Math.max(0,cv.summaryThrough) : contextStart(cv);
  if(from === through) return Promise.reject(new Error('没有新的对话需要总结。'));
  cv.history.slice(from).forEach(function(m){
    if(m.status === 'streaming') return;
    lines.push((m.speakerId === 'user' ? '我' : (m.speaker || '？')) + '：' + m.text);
  });
  parts.push('【对话记录】\n' + lines.join('\n'));
  msgs.push({ role:'user', content: parts.join('\n\n') + '\n\n请输出总结：' });
  var sb = { model: groupModel(cv), messages: msgs, stream:false, temperature:0.3, max_tokens:800 };
  if(isDeepseek(cv)) sb.thinking = { type:'disabled' };
  var sh = { 'Content-Type':'application/json' };
  var sgk = groupKey(cv);
  if(sgk && sgk.trim()) sh['Authorization'] = 'Bearer '+sgk;
  return fetch(apiUrl(cv), {
    method:'POST',
    headers: sh,
    body: JSON.stringify(sb)
  }).then(function(r){
    if(!r.ok) return r.text().then(function(t){ throw new Error('HTTP '+r.status+' '+(t||'').slice(0,200)); }, function(){ throw new Error('HTTP '+r.status); });
    return r.json();
  }).then(function(j){
    addUsage(cv, j);
    var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
    if(typeof content !== 'string' || !content.trim()) throw new Error('模型没有返回总结内容');
    if(revision !== historyRevision.get(cv) || cv.history.length !== through) throw new Error('对话已变化，请重新总结。');
    return content.trim();
  });
}
/* 作者总结不会注入角色提示词。仅移动上下文起点，全文仍可搜索、导出和回看。 */
function applySummary(cv, content){
  cv.summary = content;
  cv.summaryTs = Date.now();
  cv.summaryThrough = cv.history.length;
  cv.contextStart = Math.max(0, cv.history.length - 8);
  save(['convs']);
  if(cv !== current()) return;
  updateSummaryBtn(); updateSumCtxPct();
  $('sumContent').value = cv.summary;
  showToast('上下文已压缩，完整聊天记录已保留。');
}
/* 总结时可选：把每个成员的记忆也压缩一遍（只压缩角色自己的记忆，不掺入作者向的总结）；
   保留重要剧情/关系等关键事实，只精简措辞，不删关键信息、不擅自定义。 */
function compressMemories(cv){
  var jobs = [];
  (cv.chars||[]).forEach(function(c){
    if(c.memory && String(c.memory).trim()) jobs.push({ c:c });
  });
  if(!jobs.length) return Promise.resolve(0);
  var done = 0;
  var chain = Promise.resolve();
  jobs.forEach(function(j){
    chain = chain.then(function(){
      if(memoryJobs.has(j.c)) return;
      var original = j.c.memory;
      var sys = '你是「'+j.c.name+'」，你的人设：\n'+(j.c.persona||'（无）')+'\n\n你当前的记忆：\n'+(j.c.memory||'');
      var msgs = [{ role:'system', content: sys +
        '\n\n请把上面这段「你的记忆」压缩精炼成一份更简短但仍完整的记忆。要求：\n' +
        '1. '+roleInstr(j.c)+'\n' +
        '2. 这段记忆里重要的剧情、关系、关键信息一律保留，只精简措辞、合并同类项；不要删掉关键事实，也不要编造记忆里没有的内容。\n' +
        '3. 直接输出要点式内容，不要任何说明。' }];
      msgs.push({ role:'user', content:'请输出压缩后的记忆：' });
      var b = { model: groupModel(cv), messages: msgs, stream:false, temperature:0, max_tokens: roleTok(j.c) };
      if(isDeepseek(cv)) b.thinking = { type:'disabled' };
      var h = { 'Content-Type':'application/json' };
      var gk = groupKey(cv);
      if(gk && gk.trim()) h['Authorization'] = 'Bearer '+gk;
      return fetch(apiUrl(cv), {
        method:'POST', headers:h, body:JSON.stringify(b)
      }).then(function(r){
        if(!r.ok) throw new Error('HTTP '+r.status);
        return r.json();
      }).then(function(j2){
        addUsage(cv, j2);
        var content = j2.choices && j2.choices[0] && j2.choices[0].message && j2.choices[0].message.content;
        if(typeof content === 'string' && content.trim()){
          if(memoryJobs.has(j.c) || j.c.memory !== original) return;
          j.c.memory = content.trim().slice(0, roleCap(j.c));
          done++;
        }
      }).catch(function(){}); // 单条压缩失败不影响其它
    });
  });
  return chain.then(function(){ if(done) save(); return done; });
}
function doManualSummary(){
  var cv = current();
  if(!cv) return;
  if(generating){ alert('请先等待当前回复结束（或点发送按钮停止）再做总结。'); return; }
  if(missingKey(cv)){ addNote(keyNote(cv)+'（总结也需要 Key）'); return; }
  if(!cv.history.length){ addNote('本群还没有对话，没有可总结的内容。'); return; }
  var btn = $('btnSumManual');
  btn.disabled = true;
  btn.textContent = '总结中…';
  $('sumHint').textContent = '正在调用 AI 生成总结，请稍候…';
  summarizeContext(cv).then(function(content){
    applySummary(cv, content);
    if(cv.compressMem){
      $('sumHint').textContent = '已生成总结，正在压缩角色记忆…';
      return compressMemories(cv).then(function(n){
        $('sumHint').textContent = '已生成总结（'+cv.summary.length+' 字），并压缩了 '+n+' 段角色记忆。完整记录已保留。';
      });
    }
    $('sumHint').textContent = '已生成总结（'+cv.summary.length+' 字），完整记录已保留，仅最近 8 条进入后续上下文。';
  }).catch(function(err){
    $('sumHint').textContent = '总结失败：' + err.message;
  }).finally(function(){
    btn.disabled = false;
    btn.textContent = '手动总结';
  });
}
$('btnSummary').addEventListener('click', openSummary);
$('sumClose').addEventListener('click', closeSummary);
$('sumCompressMem').addEventListener('change', function(){
  var cv = current();
  if(!cv) return;
  cv.compressMem = this.checked;
  save();
  $('sumHint').textContent = this.checked ? '已开启：总结后会把各成员记忆也压缩一遍（主要角色保留更多细节）。' : '已关闭：总结时只压缩上下文，不压缩角色记忆。';
});
$('btnSumManual').addEventListener('click', doManualSummary);
$('btnSumAuto').addEventListener('click', function(){
  $('sumAutoArea').classList.remove('hidden');
  $('sumModeText').textContent = '选择自动总结的阈值：上下文达到后，发送前会自动压缩。';
});
document.querySelectorAll('#sumAutoArea .sum-opt').forEach(function(b){
  b.addEventListener('click', function(){
    var cv = current();
    if(!cv) return;
    cv.autoSummary = Number(b.dataset.t);
    save(); renderSumMode();
    $('sumHint').textContent = '已开启自动总结：上下文达到「上下文长度」的 '+cv.autoSummary+'%（约 '+fmtTokens(autoSumLimit(cv))+' 字）时自动压缩。';
  });
});
$('btnSumAutoOff').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  cv.autoSummary = 0;
  save(); renderSumMode();
  $('sumHint').textContent = '已关闭自动总结，回到手动模式。';
});

/* 点击遮罩关闭 */
document.querySelectorAll('.modal-overlay').forEach(function(ov){
  ov.addEventListener('mousedown', function(e){
    if(e.target === ov){
      if(ov.id === 'modelDialog') closeModelDialog();
      else if(ov.id === 'innPicker') closeInnPicker();
      else if(ov.id === 'confirmModal') resetConfirm();
      else if(ov.id === 'dmCardModal') dmCardReset();
      else ov.classList.add('hidden');
      if(ov.id === 'groupSettingsModal') resetSettingsPanel(ov);
    }
  });
});

/* ---------- 退出确认（安卓系统返回键 · 主页最底层时弹出） ---------- */
$('exitNo').addEventListener('click', function(){ $('exitModal').classList.add('hidden'); });
$('exitYes').addEventListener('click', function(){
  $('exitModal').classList.add('hidden');
  var cap = window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App;
  if(cap && cap.exitApp) cap.exitApp();
  else { try{ window.close(); }catch(e){} showToast('已退出。'); }
});

/* ---------- 安卓系统返回键：和软件自己的返回（⟵）一个作用 ----------
   把系统返回收进应用内返回栈：有弹层先关最上面的弹层 → 关关系图 →
   收起弹出菜单 → 聊天内返回主页列表 → 主页子页退回会话列表 → 列表根层弹「退出确认」。
   只挂到原生 App（Capacitor App 插件 backButton 事件），网页 / 桌面 / 浏览器不劫持返回。 */
function nativeCapApp(){ return window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App; }
function closeOverlayById(ov){
  var id = ov && ov.id;
  if(!ov) return;
  if(id === 'modelDialog'){ closeModelDialog(); return; }
  if(id === 'confirmModal'){ resetConfirm(); return; }
  if(id === 'innPicker'){ closeInnPicker(); return; }
  if(id === 'dmCardModal'){ dmCardReset(); return; }
  if(id === 'groupSettingsModal') resetSettingsPanel(ov);
  ov.classList.add('hidden');
}
function nativeBack(){
  if(popup){ closePopup(); return; }
  // 图片查看是全屏浮层（不是 .modal-overlay），要单独先关掉，否则返回键会直接退出聊天
  var iv = $('imgView');
  if(iv && !iv.classList.contains('hidden')){ closeImgView(); return; }
  if(!$('confirmModal').classList.contains('hidden')){ resetConfirm(); return; }
  var ovs = document.querySelectorAll('.modal-overlay');
  var top = null;
  for(var i=0;i<ovs.length;i++){ if(!ovs[i].classList.contains('hidden')) top = ovs[i]; }   // 有弹层：关最上面那个
  if(top){ closeOverlayById(top); return; }
  if(panelView === 'settings'){ closeSettings(); return; }
  if(relState.open){ closeRel(); return; }
  var fm = $('fabMenu');
  if(fm && !fm.classList.contains('hidden')){ closeFabMenu(); return; }
  var nm = $('newConvMenu');
  if(nm && !nm.classList.contains('hidden')){ nm.classList.add('hidden'); return; }
  if(document.body.classList.contains('chat-open')){ leaveChat(); return; }   // 聊天内 → 返回主页列表
  if(panelView === 'docs' && $('docsView').classList.contains('menu-open')){ toggleDocsNav(false); return; }
  if(panelView === 'log'){ showPanelView('about'); return; }
  if(panelView !== 'conv'){ showPanelView('conv'); return; }   // 主页子页 → 退回会话列表
  $('exitModal').classList.remove('hidden');                   // 主页根层：问是否退出软件
}
var _capApp = nativeCapApp();
if(_capApp && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform()){
  _capApp.addListener('backButton', function(){ nativeBack(); });
}

/* ---------- 关系图 ---------- */
function relNames(cv){
  var names = ['我'];
  (cv.chars || []).forEach(function(c){ if(!isTransChar(c) && c.name && names.indexOf(c.name) === -1) names.push(c.name); });
  // 已设定角色之外，出现在关系里的名字（对话里提到过、被 AI 收录的路人角色）也上环
  (cv.relations || []).forEach(function(e){
    ['a','b'].forEach(function(k){ var n = e && e[k];
      if(typeof n === 'string' && n.trim() && names.indexOf(n) === -1) names.push(n.trim()); });
  });
  return names;
}
function relNodeR(isCenter){ var b = (window.innerWidth <= 780 ? 20 : 16); return isCenter ? b + 4 : b; }
function relRingR(){
  var c = $('relCanvas');
  return Math.min(c.clientWidth || 600, c.clientHeight || 400) * 0.32;
}
function relLayout(center){
  var cv = current();
  var others = relNames(cv).filter(function(n){ return n !== center; });
  var R = relRingR(), N = Math.max(others.length, 1);
  var nodes = [{ name:center, x:0, y:0 }];
  others.forEach(function(n, i){
    var a = (i / N) * 2 * Math.PI - Math.PI / 2;   // 第一个成员放在正上方
    nodes.push({ name:n, x:R * Math.cos(a), y:R * Math.sin(a) });
  });
  return nodes;
}
function relSwitchLayout(newCenter){
  var cv = current();
  var slotOf = {};
  relState.nodes.forEach(function(n, i){ slotOf[n.name] = i; });   // i=0 是中心，环上槽位 = i-1
  var oldCenter = relState.center;
  var others = relNames(cv).filter(function(n){ return n !== newCenter; });
  var R = relRingR(), N = Math.max(others.length, 1);
  var nodes = [{ name:newCenter, x:0, y:0 }];
  others.forEach(function(n, i){
    // 旧中心去点中节点原来的环上槽位，其余成员保持原位（最小移动 → 丝滑）
    var slot = (n === oldCenter)
      ? (slotOf[newCenter] !== undefined ? slotOf[newCenter] - 1 : i)
      : (slotOf[n] !== undefined ? slotOf[n] - 1 : i);
    slot = Math.max(0, Math.min(N - 1, slot));
    var a = (slot / N) * 2 * Math.PI - Math.PI / 2;
    nodes.push({ name:n, x:R * Math.cos(a), y:R * Math.sin(a) });
  });
  return nodes;
}
function relPosOf(name){
  for(var i = 0; i < relState.nodes.length; i++){ if(relState.nodes[i].name === name) return relState.nodes[i]; }
  return null;
}
function relEdgesFor(center){
  var cv = current();
  var byName = {}, isSet = {};
  relState.nodes.forEach(function(n){ byName[n.name] = 1; });
  (cv.chars || []).forEach(function(c){ if(c.name) isSet[c.name] = 1; });
  var stored = {};   // 与 center 有已存关系的另一端 → 关系名
  (cv.relations || []).forEach(function(e){
    var far = (e.a === center) ? e.b : (e.b === center ? e.a : null);
    if(!far || far === center || !byName[far] || !byName[center]) return;
    stored[far] = (e.rel && e.rel.trim()) ? e.rel.trim() : '相识';
  });
  var out = [];
  function push(a, b, rel){ out.push({ a:a, b:b, rel:rel }); }
  if(center === '我'){
    // 「我」与每个已设定角色必连：有已知关系用已知，否则「关系未知」
    (cv.chars || []).forEach(function(c){
      if(!c.name || c.name === '我' || !byName[c.name]) return;
      push('我', c.name, stored[c.name] || '关系未知');
    });
    // 「我」与路人 / 提到过的角色的已存关系
    Object.keys(stored).forEach(function(far){
      if(far === '我' || isSet[far]) return;
      push('我', far, stored[far]);
    });
  } else if(isSet[center] && center !== '我'){
    // 已设定角色为中心：已存关系（排除 center↔我 这一对）+ 保证 center↔我
    Object.keys(stored).forEach(function(far){
      if(far === '我') return;
      push(center, far, stored[far]);
    });
    push(center, '我', stored['我'] || '关系未知');
  } else {
    // 路人 / 提到过的角色为中心：规则照旧，只显示已存关系
    Object.keys(stored).forEach(function(far){ push(center, far, stored[far]); });
  }
  return out;
}
function renderRelGraph(){
  var svg = $('relSvg'), ns = 'http://www.w3.org/2000/svg';
  svg.innerHTML = '';
  relState.lineEls = [];
  relState.labEls = [];
  relState.nodeEls = {};
  // 先画边（在节点下层）：只画线，关系名另外放一层
  relState.edges.forEach(function(e){
    var g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'rel-edge');
    var line = document.createElementNS(ns, 'line');
    line.setAttribute('class', 'rel-edge-line');
    g.appendChild(line);
    relState.lineEls.push(line);
    svg.appendChild(g);
  });
  // 再画节点（盖住线头）；头像模式：圆内嵌角色头像，名字在圆下方；名字模式：圆内直接显示名字
  var nm = settings.relMode === 'name';
  var clipIds = {};
  if(!nm && relState.nodes.some(function(n){ var a = relAvatarOf(n.name); return a && (a.mode === 'url' || a.mode === 'upload') && a.value; })){
    // url 头像裁成圆形（按各档节点半径各建一个 clipPath）
    var seenR = {};
    relState.nodes.forEach(function(n){ seenR[relNodeR(n.name === relState.center)] = 1; });
    Object.keys(seenR).forEach(function(r){
      var id = 'relClip' + r;
      clipIds[r] = id;
      var d = svg.querySelector('defs') || (function(){ var x = document.createElementNS(ns, 'defs'); svg.insertBefore(x, svg.firstChild); return x; })();
      var cp = document.createElementNS(ns, 'clipPath');
      cp.setAttribute('id', id);
      var cc = document.createElementNS(ns, 'circle');
      cc.setAttribute('cx', r); cc.setAttribute('cy', r); cc.setAttribute('r', r);
      cp.appendChild(cc);
      d.appendChild(cp);
    });
  }
  relState.nodes.forEach(function(n){
    var g = document.createElementNS(ns, 'g');
    g.setAttribute('class', 'rel-node ' + (n.name === relState.center ? 'rel-node-center' : 'rel-node-ring') + (nm ? ' rel-node-nm' : ''));
    g.setAttribute('data-name', n.name);
    var c = document.createElementNS(ns, 'circle');
    if(!nm) c.style.stroke = 'none';   // 头像模式：头像盖满圆盘，去掉主题色描边环
    g.appendChild(c);
    var av = null;
    if(!nm){
      av = buildRelAvatar(n.name, relNodeR(n.name === relState.center), clipIds);
      if(av) g.appendChild(av);
    }
    var t = document.createElementNS(ns, 'text');
    t.textContent = n.name;
    g.appendChild(t);
    svg.appendChild(g);
    relState.nodeEls[n.name] = { g:g, c:c, t:t, av:av };
  });
  // 关系名单独放最上层（节点之后追加），否则会被角色头像盖住
  var labLayer = document.createElementNS(ns, 'g');
  labLayer.setAttribute('class', 'rel-lab-layer');
  relState.edges.forEach(function(e){
    var lab = document.createElementNS(ns, 'text');
    lab.setAttribute('class', 'rel-edge-label');
    relLabelLines(e.rel).forEach(function(ln, i){
      var ts = document.createElementNS(ns, 'tspan');
      ts.setAttribute('x', 0);
      ts.setAttribute('dy', i === 0 ? 0 : '1.15em');
      ts.textContent = ln;
      lab.appendChild(ts);
    });
    relState.labEls.push(lab);
    labLayer.appendChild(lab);
  });
  svg.appendChild(labLayer);
}
/* 关系名过长时折成两行（SVG 里手动折行，按中点就近断句） */
function relLabelLines(rel){
  var s = String(rel || '').trim();
  if(s.length <= 6) return [s];
  var mid = Math.ceil(s.length / 2);
  var cut = -1;
  // 优先在中点附近的标点/空格处断行，让两行更自然
  for(var d = 0; d < 4; d++){
    [mid - d, mid + d].forEach(function(i){
      if(cut >= 0 || i <= 1 || i >= s.length) return;
      if('，、。；：· 　'.indexOf(s.charAt(i - 1)) >= 0) cut = i;
    });
    if(cut >= 0) break;
  }
  if(cut < 0) cut = mid;
  return [s.slice(0, cut), s.slice(cut)];
}
function relAvatarOf(name){
  var cv = current();
  if(name === '我') return { mode:'svg', value: ICON_ME, vb:'0 0 24 24' };   // 用户无头像，用描线人物
  for(var i = 0; i < (cv.chars || []).length; i++){
    if(cv.chars[i].name === name){
      var a = displayAvatar(cv.chars[i].avatar);
      if(a && (a.mode === 'svg' || a.mode === 'url' || a.mode === 'upload') && a.value) return a;
      return displayAvatar(defaultAvatar());
    }
  }
  return displayAvatar(npcRoleAvatar(name));   // 对话里提到过、被收录的路人角色
}
function buildRelAvatar(name, r, clipIds){
  var ns = 'http://www.w3.org/2000/svg';
  var a = relAvatarOf(name);
  var g = document.createElementNS(ns, 'g');
  g.setAttribute('class', 'rel-av');
  var size = 2 * r;   // 盖满整块圆盘（含边框），避免露出主题色
  if(a.mode === 'svg' && a.value){
    var s = document.createElementNS(ns, 'svg');
    s.setAttribute('width', size);
    s.setAttribute('height', size);
    s.setAttribute('viewBox', a.vb || '0 0 80 80');   // 显式宽高必须：.av-svg 的 100% 规则不作用于 #relSvg
    s.innerHTML = displaySvg(a.value).replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
    g.appendChild(s);
  } else if((a.mode === 'url' || a.mode === 'upload') && a.value){
    var img = document.createElementNS(ns, 'image');
    img.setAttribute('href', a.value);
    img.setAttribute('width', size);
    img.setAttribute('height', size);
    img.setAttribute('preserveAspectRatio', 'xMidYMid slice');
    if(clipIds[r]) img.setAttribute('clip-path', 'url(#' + clipIds[r] + ')');
    g.appendChild(img);
  }
  return g;
}
function relModeBtn(){
  var b = $('btnRelMode');
  if(!b) return;
  if(settings.relMode === 'name'){
    b.innerHTML = ICON_REL_AV;
    b.title = '切换为头像显示';
  } else {
    b.innerHTML = ICON_REL_TYPE;
    b.title = '切换为名字显示';
  }
}
function updateRelGraph(){
  var v = relState.view;
  var pos = {};
  relState.nodes.forEach(function(n){ pos[n.name] = { x:v.tx + v.k * n.x, y:v.ty + v.k * n.y }; });
  relState.nodes.forEach(function(n){
    var el = relState.nodeEls[n.name];
    if(!el) return;
    var p = pos[n.name];
    var isC = (n.name === relState.center);
    var r = relNodeR(isC);
    el.c.setAttribute('cx', p.x);
    el.c.setAttribute('cy', p.y);
    el.c.setAttribute('r', r);
    el.t.setAttribute('x', p.x);
    if(settings.relMode === 'name'){
      // 名字模式：名字居中于圆内，按长度缩字号（太长会挤到圆外）
      el.t.setAttribute('y', p.y);
      el.t.setAttribute('dominant-baseline', 'central');
      var baseFs = window.innerWidth <= 780 ? 13 : 12;
      el.t.setAttribute('font-size', Math.max(8, Math.min(baseFs, Math.floor(r * 2 * 0.85 / Math.max(2, n.name.length)))));
    } else {
      el.t.setAttribute('y', p.y + r + 13);
      if(el.t.hasAttribute('dominant-baseline')) el.t.removeAttribute('dominant-baseline');
      if(el.t.hasAttribute('font-size')) el.t.removeAttribute('font-size');
    }
    if(el.av) el.av.setAttribute('transform', 'translate(' + (p.x - r) + ' ' + (p.y - r) + ')');
    var connected = relState.edges.some(function(e){ return e.a === n.name || e.b === n.name; });
    el.g.classList.toggle('dim', !isC && !connected);
  });
  relState.edges.forEach(function(e, i){
    var line = relState.lineEls[i], lab = relState.labEls[i];
    if(!line) return;
    var p1 = pos[e.a], p2 = pos[e.b];
    if(!p1 || !p2) return;
    line.setAttribute('x1', p1.x); line.setAttribute('y1', p1.y);
    line.setAttribute('x2', p2.x); line.setAttribute('y2', p2.y);
    var mx = (p1.x + p2.x) / 2, my = (p1.y + p2.y) / 2;
    var dx = p2.x - p1.x, dy = p2.y - p1.y, L = Math.hypot(dx, dy) || 1;
    var px = -dy / L * 10, py = dx / L * 10;
    var labX = mx + px, labY = my + py - 3;
    lab.setAttribute('x', labX);
    lab.setAttribute('y', labY);
    // 两行时让两行整体以连线中点为中轴：首行上移半行
    for(var ti = 0; ti < lab.childNodes.length; ti++){
      var ts = lab.childNodes[ti];
      ts.setAttribute('x', labX);
      ts.setAttribute('dy', ti === 0 ? (lab.childNodes.length > 1 ? '-0.575em' : '0') : '1.15em');
    }
  });
}
function relNodeClick(name){
  if(name === relState.center || relState.anim) return;
  var fromPos = {};
  relState.nodes.forEach(function(n){ fromPos[n.name] = { x:n.x, y:n.y }; });
  var fromView = { tx:relState.view.tx, ty:relState.view.ty, k:relState.view.k };
  var toNodes = relSwitchLayout(name);
  var toPos = {};
  toNodes.forEach(function(n){ toPos[n.name] = { x:n.x, y:n.y }; });
  relState.center = name;
  relState.edges = relEdgesFor(name);
  renderRelGraph();
  var C = { x:$('relCanvas').clientWidth / 2, y:$('relCanvas').clientHeight / 2 };
  var toView = { tx:C.x, ty:C.y, k:fromView.k };
  var t0 = (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  var dur = fullMotion() ? 350 : 1;
  function frame(now){
    var t = Math.min(1, ((now || t0) - t0) / dur);
    var e = t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;   // easeInOutCubic
    relState.view.tx = fromView.tx + (toView.tx - fromView.tx) * e;
    relState.view.ty = fromView.ty + (toView.ty - fromView.ty) * e;
    relState.view.k = fromView.k + (toView.k - fromView.k) * e;
    relState.nodes.forEach(function(n){
      var f = fromPos[n.name], g = toPos[n.name];
      if(!f || !g) return;
      n.x = f.x + (g.x - f.x) * e;
      n.y = f.y + (g.y - f.y) * e;
    });
    updateRelGraph();
    if(t < 1){
      relState.anim = requestAnimationFrame(frame);
    } else {
      relState.anim = null;
      relState.view = toView;
      relState.nodes = toNodes;
      updateRelGraph();
    }
  }
  relState.anim = requestAnimationFrame(frame);
}
function openRel(){
  var cv = current();
  if(!cv){ showToast('还没有打开任何会话。'); return; }
  stopAll();
  relState.open = true;
  relState.center = '我';
  $('relView').classList.remove('hidden');
  $('relNote').classList.add('hidden');
  relModeBtn();
  relState.nodes = relLayout('我');
  relState.edges = relEdgesFor('我');
  relState.view = { tx:$('relCanvas').clientWidth / 2, ty:$('relCanvas').clientHeight / 2, k:1 };
  renderRelGraph();
  updateRelGraph();
  if(Array.isArray(cv.relations) && cv.relations.length){
    // 已有关系：如果剧情已明显推进（对话新增较多），自动重新分析，让关系网跟着剧情长出来，避免一直停在稀疏的几条线
    var grew = (cv.history || []).length - (cv.relationsAt || 0);
    if(grew < 30) return;
    if(missingKey(cv)) return;
    analyzeRelations(cv, true);
    return;
  }
  if(missingKey(cv)){
    $('relNote').textContent = keyNote(cv);
    $('relNote').classList.remove('hidden');
  } else {
    analyzeRelations(cv, true);
  }
}
function closeRel(){
  if(relState.anim){ cancelAnimationFrame(relState.anim); relState.anim = null; }
  relState.open = false;
  $('relView').classList.add('hidden');
}
function relCandidates(cv){
  var names = ['我'];
  (cv.chars || []).forEach(function(c){ if(!isTransChar(c) && c.name && names.indexOf(c.name) === -1) names.push(c.name); });
  return names;
}
function applyRelations(cv, edges){
  var corpus = (cv.history||[]).filter(function(m){return m.status!=='streaming';})
    .map(function(m){return (m.speaker||'')+(m.text||'');}).join('');
  var out = core('relations',{edges:edges,names:relCandidates(cv),corpus:corpus});
  cv.relations = out;
  cv.relationsTs = Date.now();
  cv.relationsAt = (cv.history || []).length;   // 记录分析时的对话长度，剧情推进后再自动重析
  save();
  return out;
}
function parseEdges(raw, cv){
  var arr = null;
  if(typeof raw === 'string'){
    try{ arr = JSON.parse(raw); }catch(e){}
    if(!Array.isArray(arr)){
      var m = raw.match(/\[[\s\S]*\]/);   // 抗 markdown 围栏 / 散文 / 截断
      if(m){ try{ arr = JSON.parse(m[0]); }catch(e2){} }
    }
  } else if(Array.isArray(raw)){
    arr = raw;
  }
  return applyRelations(cv, arr);
}
function analyzeRelations(cv, auto){
  if(relState.analyzing) return;
  if(missingKey(cv)){ showToast(keyNote(cv)); return; }
  relState.analyzing = true;
  $('relAnalyzing').classList.remove('hidden');
  $('btnRelAnalyze').disabled = true;
  var names = relCandidates(cv);   // 候选名单与 relNames 分离：不含旧关系里的路人名
  var msgs = [{ role:'system', content:'你是「梦语」的关系分析助手。请根据给出的群聊记录，分析各角色之间的人物关系。' }];
  var parts = [];
  if(cv.world) parts.push('【世界观】'+cv.world);
  if(cv.player) parts.push('【玩家设定】'+cv.player);
  (cv.chars || []).forEach(function(ch){ if(!isTransChar(ch) && ch.persona) parts.push('【'+ch.name+'】'+ch.persona); });
  if(cv.summary) parts.push('【此前的总结】'+cv.summary);
  var lines = [];
  (cv.history || []).forEach(function(m){
    if(m.status === 'streaming') return;
    lines.push((m.speakerId === 'user' ? '我' : (m.speaker || '？')) + '：' + m.text);
  });
  parts.push('【对话记录】\n' + (lines.length ? lines.join('\n') : '（暂无对话）'));
  var instr = '请从上面的记录里判断人物之间的关系。要求：\n' +
    '1. 「我」（用户）与每个已设定的角色之间都存在一条关系：能判断出具体关系就写具体关系名（如：好友、兄妹、敌人、恋人、师徒、同事等）；判断不出就写「关系未知」。\n' +
    '2. 其他角色之间，只要记录里两人有过任何交集（直接对话、合作、冲突、互相提到、共同行动等），就输出他们之间的关系（如：敌人、兄弟、师徒、恋人、同事、朋友、兄妹等）；主要角色之间有明显交集的重要关系尽量都连出来。确实没有任何交集、关系不明的人物之间才不要输出关系。\n' +
    '3. 人物名字可以从「' + names.join('、') + '」里选，不要发明新名字；另外，如果对话里提到过其他有明显戏份的角色（例如某场戏里的重要配角），也可以把名字写进关系（名字必须来自对话记录原文，长度不超过 8 个字）；但只露一面、几乎没剧情的路人不要写。每条关系包含两个不同的人物。\n' +
    '4. 只输出一个 JSON 数组，不要任何说明文字，格式为 [{"a":"角色A","b":"角色B","rel":"关系名"}]；没有关系就输出 []。';
  msgs.push({ role:'user', content: parts.join('\n\n') + '\n\n' + instr });
  var rb = { model: groupModel(cv), messages: msgs, stream:false, temperature:0.3, max_tokens:1200 };   // 关系较多时避免截断导致只画出少数几条
  if(isDeepseek(cv)) rb.thinking = { type:'disabled' };
  var rh = { 'Content-Type':'application/json' };
  var rgk = groupKey(cv);
  if(rgk && rgk.trim()) rh['Authorization'] = 'Bearer ' + rgk;
  fetch(apiUrl(cv), { method:'POST', headers:rh, body:JSON.stringify(rb) })
    .then(function(r){
      if(!r.ok) return r.text().then(function(){ throw new Error('HTTP ' + r.status); }, function(){ throw new Error('HTTP ' + r.status); });
      return r.json();
    })
    .then(function(j){
      var content = j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content;
      if(typeof content !== 'string' || !content.trim()) throw new Error('empty');
      applyRelations(cv, parseEdges(content, cv));
      showToast(auto ? '已自动分析出人物关系' : '已重新分析');
      if(!$('relView').classList.contains('hidden')){
        relState.center = '我';
        relState.nodes = relLayout('我');
        relState.edges = relEdgesFor('我');
        relState.view = { tx:$('relCanvas').clientWidth / 2, ty:$('relCanvas').clientHeight / 2, k:1 };
        renderRelGraph(); updateRelGraph();
      }
    })
    .catch(function(){ showToast('关系分析失败，请稍后再试'); })   // 分析失败保留旧关系
    .then(function(){
      relState.analyzing = false;
      $('relAnalyzing').classList.add('hidden');
      $('btnRelAnalyze').disabled = false;
    });
}
/* 缩放 / 平移（Pointer Events 单指平移 + 双指捏合，滚轮以光标为中心缩放） */
function relWheel(e){
  if(relState.anim) return;
  e.preventDefault();
  var r = $('relSvg').getBoundingClientRect();
  var mx = e.clientX - r.left, my = e.clientY - r.top;
  var k0 = relState.view.k;
  var k2 = Math.max(REL_K_MIN, Math.min(REL_K_MAX, k0 * Math.exp(-e.deltaY * 0.0015)));
  var f = k2 / k0;
  relState.view.tx = mx - (mx - relState.view.tx) * f;
  relState.view.ty = my - (my - relState.view.ty) * f;
  relState.view.k = k2;
  updateRelGraph();
}
function relPnt(e){ return { x:e.clientX, y:e.clientY }; }
function relDown(e){
  if(relState.anim) return;
  relState.pointers[e.pointerId] = relPnt(e);
  var svg = $('relSvg');
  if(typeof svg.setPointerCapture === 'function'){
    try{ svg.setPointerCapture(e.pointerId); }catch(err){}
  }
  var ids = Object.keys(relState.pointers);
  if(ids.length === 1){
    relState.drag = true;
    relState.moved = false;
    relState.dragFrom = { x:e.clientX, y:e.clientY, tx:relState.view.tx, ty:relState.view.ty };
    var n = (e.target && e.target.closest) ? e.target.closest('.rel-node') : null;
    relState.downName = n ? n.getAttribute('data-name') : null;
    svg.classList.add('dragging');
  } else if(ids.length === 2){
    relState.drag = false; relState.downName = null;
    svg.classList.remove('dragging');
    var p = ids.map(function(id){ return relState.pointers[id]; });
    relState.pinch = {
      d0:Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y),
      m0:{ x:(p[0].x + p[1].x) / 2, y:(p[0].y + p[1].y) / 2 },
      k0:relState.view.k, tx0:relState.view.tx, ty0:relState.view.ty
    };
  }
}
function relMove(e){
  if(relState.anim) return;
  if(!relState.pointers[e.pointerId]) return;
  relState.pointers[e.pointerId] = relPnt(e);
  var ids = Object.keys(relState.pointers);
  if(ids.length === 1 && relState.drag){
    var dx = e.clientX - relState.dragFrom.x, dy = e.clientY - relState.dragFrom.y;
    if(Math.abs(dx) + Math.abs(dy) > 6) relState.moved = true;
    relState.view.tx = relState.dragFrom.tx + dx;
    relState.view.ty = relState.dragFrom.ty + dy;
    updateRelGraph();
  } else if(ids.length === 2 && relState.pinch){
    var p = ids.map(function(id){ return relState.pointers[id]; });
    var d = Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y);
    var m = { x:(p[0].x + p[1].x) / 2, y:(p[0].y + p[1].y) / 2 };
    var k2 = Math.max(REL_K_MIN, Math.min(REL_K_MAX, relState.pinch.k0 * (d / relState.pinch.d0)));
    var f = k2 / relState.pinch.k0, m0 = relState.pinch.m0;
    relState.view.tx = m0.x - (m0.x - relState.pinch.tx0) * f + (m.x - m0.x);
    relState.view.ty = m0.y - (m0.y - relState.pinch.ty0) * f + (m.y - m0.y);
    relState.view.k = k2;
    updateRelGraph();
  }
}
function relUp(e){
  delete relState.pointers[e.pointerId];
  var ids = Object.keys(relState.pointers);
  if(ids.length === 0){
    if(relState.drag && !relState.moved && relState.downName && relState.downName !== relState.center){
      relNodeClick(relState.downName);
    }
    relState.drag = false; relState.downName = null;
    $('relSvg').classList.remove('dragging');
  }
  if(ids.length < 2) relState.pinch = null;
}
$('btnBackRel').addEventListener('click', closeRel);
$('btnRelAnalyze').addEventListener('click', function(){ var cv = current(); if(!cv) return; analyzeRelations(cv, false); });
$('btnRelMode').addEventListener('click', function(){
  settings.relMode = settings.relMode === 'avatar' ? 'name' : 'avatar';
  save();
  relModeBtn();
  renderRelGraph();
  updateRelGraph();
});
$('relView').addEventListener('click', function(e){ if(e.target === $('relView')) closeRel(); });   // 点遮罩关闭
(function(){
  var svg = $('relSvg');
  svg.addEventListener('wheel', relWheel, { passive:false });
  svg.addEventListener('pointerdown', relDown);
  svg.addEventListener('pointermove', relMove);
  svg.addEventListener('pointerup', relUp);
  svg.addEventListener('pointercancel', relUp);
})();

/* ---------- 启动 ---------- */
function renderGlobal(){
  renderConvList();
  renderChips();
  renderMsgs();
}
/* ================= 人物详情（只读）：点消息里的 AI 头像 / 名字查看，不给编辑 ================= */
function charRoleLabel(role){ return role === 'main' ? '主要角色' : role === 'extra' ? '路人角色' : '次要角色'; }
function setCvmText(el, txt, emptyText){
  var s = (txt || '').trim();
  el.textContent = s || (emptyText || '');
  el.classList.toggle('empty', !s);
}
function renderCvmKw(cv, list){
  var box = $('cvmKeywords');
  list = (list || []).filter(function(k){ return k && (k.key || k.detail); });
  if(!list.length){ box.innerHTML = '<div class="cvm-text empty">（还没有关键词）</div>'; return; }
  box.innerHTML = list.map(function(k){
    return '<div class="cvm-kw-row"><b>'+esc(k.key || '（未命名）')+'</b>' +
      (k.detail ? '<br><span>'+esc(k.detail)+'</span>' : '') + '</div>';
  }).join('');
}
function openCharView(speakerId, npcName){
  var cv = current();
  if(!cv) return;
  var c = getChar(cv, speakerId);
  if(isTransChar(c)){
    $('cvmAvatar').innerHTML = avatarHtml(c);
    $('cvmName').textContent = TRANS_NAME;
    $('cvmTags').innerHTML = '<span class="cvm-tag on">剧情转场</span>';
    setCvmText($('cvmPersona'),
      '这不是故事里的角色：在「下轮对话」里选中它，就是开启剧情转场——它会第一个回复，把上一段剧情平滑地过渡到下一段。\n\n转场风格：' + transStyleOf(c) + '\n发言格式：' + transFormatOf(c),
      '');
    setCvmText($('cvmMemory'), '', '（转场不记记忆）');
    renderCvmKw(cv, []);
    $('charViewModal').classList.remove('hidden');
    return;
  }
  if(c){
    $('cvmAvatar').innerHTML = avatarHtml(c);
    $('cvmName').textContent = c.name || 'AI';
    $('cvmTags').innerHTML = '<span class="cvm-tag">'+charRoleLabel(c.role)+'</span>' +
      '<span class="cvm-tag'+(c.present ? ' on' : '')+'">'+(c.present ? '在场' : '不在场')+'</span>' +
      (cv.mode === 'dm' ? '<span class="cvm-tag on">私聊对象</span>' : '');
    setCvmText($('cvmPersona'), c.persona, '（还没有写人设）');
    setCvmText($('cvmMemory'), c.memory, '（还没有记忆）');
    renderCvmKw(cv, c.keywords);
  } else {
    if(!npcName) return;
    $('cvmAvatar').innerHTML = avatarHtml({ avatar: npcRoleAvatar(npcName) });
    $('cvmName').textContent = npcName;
    $('cvmTags').innerHTML = '<span class="cvm-tag">剧情里提到的角色</span>';
    setCvmText($('cvmPersona'), '', '（TA 没有独立角色卡：这是剧情里提到、被记录下来的角色。）');
    setCvmText($('cvmMemory'), '', '（暂无）');
    renderCvmKw(cv, []);
  }
  $('charViewModal').classList.remove('hidden');
}
function closeCharView(){ $('charViewModal').classList.add('hidden'); }
$('cvmClose').addEventListener('click', closeCharView);
$('msgList').addEventListener('click', function(e){
  if(isPlain(current())) return;
  var hit = e.target.closest('.msg .avatar, .msg .name');
  if(!hit) return;
  var wrap = hit.closest('.msg[data-id]');
  if(!wrap) return;
  var m = findMsg(current(), Number(wrap.dataset.id));
  if(!m || m.speakerId === 'user') return;   // 「我」自己的头像不打开详情
  openCharView(m.speakerId, m.npcRole || m.speaker);
});

/* ================= 私聊开场白：在设置里写好，点「重发开场白」立刻发一条 ================= */
$('btnDmFirstMes').addEventListener('click', function(){
  var cv = current();
  var ai = cv && cv.chars && cv.chars[0];
  if(!cv || !ai){ showToast('请先填写智能体名称并保存。'); return; }
  ai.firstMes = $('dmFirstMes').value.trim();
  if(!ai.firstMes){ showToast('请先在上面写好开场白。'); return; }
  save();
  sendFirstMes(cv, ai);
  closeGroupSettings();
  showToast('已发出「' + ai.name + '」的开场白。');
});

/* ================= 剧情转场：只有「转场风格」和「发言格式」两个设置 ================= */
var transEditId = null;
function openTransEdit(c){
  if(!isTransChar(c)) return;
  transEditId = c.id;
  $('transStyle').value = c.transStyle || '';
  $('transFormat').value = c.transFormat || '';
  $('transModal').classList.remove('hidden');
}
function closeTransEdit(){ $('transModal').classList.add('hidden'); transEditId = null; }
$('transReset').addEventListener('click', function(){
  $('transStyle').value = '';
  $('transFormat').value = '';
  showToast('已清空，保存后回到默认的转场风格与发言格式。');
});
$('transSave').addEventListener('click', function(){
  var cv = current();
  var c = cv ? getChar(cv, transEditId) : null;
  if(!c){ closeTransEdit(); return; }
  c.transStyle = $('transStyle').value.trim();
  c.transFormat = $('transFormat').value.trim();
  save();
  closeTransEdit();
  showToast('转场设置已保存：在「下轮对话」里选中「转场」时生效。');
});

/* ================= 上下文长度：总结的百分比按它计算 ================= */
var DEFAULT_CTX_LEN = 1000000;
/* 上下文长度：支持填 128000 / 128k / 1m（大小写、空格都行），单位是字（约等于一个汉字算一个字） */
function normalizeCtxLen(v){ return core('contextLimit', v); }
function globalCtxLen(){ return normalizeCtxLen(settings.ctxLen) || DEFAULT_CTX_LEN; }
function ctxLenOf(cv){ return normalizeCtxLen(cv && cv.ctxLen) || profileFor(cv).ctxLen || DEFAULT_CTX_LEN; }
/* 自动总结阈值：按「上下文长度」的百分比（50 / 75 / 100），不再用绝对值 */
function autoSumLimit(cv){ return Math.round(ctxLenOf(cv) * (cv && cv.autoSummary ? cv.autoSummary : 0) / 100); }
function ctxPctOf(cv){
  if(!cv) return 0;
  var lim = ctxLenOf(cv);
  if(!lim) return 0;
  return Math.round(estimateContextTokens(cv) / lim * 1000) / 10;   // 保留一位小数
}
function updateSumCtxPct(){
  var el = $('sumCtxPct');
  if(!el) return;
  var cv = current();
  var pct = cv ? ctxPctOf(cv) : 0;
  el.textContent = '上下文 ' + (pct >= 100 ? Math.round(pct) : pct.toFixed(1).replace(/\.0$/, '')) + '%';
  el.classList.toggle('warn', pct >= 70 && pct < 100);
  el.classList.toggle('full', pct >= 100);
}

/* ================= 剧情日历：日期推导 / 推进 / 日历弹窗 ================= */
var WEEK_CN = ['日','一','二','三','四','五','六'];
function pad2(n){ return (n < 10 ? '0' : '') + n; }
function dateToStr(y, m, d){ return y + '-' + pad2(m) + '-' + pad2(d); }
function parseDate(s){
  var m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(String(s || '').trim());
  if(!m) return null;
  var y = +m[1], mo = +m[2], d = +m[3];
  if(y < 1 || y > 9999 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  var dim = new Date(y, mo, 0).getDate();
  if(d > dim) return null;
  return { y:y, m:mo, d:d };
}
function todayStr(){ var t = new Date(); return dateToStr(t.getFullYear(), t.getMonth() + 1, t.getDate()); }
function weekdayOf(o){ return new Date(o.y, o.m - 1, o.d).getDay(); }
function dateText(s){ var o = parseDate(s); return o ? (o.y + '年' + o.m + '月' + o.d + '日') : ''; }
function calFullText(s){ var o = parseDate(s); return o ? (dateText(s) + '（星期' + WEEK_CN[weekdayOf(o)] + '）') : ''; }
function addDaysStr(s, n){
  var o = parseDate(s);
  if(!o) return todayStr();
  var t = new Date(o.y, o.m - 1, o.d + n);
  return dateToStr(t.getFullYear(), t.getMonth() + 1, t.getDate());
}
function daysBetweenStr(a, b){
  var A = parseDate(a), B = parseDate(b);
  if(!A || !B) return 0;
  return Math.round((new Date(B.y, B.m - 1, B.d) - new Date(A.y, A.m - 1, A.d)) / 86400000);
}
/* 角色提示词里的「时间与日期」块：让角色按日期与星期行事 */
function dateBlock(cv){
  if(!cv || !parseDate(cv.calDate)) return '';
  return '\n\n【时间与日期】\n' +
    '1. 故事现在的时间是：' + calFullText(cv.calDate) + '。往后发生的事都在这条时间线上。\n' +
    '2. 你要按这个日期和星期安排自己的言行：工作日 / 周末 / 节假日、白天还是夜晚、什么季节，都要符合常识。例如身份是学生，周末和假期就不该在上学；周五傍晚可以感叹「终于到周末了」；深夜该犯困、店家该打烊。\n' +
    '3. 剧情里明确说了过去多久（如「三天后」「翌日清晨」「一周过去」），就按那个时间理解，不要一直停在同一天。';
}
/* 从最近的用户消息里读「过了多久」：本地先推进（立刻见效），后台再让 AI 校正 */
var CN_NUM = { 零:0, 一:1, 两:2, 二:2, 三:3, 四:4, 五:5, 六:6, 七:7, 八:8, 九:9, 十:10 };
function cnNum(s){
  s = String(s || '');
  if(/^\d+$/.test(s)) return parseInt(s, 10);
  if(s === '半') return 0.5;
  if(s === '十') return 10;
  if(s.length === 1) return (s in CN_NUM) ? CN_NUM[s] : NaN;
  if(s.length === 2){
    if(s[0] === '十') return 10 + (CN_NUM[s[1]] || 0);       // 十三
    if(s[1] === '十') return (CN_NUM[s[0]] || 0) * 10;       // 三十
  }
  if(s.length === 3 && s[1] === '十') return (CN_NUM[s[0]] || 0) * 10 + (CN_NUM[s[2]] || 0);   // 二十三
  return NaN;
}
function heuristicDateShift(cv, text){
  if(!parseDate(cv.calDate)) return 0;
  var t = String(text || '');
  var NUM = '(\\d+|[零一两二三四五六七八九十]+|半)';
  var m = new RegExp(NUM + '\\s*(天|日|个月|月|年|周|星期|礼拜)\\s*(后|之后|以后|过去|过去了)').exec(t);
  if(m){
    var n = cnNum(m[1]);
    if(!isFinite(n)) return 0;
    if(m[2] === '年') return Math.round(n * 365);
    if(m[2] === '个月' || m[2] === '月') return Math.round(n * 30);
    if(m[2] === '周' || m[2] === '星期' || m[2] === '礼拜') return Math.round(n * 7);
    return Math.round(n);
  }
  if(/(翌日|次日|第二天|隔天|转天|第二天一早|第二天早上|隔日)/.test(t)) return 1;
  if(/(半个月后|半月后)/.test(t)) return 15;
  if(/(一周后|一星期后|过了一周|一周过去|一周之后|过了两周)/.test(t)) return 7;
  if(/(一个月后|过了一个月|一月之后)/.test(t)) return 30;
  if(/(一年后|过了一年|一年之后)/.test(t)) return 365;
  return 0;
}
function setCalDate(cv, ds, noteText){
  if(!cv || !parseDate(ds)) return;
  var changed = cv.calDate !== ds;
  cv.calDate = ds;
  save();
  if(changed && noteText) addNote(noteText);
}
/* 首次确定日期：按角色卡 / 世界书推导；模型答不上来就用真实今天 */
function ensureCalDate(cv){
  if(!cv || parseDate(cv.calDate)) return Promise.resolve(cv && cv.calDate);
  cv.calDate = todayStr();   // 先兜底，避免界面空着
  save();
  if(missingKey(cv)) return Promise.resolve(cv.calDate);
  var info = '世界观：' + (cv.world || '（无）');
  var names = (cv.chars || []).map(function(c){ return c.name + '：' + (c.persona || '').slice(0, 120); }).join('\n');
  if(names) info += '\n角色卡：\n' + names;
  var msgs = [
    { role:'system', content:'你是「梦语」的剧情时间助手，负责判断一段故事开始于哪一天。只输出一个日期，不要任何说明。' },
    { role:'user', content: info + '\n\n请判断这段故事开始时是几月几号：如果设定里明确提到年代 / 年份 / 日期，就用那个时间；如果只提到季节，就用那个季节的某一天（今天的月日不需要相同）；如果完全没有提到时间，就用真实的今天。只按「YYYY-MM-DD」格式输出一行日期，例如 1987-06-14。' }
  ];
  var b = { model: groupModel(cv), messages: msgs, stream:false, temperature:0, max_tokens:24 };
  if(isDeepseek(cv)) b.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey(cv);
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  return fetch(apiUrl(cv), { method:'POST', headers:hd, body:JSON.stringify(b) })
    .then(function(r){ return r.json(); })
    .then(function(j){
      addUsage(cv, j);
      var txt = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      var m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(txt);
      var ds = m ? dateToStr(+m[1], +m[2], +m[3]) : '';
      if(parseDate(ds) && ds !== cv.calDate){
        cv.calDate = ds;
        save();
      }
      addNote('剧情日期已确定为 ' + calFullText(cv.calDate) + '，可在「时间线 → 日历」里查看或修改。');
      return cv.calDate;
    })
    .catch(function(){ return cv.calDate; });
}
/* 后台按剧情推进日期（每若干条消息一次，静默） */
var calBusy = {};
function advanceCalDate(cv){
  if(!cv || !parseDate(cv.calDate) || calBusy[cv.id]) return;
  if(missingKey(cv)) return;
  calBusy[cv.id] = true;
  var ctx = cv.history.slice(-25).filter(function(m){ return m.status !== 'streaming'; }).slice(-24);
  if(!ctx.length){ calBusy[cv.id] = false; return; }
  var lines = ctx.map(function(m){ return (m.speakerId === 'user' ? '我' : msgLabel(m)) + '：' + String(m.text || '').slice(0, 200); }).join('\n');
  var msgs = [
    { role:'system', content:'你是「梦语」的剧情时间助手。你只负责判断剧情推进到了哪一天，不要扮演任何角色。' },
    { role:'user', content:'故事当前的日期是 ' + cv.calDate + '（' + calFullText(cv.calDate) + '）。\n\n下面是最近的对话：\n' + lines +
      '\n\n请判断：按剧情推进，故事现在应该是哪一天？如果对话里明确说了过去多久（如「三天后」「翌日」「一周过去」），就照那个时间往后推；如果只是同一段连续对话，就还是原日期。只输出一行「YYYY-MM-DD」，不要任何说明。' }
  ];
  var b = { model: groupModel(cv), messages: msgs, stream:false, temperature:0, max_tokens:24 };
  if(isDeepseek(cv)) b.thinking = { type:'disabled' };
  var hd = { 'Content-Type':'application/json' };
  var gk = groupKey(cv);
  if(gk && gk.trim()) hd['Authorization'] = 'Bearer ' + gk;
  fetch(apiUrl(cv), { method:'POST', headers:hd, body:JSON.stringify(b) })
    .then(function(r){ return r.json(); })
    .then(function(j){
      addUsage(cv, j);
      var txt = (j && j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '';
      var m = /(\d{4})-(\d{1,2})-(\d{1,2})/.exec(txt);
      if(!m) return;
      var ds = dateToStr(+m[1], +m[2], +m[3]);
      if(parseDate(ds) && ds !== cv.calDate){
        cv.calDate = ds;
        save();
        addNote('剧情日期推进到 ' + calFullText(ds) + '。');
        if(!$('calModal').classList.contains('hidden')) renderCal();
      }
    })
    .catch(function(){})
    .then(function(){ calBusy[cv.id] = false; });
}
/* 日历弹窗 */
var calView = null;   // { y, m } 当前显示的月份
function openCal(){
  var cv = current();
  if(!cv) return;
  var o = parseDate(cv.calDate) || parseDate(todayStr());
  calView = { y:o.y, m:o.m };
  $('timelineModal').classList.add('hidden');
  renderCal();
  $('calModal').classList.remove('hidden');
}
function closeCal(){ $('calModal').classList.add('hidden'); }
function renderCal(){
  var cv = current();
  if(!cv || !calView) return;
  var cur = cv.calDate;
  var curO = parseDate(cur);
  $('calSub').textContent = curO
    ? ('剧情当前时间：' + calFullText(cur) + '　·　点下面某一天即可改到那天')
    : '还没有确定剧情日期，点下面某一天即可设定。';
  $('calTitle').textContent = calView.y + ' 年 ' + calView.m + ' 月';
  var first = new Date(calView.y, calView.m - 1, 1).getDay();
  var dim = new Date(calView.y, calView.m, 0).getDate();
  var td = todayStr();
  var html = '';
  for(var i=0;i<first;i++) html += '<button class="cal-cell pad" disabled></button>';
  for(var d=1; d<=dim; d++){
    var ds = dateToStr(calView.y, calView.m, d);
    var cls = 'cal-cell';
    if(cur === ds) cls += ' today';
    else if(ds === td) cls += ' today';
    html += '<button class="'+cls+'" data-date="'+ds+'">'+d+'</button>';
  }
  $('calGrid').innerHTML = html;
}
function calStep(n){
  if(!calView) return;
  var m = calView.m + n, y = calView.y;
  if(m < 1){ m = 12; y--; }
  if(m > 12){ m = 1; y++; }
  calView = { y:y, m:m };
  renderCal();
}
$('timelineCal').addEventListener('click', openCal);
$('calPrev').addEventListener('click', function(){ calStep(-1); });
$('calNext').addEventListener('click', function(){ calStep(1); });
$('calClose').addEventListener('click', closeCal);
$('calToday').addEventListener('click', function(){
  var cv = current();
  if(!cv) return;
  var td = todayStr();
  setCalDate(cv, td);
  calView = { y:parseDate(td).y, m:parseDate(td).m };
  renderCal();
  showToast('剧情日期已设为今天 ' + calFullText(td));
});
$('calGrid').addEventListener('click', function(e){
  var b = e.target.closest('[data-date]');
  if(!b) return;
  var cv = current();
  if(!cv) return;
  var ds = b.dataset.date;
  cv.calDate = ds;
  save();
  renderCal();
  showToast('剧情日期已改为 ' + calFullText(ds));
});

/* ================= 发送图片（最多 5 张，右上角小 ✕ 删除） ================= */
var IMG_MAX = 5;
var pendingImgs = [];   // [{ name, dataUrl }]
function renderImgBar(){
  var bar = $('imgBar');
  if(!pendingImgs.length){ bar.innerHTML = ''; bar.classList.remove('on'); return; }
  bar.innerHTML = pendingImgs.map(function(im, i){
    return '<div class="img-thumb"><img src="'+esc(im.dataUrl)+'" alt="">' +
      '<button type="button" class="img-x" data-i="'+i+'" title="移除这张">✕</button></div>';
  }).join('');
  bar.classList.add('on');
}
$('imgBar').addEventListener('click', function(e){
  var b = e.target.closest('.img-x');
  if(!b) return;
  pendingImgs.splice(Number(b.dataset.i), 1);
  renderImgBar();
});
var IMG_MAX_SIDE = 1024;   // 发送前压到这个边长内，避免请求体过大
/* 图片以 dataURL 直接存在会话历史里（浏览器 localStorage 一般只有 5MB），
   单个聊天里图片 dataURL 的总字符数超过预算就当场拦住，避免「发得出去、存不进去」。 */
var IMG_STORE_BUDGET = 2400000;   // ≈2.4MB 字符，其余额度留给文本、角色卡与世界书、垃圾桶
function convImageChars(cv){
  var n = 0;
  ((cv && cv.history) || []).forEach(function(m){
    if(m && m.images && m.images.length){
      m.images.forEach(function(im){ if(im && im.url) n += im.url.length; });
    }
  });
  return n;
}
function pendingImgChars(){
  var n = 0;
  pendingImgs.forEach(function(im){ if(im && im.dataUrl) n += im.dataUrl.length; });
  return n;
}
function shrinkImage(dataUrl, cb){
  var img = new Image();
  img.onload = function(){
    var w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
    var k = Math.min(1, IMG_MAX_SIDE / Math.max(w, h));
    if(k >= 1 && dataUrl.length < 900000 && /^data:image\/(png|jpeg|webp);base64,/i.test(dataUrl)){ cb(dataUrl); return; }
    var cw = Math.max(1, Math.round(w * k)), ch = Math.max(1, Math.round(h * k));
    var cvs = document.createElement('canvas');
    cvs.width = cw; cvs.height = ch;
    var g = cvs.getContext('2d');
    g.fillStyle = '#fff'; g.fillRect(0, 0, cw, ch);   // 透明图铺白底，转 JPEG
    g.drawImage(img, 0, 0, cw, ch);
    try{ cb(cvs.toDataURL('image/jpeg', 0.85)); }catch(e){ cb(null); }
  };
  img.onerror = function(){ cb(null); };
  img.src = dataUrl;
}
function addImageFile(f){
  var owner=current();
  if(!owner || !f) return;
  if(!/^image\//.test(f.type)){ showToast('请选择图片文件'); return; }
  if(f.size > 12 * 1024 * 1024){ showToast('图片太大了（请小于 12MB）'); return; }
  if(pendingImgs.length >= IMG_MAX){ showToast('最多一次发 '+IMG_MAX+' 张图片'); return; }
  var reader = new FileReader();
  reader.onload = function(){
    shrinkImage(String(reader.result || ''), function(out){
      if(current()!==owner || pendingImgs.length>=IMG_MAX) return;
      if(!out){ showToast('无法读取图片，请换用 PNG、JPEG 或 WebP 文件。'); return; }
      // 图片是存进会话历史的 dataURL，浏览器 localStorage 通常只有 5MB：超预算就当场拦住，
      // 否则会「发得出去、存不进去」，下次打开就丢图。
      var cvNow = (typeof current === 'function') ? current() : null;
      if(cvNow && convImageChars(cvNow) + pendingImgChars() + out.length > IMG_STORE_BUDGET){
        showToast('这个聊天的图片已接近本机存储上限，请先删掉一些带图片的消息');
        return;
      }
      pendingImgs.push({ name:f.name || '图片', dataUrl:out });
      renderImgBar();
    });
  };
  reader.onerror = function(){ showToast('读取图片失败'); };
  reader.readAsDataURL(f);
}
$('imgFile').addEventListener('change', function(){
  var fs = this.files ? Array.prototype.slice.call(this.files) : [];
  this.value = '';
  if(!fs.length) return;
  var room = IMG_MAX - pendingImgs.length;
  if(room <= 0){ showToast('最多一次发 '+IMG_MAX+' 张图片'); return; }
  if(fs.length > room) showToast('最多一次发 '+IMG_MAX+' 张图片，只加入前 '+room+' 张');
  fs.slice(0, room).forEach(addImageFile);
});
/* 点消息里的图片 → 放大查看 */
function openImgView(src, alt){
  $('imgViewPic').src = src;
  $('imgViewPic').alt = alt || '';
  $('imgView').classList.remove('hidden');
}
function closeImgView(){ $('imgView').classList.add('hidden'); $('imgViewPic').removeAttribute('src'); }
$('imgViewClose').addEventListener('click', closeImgView);
$('imgView').addEventListener('click', function(e){ if(e.target === this) closeImgView(); });
$('msgList').addEventListener('click', function(e){
  var im = e.target.closest('.msg-imgs img');
  if(!im) return;
  openImgView(im.getAttribute('src'), im.getAttribute('alt'));
});

/* ================= 生成时留在回复开头 + 回到底部箭头 ================= */
function atBottom(){
  var l = $('msgList');
  if(!l) return true;
  if(nextPage !== null) return false;
  return l.scrollTop + l.clientHeight >= l.scrollHeight - 90;
}
function inChatView(){ return window.innerWidth > 780 || document.body.classList.contains('chat-open'); }
function syncScrollDown(){
  var b = $('scrollDown');
  if(!b) return;
  var cv = current();
  if(!cv || !inChatView()){ b.classList.remove('show'); return; }
  b.classList.toggle('show', !atBottom());
}
var sdRaf = 0;
function queueScrollDown(){
  if(sdRaf) return;
  sdRaf = (window.requestAnimationFrame || function(f){ return setTimeout(f, 16); })(function(){
    sdRaf = 0;
    if(nextPage !== null && isNearBottom()) appendHistoryPage();
    syncScrollDown();
  });
}
function initScrollWatch(){
  var l = $('msgList');
  if(l) l.addEventListener('scroll', function(){
    if(l.scrollTop < 120 && firstRendered && l.clientHeight) prependHistory();
    queueScrollDown();
  }, { passive:true });   // 滚动回调里量 scrollHeight 会强制布局，挪到 rAF 里做
  window.addEventListener('resize', queueScrollDown);
  if(window.matchMedia){
    var narrow = window.matchMedia('(max-width:780px)');
    if(narrow.addEventListener) narrow.addEventListener('change',drawConversations);
  }
  $('scrollDown').addEventListener('click', function(){ scrollBottom(true); });
  syncScrollDown();
}

/* 搜索时固定首页；聊天输入与表单仅让出键盘遮挡的底部区域。 */
function syncKeyboard(nativeHeight){
  var root = document.documentElement, vv = window.visualViewport;
  var follow = inChatView() && atBottom();
  var height = isNativeApp() ? Number(nativeHeight) : vv && vv.scale === 1 ? Math.round(innerHeight-vv.height) : 0;
  if(!isFinite(height) || height < 80) height = 0;
  root.style.setProperty('--keyboard',height+'px');
  root.classList.toggle('typing',height>0);
  if(height){
    var field = document.activeElement;
    if(field && field.closest('.modal-body,.settings-scroll,.edit-box') && field.scrollIntoView) field.scrollIntoView({block:'nearest'});
    if(window.scrollY) window.scrollTo(0,0);
  }
  if(follow && document.activeElement === $('input')) scrollBottom();
  queueScrollDown();
}
window.setKeyboardInset = syncKeyboard;
if(window.visualViewport && !isNativeApp()){
  window.visualViewport.addEventListener('resize',syncKeyboard);
  window.visualViewport.addEventListener('scroll',syncKeyboard);
}
load();
applyTheme(settings.theme);
fixModalFooters();
setupSettings();
initScrollWatch();
setTimeout(function(){ syncStatusBarColor(settings.theme); }, 700);   // 安卓壳的桥可能晚一点才就绪，就绪后再同步一次状态栏
buildAvatarGrid($('emojiGrid'), selectEmoji);

buildAvatarGrid($('dmEmojiGrid'), selectDmEmoji);
buildAvatarGrid($('libEmojiGrid'), selectLibEmoji);
buildAvatarGrid($('libCoverGrid'), selectLibCover, true);
$('aboutVer').textContent = 'v' + APP_VERSION;
renderClList();
showPanelView('conv');
if(current() && current().history.length && missingKey(current())) addNote(keyNote(current()));
/* 开屏页：每次进入都短暂显示「梦语」，随后淡出进入主界面 */
(function(){
  var sp = document.getElementById('splash');
  if(!sp) return;
  if(settings.motion === 'off'){ sp.classList.add('splash-gone'); return; }
  setTimeout(function(){ sp.classList.add('splash-out'); }, 950);
  setTimeout(function(){ sp.classList.add('splash-gone'); }, 1450);
})();
})();
