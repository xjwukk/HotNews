// 这个行业的分类体系：类别、标签词表、公司（主体）名录，以及防止张冠李戴的身份词典。
// 模型按这里的词表打标签，主题页（topics.json）按标签归类，筛选栏按类别分组。
// 换行业时：类别的 key 会出现在网址里（/all?category=…），上线后就不要再改；标签和名录可以随时增减。

/**
 * 网页上的类别（筛选栏、卡片角标、RSS 分类订阅）。key 是网址和接口里的身份，上线后不要改。
 * section 是日报里的分节标题（几个类别可以共用一节，按这里的顺序排）；guide 告诉结构抽取模型这一类收什么、
 * 和相邻类别的边界在哪（总的归类原则写在 prompts/structure.md 里）。
 * commentary 标出评论类（教程、观点）：日报写过的事又有评论类的后续报道，只占一行快讯（报道它的信源够多时除外）。
 * 没归上类的资料在日报里放进第一个 key 为 industry 的类别所在的节（没有就放最后一节）。
 * tagColor 是飞书推送卡片里跟在标题后面的这一类小标签的颜色（飞书 text_tag 的颜色名）。
 * feedLabel 是分类 RSS 标题里的名字（不写就用 label）。公开接口、RSS 和 MCP 里要把一类并进另一类发布，写在站点设置里（site/site.ts 的 PUBLIC_CATEGORIES）。
 */
export const CATEGORIES = [
  { key: "ai", tagColor: "violet", label: "大模型与AI应用", feedLabel: "大模型与AI应用", section: "大模型与AI应用", guide: "大语言模型与多模态模型的发布、版本更新、开源权重与 API 变化；Agent/智能体、AI 编程工具（代码助手、IDE、CLI、代码评审与自动化编程）、AI 应用产品与落地、AI 公司经营与人事、AI 监管与 AI 安全事件。纯学术论文、教程和评测榜单只在直接影响行业格局或引发广泛关注时收录。" },
  { key: "consumer", tagColor: "blue", label: "数码与消费电子", feedLabel: "数码与消费电子", section: "数码与消费电子", guide: "手机、平板、PC、可穿戴（手表、耳机、AR/VR）、影像设备（相机、运动相机、无人机）、音频产品（耳机、音箱）、PC 主机硬件（CPU、显卡、主板、整机、外设）的新品发布、评测、价格与供应链动态。纯 AI 模型与数据中心算力动态归对应类别。" },
  { key: "industry", tagColor: "orange", label: "互联网与平台动态", feedLabel: "互联网与平台动态", section: "互联网与平台动态", guide: "互联网平台与公司的一般经营动态：组织人事、业务调整、合作、诉讼、财报、融资并购、IPO、行业格局与平台规则变化等。不属于大模型与AI应用、算力与芯片、数码与消费电子、社交内容、安全与数据合规或 CS2 的互联网动态放这里。" },
  { key: "compute", tagColor: "yellow", label: "算力与芯片", feedLabel: "算力与芯片", section: "算力与芯片", guide: "AI 芯片与 GPU、CPU/SoC 中的算力与端侧 NPU、HBM 与存储、先进制程与封装、服务器与网络设备、数据中心建设与运营、算力租赁与云算力价格、芯片公司的经营与产能动态。消费级整机、外设和手机新品归数码与消费电子。" },
  { key: "cs2", tagColor: "carmine", label: "CS2热点资讯", feedLabel: "CS2热点资讯", section: "CS2热点资讯", guide: "《反恐精英2》（Counter-Strike 2 / CS2）职业赛事与赛果、战队与选手转会与个人动态、Major 与各大赛事赛程、Valve 官方版本更新与地图/武器/经济改动、赛事主办与行业动态、HLTV 年度评选与榜单、社区热点和饰品交易大事件。攻略教程、博彩推广与低质盘点不收。" },
  { key: "social", tagColor: "turquoise", label: "社交与内容社区", feedLabel: "社交与内容社区", section: "社交与内容社区", guide: "微信、抖音、小红书、微博、B站、快手、知乎等社交与内容社区平台的产品功能、规则与运营变化，创作者与内容生态，短视频、直播、游戏直播等泛内容事件，内容消费和社区治理。平台上的电商交易与支付问题归互联网与平台动态。" },
  { key: "security", tagColor: "red", label: "安全与数据合规", feedLabel: "安全与数据合规", section: "安全与数据合规", guide: "安全漏洞与利用、数据泄露、勒索与 DDoS 攻击、APT 与供应链攻击、安全厂商与安全研究、攻防演练、漏洞赏金和安全事件调查；以及网信办、工信部、国家数据局等部门的监管政策、执法处罚、算法备案与治理、数据出境、个人信息保护、反垄断、未成年人保护、网络安全审查等合规事项。" },
] as const satisfies ReadonlyArray<{ key: string; tagColor: string; label: string; feedLabel?: string; section: string; guide: string; commentary?: true }>;

/**
 * 这个行业最受关注的一类发布：日报报头的“N 个新模型”、改分类后修订已出的报告都按它数。
 * category 是类别，tag 是标签，两者都对上才算；unit 接在数字后面。
 * 没有这样一类的行业设成 null，报头就不显示这个数。
 */
export const RELEASE: { category: string; tag: string; unit: string } | null = { category: "ai", tag: "模型发布", unit: "个新模型" };

/** 周报月报的总述可以直接写、不必在报道里找到出处的行业通用词（小写）。站名会自动算进去。 */
export const PLAIN_TERMS: readonly string[] = ["ai", "app", "api", "dau", "mau", "gmv", "ceo", "ipo", "saas", "llm", "agent", "gpu", "cpu", "npu", "hbm", "soc", "dram", "oled", "cs2", "major", "steam"];

/**
 * 内容理解一步给每篇资料判的“内容类型”（写在 prompts/content-understanding.md 里，改了类型要同步改那份提示词）。
 * 评分提示词（prompts/selection-score.md）按类型给五个维度不同的权重。
 */
export const ITEM_TYPES = ["model_release", "product_update", "company_event", "policy_regulation", "security_incident", "market_finance", "opinion_analysis", "tutorial_explainer"] as const;

// ── 标签词表 ────────────────────────────────────────────────────────────────────────────

/** 每篇资料的第一个标签必须是这些“分类标签”之一。 */
export const CATEGORY_TAGS = [
  "产品更新", "模型发布", "算力/芯片", "数码/硬件", "公司动态", "监管政策", "处罚/执法", "数据合规", "安全事件", "漏洞/攻击",
  "融资/并购", "财报/业绩", "平台规则", "社交/内容", "支付/金融科技", "AI 应用", "赛事/赛果", "转会/阵容", "行业动态", "观点/分析", "教程/实践", "其他",
] as const;

/** 可选的主题标签。 */
export const TOPIC_TAGS = [
  "电商", "本地生活", "短视频", "直播", "内容社区", "即时零售", "出海", "跨境支付", "数字人民币", "数据出境",
  "个人信息保护", "算法治理", "反垄断", "漏洞管理", "AI 应用", "大模型", "AI Agent", "多模态", "具身智能", "AI 安全", "开源",
  "AI 编程", "算力", "GPU", "数据中心", "端侧算力", "芯片", "手机", "PC 硬件", "可穿戴", "影像", "音频", "游戏", "电竞", "CS2", "Major",
] as const;

/** 可选的实体标签（公司、机构、平台、战队）。 */
export const ENTITY_TAGS = [
  "阿里", "腾讯", "字节跳动", "美团", "京东", "拼多多", "百度", "快手", "小红书", "微博", "哔哩哔哩", "网易", "蚂蚁集团", "滴滴", "携程", "SHEIN", "知乎",
  "网信办", "工信部", "市场监管总局", "国家数据局", "央行", "金融监管总局", "信通院", "奇安信", "360",
  "OpenAI", "Anthropic", "DeepSeek", "Google", "xAI", "月之暗面", "智谱", "MiniMax",
  "英伟达", "AMD", "英特尔", "台积电", "三星", "高通", "联发科", "美光", "博通", "SK海力士", "中芯国际", "寒武纪", "海光",
  "华为", "小米", "苹果", "OPPO", "vivo", "荣耀", "一加", "真我", "联想", "戴尔", "惠普", "华硕", "微星", "技嘉", "索尼", "任天堂", "Valve", "完美世界", "大疆", "影石", "罗技", "雷蛇", "漫步者", "森海塞尔",
  "NAVI", "FaZe", "Vitality", "Spirit", "G2", "MOUZ", "Liquid", "Astralis", "FURIA", "TYLOO", "Rare Atom", "Lynn Vision", "The MongolZ",
] as const;

/** 模型常写的近义词，统一成词表里的写法。 */
export const TAG_SYNONYMS: Readonly<Record<string, string>> = {
  "教程/玩法": "教程/实践", "技巧/最佳实践": "教程/实践", "最佳实践": "教程/实践",
  政策: "监管政策", 监管: "监管政策", 法规: "监管政策", 立法: "监管政策",
  处罚: "处罚/执法", 罚款: "处罚/执法", 执法: "处罚/执法", 通报: "处罚/执法",
  合规: "数据合规", 数据安全: "数据合规", 隐私: "数据合规", 个人信息: "数据合规",
  安全: "安全事件", 泄露: "安全事件", 数据泄露: "安全事件", 攻击: "漏洞/攻击", 漏洞: "漏洞/攻击", "0day": "漏洞/攻击", "零日漏洞": "漏洞/攻击",
  融资: "融资/并购", 收购: "融资/并购", 并购: "融资/并购", 投资: "融资/并购", 估值: "融资/并购",
  财报: "财报/业绩", 业绩: "财报/业绩", 营收: "财报/业绩",
  规则: "平台规则", 新规: "平台规则",
  社交: "社交/内容", 内容: "社交/内容", 社区: "社交/内容", 创作者: "社交/内容",
  支付: "支付/金融科技", 金融科技: "支付/金融科技", 模型: "模型发布", 发布: "模型发布",
  人工智能: "AI 应用", 公司: "公司动态", 人事: "公司动态", 合作: "公司动态", 诉讼: "公司动态",
  行业: "行业动态", 动态: "行业动态", 趋势: "行业动态",
  观点: "观点/分析", 评论: "观点/分析", 分析: "观点/分析", 访谈: "观点/分析",
  教程: "教程/实践", 指南: "教程/实践", 技巧: "教程/实践", 实践: "教程/实践", 科普: "教程/实践", 评测: "教程/实践",
  跨境支付: "跨境支付", 数字人民币: "数字人民币", 数据出境: "数据出境", 个人信息保护: "个人信息保护",
  算法治理: "算法治理", 反垄断: "反垄断", 漏洞管理: "漏洞管理", "AI Agent": "AI Agent",
  多模态: "多模态", 具身智能: "具身智能", "AI 安全": "AI 安全", 开源: "开源",
  AI编程: "AI 编程", "AI 编程工具": "AI 编程", "AI编程工具": "AI 编程", 编程助手: "AI 编程", 代码助手: "AI 编程", 编程工具: "AI 编程",
  智能体: "AI Agent", agent: "AI Agent", Agent: "AI Agent",
  显卡: "GPU", gpu: "GPU", AI芯片: "芯片", "AI 芯片": "芯片", 芯片: "芯片", 半导体: "芯片", 晶圆: "芯片",
  IDC: "数据中心", 数据中心: "数据中心",
  端侧: "端侧算力", 端侧AI: "端侧算力", "端侧 AI": "端侧算力",
  PC硬件: "PC 硬件", "PC 硬件": "PC 硬件",
  消费电子: "数码/硬件", 硬件: "数码/硬件", 数码: "数码/硬件", 外设: "数码/硬件", 硬件发布: "数码/硬件",
  智能手机: "手机",
  可穿戴设备: "可穿戴", 手表: "可穿戴",
  耳机: "音频", 音箱: "音频",
  相机: "影像", 摄影: "影像",
  电竞赛事: "电竞", 赛事: "赛事/赛果", 赛果: "赛事/赛果", 比赛: "赛事/赛果", 战绩: "赛事/赛果",
  转会: "转会/阵容", 阵容: "转会/阵容", 签约: "转会/阵容", 阵容变动: "转会/阵容",
  反恐精英: "CS2", CSGO: "CS2", "Counter-Strike": "CS2", counterstrike: "CS2", major: "Major", MAJOR: "Major",
  版本更新: "产品更新",
};

/** 网页前端展示的标签名：把内部斜杠写法换成自然短词，null 表示不对读者展示（存储、接口与后台仍保留原标签）。 */
export const TAG_DISPLAY: Readonly<Record<string, string | null>> = {
  "处罚/执法": "处罚",
  "漏洞/攻击": "漏洞",
  "融资/并购": "融资",
  "财报/业绩": "财报",
  "观点/分析": "观点",
  "教程/实践": "教程",
  "支付/金融科技": "金融科技",
  "社交/内容": "社交内容",
  "AI 应用": "AI 应用",
  "算力/芯片": "算力芯片",
  "数码/硬件": "数码硬件",
  "赛事/赛果": "赛事",
  "转会/阵容": "转会",
};

// ── 公司与主体 ──────────────────────────────────────────────────────────────────────────

/**
 * 公司主题：id → 显示名、卡片上显示的标签（null 表示只用 entity:<id> 归类）、别名。
 * aliases 给结构抽取模型看；orgNames 是这家公司发消息时开头用的组织名（公司、实验室、团队），
 * 在它自己的主题页上读者知道说的是谁，可以省去；otherNames 是公司的其他称呼（官方账号名、子品牌）；
 * ownerOnly 表示只用于信源官方身份与主体名识别，不拼入结构抽取提示词（避免改变提示词哈希或膨胀 subjects 词表）。
 * 所有这些名字都用来认出说的是哪家公司，比如把事实的主体对到发布方。
 */
export const ENTITIES: Record<string, { name: string; displayTag: string | null; aliases: string[]; orgNames?: string[]; otherNames?: string[]; ownerOnly?: true }> = {
  alibaba: { name: "阿里巴巴 / 淘宝", displayTag: "阿里", aliases: ["阿里巴巴", "阿里", "淘宝", "天猫", "阿里云", "Alibaba", "Taobao", "Tmall"], orgNames: ["阿里巴巴", "阿里", "淘宝", "天猫", "阿里云", "淘天集团", "Alibaba", "Taobao", "Tmall"], otherNames: ["淘宝闪购", "天猫超市", "1688", "闲鱼", "淘天"] },
  tencent: { name: "腾讯 / 微信", displayTag: "腾讯", aliases: ["腾讯", "微信", "WeChat", "QQ", "腾讯云", "微信支付", "视频号", "Tencent"], orgNames: ["腾讯", "腾讯集团", "Tencent", "微信", "WeChat", "QQ", "腾讯云"], otherNames: ["微信公众平台", "微信小店", "视频号", "腾讯游戏", "腾讯视频", "WeChat Pay"] },
  bytedance: { name: "字节跳动 / 抖音", displayTag: "字节", aliases: ["字节跳动", "抖音", "TikTok", "今日头条", "豆包", "飞书", "ByteDance", "Doubao"], orgNames: ["字节跳动", "ByteDance", "抖音", "今日头条"], otherNames: ["抖音电商", "巨量引擎", "TikTok", "豆包", "飞书", "火山引擎"] },
  meituan: { name: "美团", displayTag: "美团", aliases: ["美团", "美团外卖", "美团优选", "美团闪购", "大众点评", "Keeta", "Meituan"], orgNames: ["美团", "美团集团", "Meituan"], otherNames: ["美团外卖", "大众点评", "美团闪购", "小象超市", "KeeTa", "Keeta"] },
  jd: { name: "京东", displayTag: "京东", aliases: ["京东", "京东物流", "京东零售", "京东外卖", "JD.com"], orgNames: ["京东", "京东集团", "JD.com"], otherNames: ["京东健康", "京东物流", "京东零售", "京东外卖", "京东科技", "JoyAI"] },
  pdd: { name: "拼多多 / Temu", displayTag: "拼多多", aliases: ["拼多多", "Temu", "Pinduoduo", "PDD"], orgNames: ["拼多多", "Pinduoduo", "PDD", "Temu"], otherNames: ["百亿补贴", "多多买菜", "Temu"] },
  xiaohongshu: { name: "小红书", displayTag: "小红书", aliases: ["小红书", "Xiaohongshu", "REDnote", "RED"], orgNames: ["小红书", "Xiaohongshu", "REDnote"], otherNames: ["小红书电商", "小红书商业化", "RED"] },
  kuaishou: { name: "快手", displayTag: "快手", aliases: ["快手", "Kuaishou", "可灵", "Kling"], orgNames: ["快手", "快手科技", "Kuaishou"], otherNames: ["可灵AI", "可灵", "快手电商", "Kling AI"] },
  weibo: { name: "微博", displayTag: "微博", aliases: ["微博", "新浪微博", "Weibo"], orgNames: ["微博", "新浪微博", "Weibo"], otherNames: ["微博热搜"] },
  bilibili: { name: "哔哩哔哩", displayTag: "B站", aliases: ["哔哩哔哩", "B站", "Bilibili", "bilibili"], orgNames: ["哔哩哔哩", "B站", "Bilibili"], otherNames: ["大会员", "UP主"] },
  baidu: { name: "百度 / 文心", displayTag: "百度", aliases: ["百度", "Baidu", "文心", "ERNIE", "文心一言", "萝卜快跑"], orgNames: ["百度", "百度集团", "Baidu", "百度智能云"], otherNames: ["文心一言", "文心大模型", "百度地图", "萝卜快跑", "Apollo Go"] },
  ant: { name: "蚂蚁集团 / 支付宝", displayTag: "蚂蚁", aliases: ["蚂蚁集团", "蚂蚁", "支付宝", "Alipay", "Ant Group"], orgNames: ["蚂蚁集团", "蚂蚁", "Ant Group", "支付宝", "Alipay"], otherNames: ["花呗", "借呗", "余额宝", "支付宝开放平台"] },
  didi: { name: "滴滴", displayTag: "滴滴", aliases: ["滴滴", "滴滴出行", "DiDi"], orgNames: ["滴滴", "滴滴出行", "DiDi"], otherNames: ["滴滴出行"] },
  netease: { name: "网易", displayTag: "网易", aliases: ["网易", "NetEase", "网易云音乐", "网易游戏"], orgNames: ["网易", "NetEase", "网易云音乐", "网易游戏"], otherNames: ["网易严选", "网易新闻"] },
  ctrip: { name: "携程", displayTag: "携程", aliases: ["携程", "Ctrip", "Trip.com", "去哪儿"], orgNames: ["携程", "携程集团", "Trip.com", "Ctrip"], otherNames: ["去哪儿", "Trip.com", "Skyscanner"] },
  shein: { name: "SHEIN", displayTag: "SHEIN", aliases: ["SHEIN", "希音"], orgNames: ["SHEIN", "希音"] },
  openai: { name: "OpenAI", displayTag: "OpenAI", aliases: ["OpenAI", "ChatGPT", "Sora", "Codex", "GPT"], orgNames: ["OpenAI"], otherNames: ["OpenAI Developers"] },
  anthropic: { name: "Anthropic", displayTag: "Anthropic", aliases: ["Anthropic", "Claude"], orgNames: ["Anthropic"], otherNames: ["Claude Code", "Claude Devs"] },
  deepseek: { name: "DeepSeek", displayTag: "DeepSeek", aliases: ["DeepSeek", "深度求索"], orgNames: ["DeepSeek", "深度求索"] },
  google: { name: "Google / Gemini", displayTag: "Google", aliases: ["Google", "DeepMind", "Gemini", "谷歌"], orgNames: ["Google", "Google DeepMind", "谷歌", "Google Research"], otherNames: ["Google AI", "Google Labs", "Google Cloud", "Gemini"] },
  qwen: { name: "通义千问 Qwen", displayTag: "通义", aliases: ["通义", "千问", "Qwen"], orgNames: ["通义千问", "通义实验室", "Qwen Team", "阿里云通义", "Alibaba Qwen"], otherNames: ["通义App", "千问APP", "Qwen"] },
  kimi: { name: "月之暗面 / Kimi", displayTag: "Kimi", aliases: ["Kimi", "月之暗面", "Moonshot"], orgNames: ["月之暗面", "Moonshot AI", "Kimi"] },
  zhipu: { name: "智谱 GLM", displayTag: "智谱", aliases: ["智谱", "GLM", "Z.ai"], orgNames: ["智谱", "智谱AI", "Zhipu AI", "Z.ai"], otherNames: ["智谱清言", "Zhipu"] },
  minimax: { name: "MiniMax", displayTag: "MiniMax", aliases: ["MiniMax", "海螺"], orgNames: ["MiniMax", "稀宇科技"], otherNames: ["海螺AI", "Hailuo AI"] },
  xai: { name: "xAI / Grok", displayTag: "xAI", aliases: ["xAI", "Grok"], orgNames: ["xAI"], otherNames: ["Grok"] },
  cac: { name: "国家互联网信息办公室", displayTag: null, aliases: ["中央网信办", "国家网信办", "网信办", "中国网信网", "CAC"], orgNames: ["中央网信办", "国家网信办", "国家互联网信息办公室", "网信办"] },
  miit: { name: "工业和信息化部", displayTag: null, aliases: ["工业和信息化部", "工信部", "MIIT"], orgNames: ["工业和信息化部", "工信部", "MIIT"] },
  samr: { name: "国家市场监督管理总局", displayTag: null, aliases: ["国家市场监督管理总局", "市场监管总局", "SAMR"], orgNames: ["国家市场监督管理总局", "市场监管总局"] },
  nda: { name: "国家数据局", displayTag: null, aliases: ["国家数据局", "NDA"], orgNames: ["国家数据局"] },
  pbc: { name: "中国人民银行", displayTag: null, aliases: ["中国人民银行", "央行", "人民银行", "PBoC"], orgNames: ["中国人民银行", "央行", "人民银行"] },
  nfra: { name: "国家金融监督管理总局", displayTag: null, aliases: ["国家金融监督管理总局", "金融监管总局", "NFRA"], orgNames: ["国家金融监督管理总局", "金融监管总局"] },
  caict: { name: "中国信息通信研究院", displayTag: null, aliases: ["中国信通院", "信通院", "CAICT"], orgNames: ["中国信息通信研究院", "中国信通院", "信通院"] },
  qianxin: { name: "奇安信", displayTag: null, aliases: ["奇安信", "QiAnXin"], orgNames: ["奇安信", "奇安信集团"] },
  "360": { name: "360", displayTag: null, aliases: ["360", "三六零", "360安全"], orgNames: ["360", "三六零", "360安全中心"] },
  unionpay: { name: "中国银联", displayTag: null, aliases: ["中国银联", "银联", "云闪付", "UnionPay"], orgNames: ["中国银联", "银联", "云闪付"] },
  zhihu: { name: "知乎", displayTag: "知乎", aliases: ["知乎", "Zhihu"], orgNames: ["知乎", "Zhihu"] },
  nvidia: { name: "英伟达", displayTag: "英伟达", aliases: ["英伟达", "NVIDIA", "Nvidia", "GeForce", "RTX", "CUDA", "Blackwell", "Rubin"], orgNames: ["英伟达", "NVIDIA"], otherNames: ["GeForce", "CUDA", "RTX", "Blackwell", "Rubin", "NVIDIA Research"] },
  amd: { name: "AMD", displayTag: "AMD", aliases: ["AMD", "超威半导体", "Ryzen", "Radeon", "Instinct"], orgNames: ["AMD", "超威半导体"], otherNames: ["Ryzen", "Radeon", "Instinct", "EPYC"] },
  intel: { name: "英特尔", displayTag: "英特尔", aliases: ["英特尔", "Intel", "酷睿", "Core Ultra", "至强", "Xeon"], orgNames: ["英特尔", "Intel"], otherNames: ["酷睿", "Core Ultra", "至强", "Xeon", "Arc"] },
  tsmc: { name: "台积电", displayTag: "台积电", aliases: ["台积电", "TSMC", "台湾积体电路制造"], orgNames: ["台积电", "TSMC", "台湾积体电路制造"] },
  apple: { name: "苹果", displayTag: "苹果", aliases: ["苹果", "Apple", "iPhone", "iPad", "Mac", "Apple Watch", "AirPods", "Vision Pro"], orgNames: ["苹果", "Apple"], otherNames: ["iPhone", "iPad", "Mac", "Apple Watch", "AirPods", "Vision Pro", "App Store"] },
  huawei: { name: "华为", displayTag: "华为", aliases: ["华为", "Huawei", "鸿蒙", "HarmonyOS", "麒麟", "昇腾", "Ascend"], orgNames: ["华为", "Huawei"], otherNames: ["鸿蒙", "HarmonyOS", "麒麟", "昇腾", "Ascend", "Mate", "Pura"] },
  xiaomi: { name: "小米", displayTag: "小米", aliases: ["小米", "Xiaomi", "Redmi", "米家", "澎湃OS", "HyperOS"], orgNames: ["小米", "小米集团", "Xiaomi"], otherNames: ["Redmi", "米家", "澎湃OS", "HyperOS", "SU7"] },
  samsung: { name: "三星", displayTag: "三星", aliases: ["三星", "Samsung", "三星电子", "Galaxy"], orgNames: ["三星", "三星电子", "Samsung"], otherNames: ["Galaxy", "Exynos", "One UI"] },
  qualcomm: { name: "高通", displayTag: "高通", aliases: ["高通", "Qualcomm", "骁龙", "Snapdragon"], orgNames: ["高通", "Qualcomm"], otherNames: ["骁龙", "Snapdragon"] },
  mediatek: { name: "联发科", displayTag: "联发科", aliases: ["联发科", "MediaTek", "天玑", "Dimensity"], orgNames: ["联发科", "MediaTek"], otherNames: ["天玑", "Dimensity", "Helio"] },
  micron: { name: "美光", displayTag: "美光", aliases: ["美光", "Micron"], orgNames: ["美光", "Micron"] },
  valve: { name: "Valve", displayTag: "Valve", aliases: ["Valve", "Steam", "Counter-Strike", "CS2", "CSGO", "Dota 2"], orgNames: ["Valve", "Valve Corporation"], otherNames: ["Steam", "Counter-Strike", "CS2", "CSGO", "Dota 2"] },
  perfectworld: { name: "完美世界", displayTag: "完美世界", aliases: ["完美世界", "完美世界电竞", "CSGO国服", "CS2国服", "PWESports"], orgNames: ["完美世界", "完美世界电竞", "PWESports"] },
};

/**
 * 身份词典：摘要和标题里出现的公司，必须在原文里也出现过，否则退回原标题、丢掉摘要（防止模型张冠李戴）。
 * 行业没有这个问题时可以留空数组。
 */
export const IDENTITY_LEXICON: ReadonlyArray<{ id: string; name: string; patterns: RegExp[] }> = [
  { id: "alibaba", name: "阿里巴巴 / 淘宝", patterns: [/阿里巴巴|阿里云|淘宝|天猫|淘天|alibaba|taobao|tmall/i] },
  { id: "tencent", name: "腾讯 / 微信", patterns: [/腾讯|微信|wechat|视频号|Tencent|QQ/i] },
  { id: "bytedance", name: "字节跳动 / 抖音", patterns: [/字节跳动|抖音|今日头条|TikTok|ByteDance|豆包|Doubao|飞书/i] },
  { id: "meituan", name: "美团", patterns: [/美团|大众点评|meituan|小象超市|keeta/i] },
  { id: "jd", name: "京东", patterns: [/京东|JD\.com|\bJD\b/i] },
  { id: "pdd", name: "拼多多 / Temu", patterns: [/拼多多|pinduoduo|\bPDD\b|temu/i] },
  { id: "xiaohongshu", name: "小红书", patterns: [/小红书|xiaohongshu|rednote/i] },
  { id: "kuaishou", name: "快手", patterns: [/快手|kuaishou|可灵|\bkling\b/i] },
  { id: "weibo", name: "微博", patterns: [/微博|weibo/i] },
  { id: "bilibili", name: "哔哩哔哩", patterns: [/哔哩哔哩|B站|bilibili/i] },
  { id: "baidu", name: "百度 / 文心", patterns: [/百度|baidu|文心|\bernie\b|萝卜快跑/i] },
  { id: "ant", name: "蚂蚁集团 / 支付宝", patterns: [/蚂蚁|支付宝|alipay|ant group|花呗|借呗/i] },
  { id: "didi", name: "滴滴", patterns: [/滴滴|DiDi/i] },
  { id: "netease", name: "网易", patterns: [/网易|NetEase/i] },
  { id: "ctrip", name: "携程", patterns: [/携程|Ctrip|Trip\.com|去哪儿/i] },
  { id: "shein", name: "SHEIN", patterns: [/SHEIN|希音/i] },
  { id: "openai", name: "OpenAI", patterns: [/openai|chatgpt|\bgpt-?[o\d]|\bsora\b|\bcodex\b/i] },
  { id: "anthropic", name: "Anthropic", patterns: [/anthropic|\bclaude\b/i, /\b(?:opus|sonnet|haiku)\s*\d+(?:[.\-]\d+)*\b/i] },
  { id: "deepseek", name: "DeepSeek", patterns: [/deepseek|深度求索/i] },
  { id: "google", name: "Google / Gemini", patterns: [/google|deepmind|\bgemini\b|谷歌/i] },
  { id: "qwen", name: "通义千问 Qwen", patterns: [/\bqwen|通义|千问/i] },
  { id: "kimi", name: "月之暗面 / Kimi", patterns: [/\bkimi\b|月之暗面|moonshot/i] },
  { id: "zhipu", name: "智谱 GLM", patterns: [/智谱|\bglm-?[4-9]/i] },
  { id: "minimax", name: "MiniMax", patterns: [/minimax|海螺/i] },
  { id: "xai", name: "xAI / Grok", patterns: [/\bxai\b|\bgrok\b/i] },
  { id: "cac", name: "网信办", patterns: [/网信办|网信中国|国家互联网信息办公室|\bCAC\b/i] },
  { id: "miit", name: "工信部", patterns: [/工信部|工业和信息化部|\bMIIT\b/i] },
  { id: "samr", name: "市场监管总局", patterns: [/市场监管总局|国家市场监督管理总局|\bSAMR\b/i] },
  { id: "pbc", name: "中国人民银行", patterns: [/央行|中国人民银行|人民银行|\bPBoC\b/i] },
  { id: "nfra", name: "金融监管总局", patterns: [/金融监管总局|国家金融监督管理总局|\bNFRA\b/i] },
  { id: "unionpay", name: "中国银联", patterns: [/中国银联|银联|云闪付|unionpay/i] },
  { id: "zhihu", name: "知乎", patterns: [/知乎|zhihu/i] },
  { id: "nvidia", name: "英伟达", patterns: [/英伟达|nvidia|geforce|\brtx\b|blackwell|rubin|cuda/i] },
  { id: "amd", name: "AMD", patterns: [/\bamd\b|超威半导体|ryzen|radeon|instinct|epyc/i] },
  { id: "intel", name: "英特尔", patterns: [/英特尔|\bintel\b|酷睿|core ultra|至强|xeon/i] },
  { id: "tsmc", name: "台积电", patterns: [/台积电|\btsmc\b|台湾积体电路/i] },
  { id: "apple", name: "苹果", patterns: [/\bapple\b|苹果|iphone|ipad|macbook|\bimac\b|airpods|vision pro|apple watch/i] },
  { id: "huawei", name: "华为", patterns: [/华为|huawei|鸿蒙|harmonyos|麒麟|昇腾|ascend/i] },
  { id: "xiaomi", name: "小米", patterns: [/小米|xiaomi|redmi|米家|澎湃os|hyperos/i] },
  { id: "samsung", name: "三星", patterns: [/三星|samsung|galaxy/i] },
  { id: "qualcomm", name: "高通", patterns: [/高通|qualcomm|骁龙|snapdragon/i] },
  { id: "mediatek", name: "联发科", patterns: [/联发科|mediatek|天玑|dimensity/i] },
  { id: "micron", name: "美光", patterns: [/美光|micron/i] },
  { id: "valve", name: "Valve", patterns: [/\bvalve\b|steam|counter-strike|\bcs2\b|\bcsgo\b/i] },
  { id: "perfectworld", name: "完美世界", patterns: [/完美世界|csgo国服|cs2国服|pwesports/i] },
];

/** 这些域名上的文章，发布方就是对应的公司（托管平台如 GitHub、arXiv 不算）。 */
export const PUBLISHER_DOMAINS: ReadonlyArray<{ entityId: string; domains: readonly string[] }> = [
  { entityId: "alibaba", domains: ["alibabagroup.com", "taobao.com", "tmall.com"] },
  { entityId: "tencent", domains: ["tencent.com", "qq.com", "weixin.qq.com"] },
  { entityId: "bytedance", domains: ["bytedance.com", "douyin.com", "toutiao.com"] },
  { entityId: "meituan", domains: ["meituan.com"] },
  { entityId: "jd", domains: ["jd.com"] },
  { entityId: "pdd", domains: ["pinduoduo.com", "temu.com"] },
  { entityId: "xiaohongshu", domains: ["xiaohongshu.com"] },
  { entityId: "kuaishou", domains: ["kuaishou.com"] },
  { entityId: "weibo", domains: ["weibo.com"] },
  { entityId: "bilibili", domains: ["bilibili.com"] },
  { entityId: "baidu", domains: ["baidu.com"] },
  { entityId: "ant", domains: ["antgroup.com", "alipay.com"] },
  { entityId: "netease", domains: ["163.com"] },
  { entityId: "ctrip", domains: ["ctrip.com", "trip.com"] },
  { entityId: "shein", domains: ["shein.com"] },
  { entityId: "openai", domains: ["openai.com"] },
  { entityId: "anthropic", domains: ["anthropic.com", "claude.com"] },
  { entityId: "deepseek", domains: ["deepseek.com"] },
  { entityId: "google", domains: ["deepmind.google", "blog.google"] },
  { entityId: "qwen", domains: ["qwen.ai"] },
  { entityId: "kimi", domains: ["moonshot.cn", "kimi.com"] },
  { entityId: "zhipu", domains: ["zhipuai.cn", "z.ai"] },
  { entityId: "minimax", domains: ["minimax.io"] },
  { entityId: "xai", domains: ["x.ai"] },
  { entityId: "cac", domains: ["cac.gov.cn"] },
  { entityId: "miit", domains: ["miit.gov.cn"] },
  { entityId: "samr", domains: ["samr.gov.cn"] },
  { entityId: "nda", domains: ["nda.gov.cn"] },
  { entityId: "pbc", domains: ["pbc.gov.cn"] },
  { entityId: "nfra", domains: ["nfra.gov.cn"] },
  { entityId: "caict", domains: ["caict.ac.cn"] },
  { entityId: "qianxin", domains: ["qianxin.com"] },
  { entityId: "360", domains: ["360.cn"] },
  { entityId: "unionpay", domains: ["unionpay.com"] },
  { entityId: "zhihu", domains: ["zhihu.com"] },
  { entityId: "nvidia", domains: ["nvidia.com", "blogs.nvidia.com"] },
  { entityId: "amd", domains: ["amd.com"] },
  { entityId: "intel", domains: ["intel.com", "newsroom.intel.com"] },
  { entityId: "tsmc", domains: ["tsmc.com"] },
  { entityId: "apple", domains: ["apple.com", "apple.com.cn"] },
  { entityId: "huawei", domains: ["huawei.com", "consumer.huawei.com"] },
  { entityId: "xiaomi", domains: ["mi.com", "xiaomi.com"] },
  { entityId: "samsung", domains: ["samsung.com", "news.samsung.com"] },
  { entityId: "qualcomm", domains: ["qualcomm.com"] },
  { entityId: "mediatek", domains: ["mediatek.com"] },
  { entityId: "micron", domains: ["micron.com"] },
  { entityId: "valve", domains: ["valvesoftware.com", "steampowered.com", "counter-strike.net", "store.steampowered.com"] },
  { entityId: "perfectworld", domains: ["csgo.com.cn", "wanmei.com", "pwesports.cn"] },
];

/** 原文里的这些写法也算提到了对应公司。 */
export const IDENTITY_CONTEXT_ALIASES: ReadonlyArray<{ entityId: string; pattern: RegExp }> = [];

/**
 * 行业事件聚簇词表（注入共享引擎 packages/backend/src/events/signature.ts）。
 * 保持零 @aihot/* 反向依赖（@aihot/contracts 依赖 @aihot/industry），换行业时仅改此处配置即可。
 */
export const GROUPING_PACK = {
  entities: [
    { id: "alibaba", pattern: /阿里巴巴|阿里云|淘宝|天猫|淘天|alibaba|taobao|tmall|闲鱼|1688/i },
    { id: "tencent", pattern: /腾讯|微信|wechat|视频号|微信小店|tencent|qq/i },
    { id: "bytedance", pattern: /字节跳动|字节|抖音|今日头条|tiktok|bytedance|豆包|飞书|火山引擎|巨量引擎/i },
    { id: "meituan", pattern: /美团|大众点评|meituan|小象超市|美团闪购|keeta/i },
    { id: "jd", pattern: /京东|jd\.com|京东外卖|京东物流/i },
    { id: "pdd", pattern: /拼多多|pinduoduo|\bpdd\b|temu/i },
    { id: "xiaohongshu", pattern: /小红书|xiaohongshu|rednote/i },
    { id: "kuaishou", pattern: /快手|kuaishou|可灵|\bkling\b/i },
    { id: "weibo", pattern: /微博|weibo/i },
    { id: "bilibili", pattern: /哔哩哔哩|b站|bilibili/i },
    { id: "baidu", pattern: /百度|baidu|文心|\bernie\b|萝卜快跑/i },
    { id: "ant", pattern: /蚂蚁集团|蚂蚁|支付宝|alipay|ant group|花呗|借呗/i },
    { id: "didi", pattern: /滴滴|\bdidi\b/i },
    { id: "netease", pattern: /网易|netease/i },
    { id: "ctrip", pattern: /携程|ctrip|trip\.com|去哪儿/i },
    { id: "shein", pattern: /shein|希音/i },
    { id: "openai", pattern: /openai|chatgpt|\bgpt[- ]?[o\d]|\bsora\b|\bcodex\b|\baltman\b|奥特曼/i },
    { id: "anthropic", pattern: /anthropic|\bclaude\b|\b(?:opus|sonnet|haiku)\s*\d|\bamodei\b/i },
    { id: "deepseek", pattern: /deepseek|深度求索/i },
    { id: "google", pattern: /google|deepmind|\bgemini\b|谷歌|notebooklm|\bveo\s?\d|antigravity/i },
    { id: "nvidia", pattern: /nvidia|英伟达|黄仁勋|blackwell|rubin|\bcuda\b|geforce|\brtx\b/i },
    { id: "amd", pattern: /\bamd\b|超威半导体|ryzen|radeon|instinct|\bepyc\b/i },
    { id: "intel", pattern: /英特尔|\bintel\b|酷睿|core ultra|至强|\bxeon\b/i },
    { id: "tsmc", pattern: /台积电|\btsmc\b|台湾积体电路/i },
    { id: "apple", pattern: /\bapple\b|苹果|iphone|ipad|macbook|\bimac\b|airpods|vision pro|apple watch/i },
    { id: "huawei", pattern: /华为|huawei|鸿蒙|harmonyos|麒麟|昇腾|ascend/i },
    { id: "xiaomi", pattern: /小米|xiaomi|\bmimo\b|redmi|澎湃os|hyperos/i },
    { id: "samsung", pattern: /三星|samsung|galaxy|exynos/i },
    { id: "qualcomm", pattern: /高通|qualcomm|骁龙|snapdragon/i },
    { id: "mediatek", pattern: /联发科|mediatek|天玑|dimensity/i },
    { id: "micron", pattern: /美光|micron/i },
    { id: "zhihu", pattern: /知乎|zhihu/i },
    { id: "valve", pattern: /\bvalve\b|steam|counter-strike|\bcs2\b|\bcsgo\b/i },
    { id: "perfectworld", pattern: /完美世界|csgo国服|cs2国服|pwesports/i },
    { id: "navi", pattern: /natus vincere|\bnavi\b/i },
    { id: "faze", pattern: /faze clan|\bfaze\b/i },
    { id: "vitality", pattern: /team vitality/i },
    { id: "spirit", pattern: /team spirit|\bspirit roster\b/i },
    { id: "g2", pattern: /\bg2 esports\b|\bg2\s+(?:cs2|csgo|counter-strike)\b/i },
    { id: "mouz", pattern: /\bmouz\b/i },
    { id: "liquid", pattern: /team liquid/i },
    { id: "astralis", pattern: /astralis/i },
    { id: "furia", pattern: /\bfuria\b/i },
    { id: "tyloo", pattern: /tyloo|天禄/i },
    { id: "rare-atom", pattern: /rare atom/i },
    { id: "lynn-vision", pattern: /lynn vision|\blvg\b/i },
    { id: "mongolz", pattern: /the mongolz|\bmongolz\b|\bmglz\b/i },
    { id: "cursor", pattern: /\bcursor\b|anysphere/i },
    { id: "openrouter", pattern: /openrouter/i },
    { id: "ai2", pattern: /\bai2\b|allen\s*ai|\ballenai\b|\bolmo\b/i },
    { id: "sensetime", pattern: /\bsensetime\b|商汤|sensenova/i },
    { id: "typesafe", pattern: /\btypesafe\b|\bjev\b/i },
    { id: "qwen", pattern: /\bqwen|通义|千问/i },
    { id: "kimi", pattern: /\bkimi\b|月之暗面|\bmoonshot\b/i },
    { id: "zhipu", pattern: /智谱|\bglm[- ]?[3-9]|\bz\.ai\b|zhipu/i },
    { id: "minimax", pattern: /minimax|海螺|hailuo|稀宇科技/i },
    { id: "xai", pattern: /\bxai\b|\bgrok\b/i },
    { id: "cac", pattern: /网信办|网信中国|国家互联网信息办公室|\bcac\b/i },
    { id: "miit", pattern: /工信部|工业和信息化部|\bmiit\b/i },
    { id: "samr", pattern: /市场监管总局|国家市场监督管理总局|\bsamr\b/i },
    { id: "nda", pattern: /国家数据局|\bnda\b/i },
    { id: "pbc", pattern: /央行|中国人民银行|人民银行|\bpbc\b/i },
    { id: "nfra", pattern: /金融监管总局|国家金融监督管理总局|\bnfra\b/i },
    { id: "caict", pattern: /信通院|中国信息通信研究院|\bcaict\b/i },
    { id: "qianxin", pattern: /奇安信|qianxin/i },
    { id: "360", pattern: /\b360\b|三六零/i },
    { id: "unionpay", pattern: /银联|云闪付|unionpay/i },
  ],
  productFamilies: [
    "微信", "wechat", "视频号", "抖音", "tiktok", "淘宝", "天猫", "支付宝", "拼多多", "temu", "美团", "大众点评",
    "京东", "小红书", "rednote", "快手", "可灵", "kling", "微博", "哔哩哔哩", "bilibili", "百度", "文心", "ernie",
    "豆包", "通义", "千问", "qwen", "混元", "hunyuan", "kimi", "glm", "chatgpt", "claude(?:\\s+(?:code|opus|sonnet|haiku))?",
    "opus", "sonnet", "haiku", "gemini", "veo", "gemma", "grok", "deepseek(?:-?(?:chat|reasoner|coder|ocr))?", "sora", "gpt",
    "llama", "mistral", "codex", "mimo", "coze", "扣子",
  ],
  familyAliases: {
    wechat: "微信",
    tiktok: "抖音",
    rednote: "小红书",
    kling: "可灵",
    ernie: "文心",
    qwen: "通义",
    hunyuan: "混元",
    opus: "claude-opus",
    sonnet: "claude-sonnet",
    haiku: "claude-haiku",
    "deepseek-chat": "deepseek",
    "deepseek-reasoner": "deepseek",
  },
  ambiguousBareFamilies: ["微信", "淘宝", "京东", "百度", "支付宝", "美团", "抖音", "step"],
  hostSurfaces: [
    /\b(微信小店|视频号|抖音电商|淘宝闪购|美团闪购|小红书电商|支付宝开放平台|京东外卖|微信支付|支付宝|云闪付)\b/gi,
    /\b(antigravity|robotics|notebooklm|gemini\s+(?:app|mac|tasks|flow)|google\s+(?:search|flow|labs|pics|photos)|claude\s+(?:code|cowork)|chatgpt\s+(?:work|mac|ios)|codex|capture)\b/gi,
  ],
  benchmarks: [
    { id: "code-arena", pattern: /\bcode\s*arena\b|webdev\s*arena/i },
    { id: "design-arena", pattern: /\bdesign\s*arena\b/i },
    { id: "vision-arena", pattern: /\bvision\s*arena\b/i },
    { id: "image-edit-arena", pattern: /image\s*edit(?:ing)?\s*arena|单图编辑|图像编辑榜/i },
    { id: "text-to-image-arena", pattern: /text[- ]to[- ]image\s*arena|文生图榜/i },
    { id: "video-arena", pattern: /\bvideo\s*arena\b/i },
    { id: "search-arena", pattern: /\bsearch\s*arena\b/i },
    { id: "aa-intelligence-index", pattern: /intelligence\s*index|智能指数/i },
    { id: "aa-coding-agent-index", pattern: /coding\s*agent\s*index/i },
    { id: "swe-bench", pattern: /\bswe[- ]?bench\b/i },
    { id: "terminal-bench", pattern: /\bterminal[- ]?bench\b/i },
    { id: "arc-agi", pattern: /\barc[- ]?agi\b/i },
    { id: "livecodebench", pattern: /\blivecodebench\b/i },
    { id: "gpqa", pattern: /\bgpqa\b/i },
  ],
  researchOrgs: ["信通院", "caict", "questmobile", "艾瑞", "易观", "极光", "idc", "counterpoint", "gartner", "canalys", "omdia"],
  rollingUrlPrefixes: [
    "https://docs.deepseek.com/updates",
    "https://api-docs.deepseek.com/updates",
    "https://cursor.com/changelog",
    "https://www.cursor.com/changelog",
    "https://docs.anthropic.com/en/release-notes",
    "https://platform.openai.com/docs/changelog",
    "https://ai.google.dev/gemini-api/docs/changelog",
  ],
} as const satisfies {
  readonly entities: ReadonlyArray<{ readonly id: string; readonly pattern: RegExp }>;
  readonly productFamilies: readonly string[];
  readonly familyAliases?: Readonly<Record<string, string>>;
  readonly ambiguousBareFamilies?: readonly string[];
  readonly hostSurfaces: readonly RegExp[];
  readonly benchmarks: ReadonlyArray<{ readonly id: string; readonly pattern: RegExp }>;
  readonly researchOrgs: readonly string[];
  readonly rollingUrlPrefixes: readonly string[];
};
