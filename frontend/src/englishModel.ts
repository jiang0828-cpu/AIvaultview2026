import type { Content } from "./types.js";

export const englishMarker = "<!-- ENGLISH_LEARNING_PROJECT -->";
export const isEnglishProject = (node: Content) => node.type === "folder" && node.scene === "life" &&
  (node.description.includes(englishMarker) || node.title === "英语学习及实战");

export interface EnglishWord { en: string; zh: string; picture: string; letter?: string; color?: string }
export const alphabet: EnglishWord[] = [
  ["apple", "苹果", "🍎"], ["ball", "球", "⚽"], ["cat", "猫", "🐱"], ["dog", "狗", "🐶"],
  ["egg", "鸡蛋", "🥚"], ["fish", "鱼", "🐟"], ["girl", "女孩", "👧"], ["hat", "帽子", "🎩"],
  ["ice cream", "冰淇淋", "🍦"], ["juice", "果汁", "🧃"], ["kite", "风筝", "🪁"], ["lion", "狮子", "🦁"],
  ["milk", "牛奶", "🥛"], ["nose", "鼻子", "👃"], ["orange", "橙子", "🍊"], ["pig", "小猪", "🐷"],
  ["queen", "女王", "👑"], ["rabbit", "兔子", "🐰"], ["sun", "太阳", "☀️"], ["tree", "树", "🌳"],
  ["umbrella", "雨伞", "☂️"], ["van", "小货车", "🚐"], ["water", "水", "💧"], ["xylophone", "木琴", "🎵"],
  ["yo-yo", "溜溜球", "🪀"], ["zebra", "斑马", "🦓"],
].map(([en, zh, picture], i) => ({ en, zh, picture, letter: String.fromCharCode(65 + i) }));

export const englishScenes: Array<{ id: string; label: string; words: EnglishWord[] }> = [
  { id: "greetings", label: "问候", words: [
    { en: "Hello", zh: "你好", picture: "👋" }, { en: "Goodbye", zh: "再见", picture: "👋" },
    { en: "Thank you", zh: "谢谢", picture: "🎁" }, { en: "Sorry", zh: "对不起", picture: "💛" },
    { en: "Please", zh: "请", picture: "🤲" }, { en: "Yes", zh: "是的", picture: "✅" },
    { en: "No", zh: "不是", picture: "🙅" }, { en: "friend", zh: "朋友", picture: "🤝" },
  ] },
  { id: "colors", label: "颜色", words: [
    ["red", "红色", "#e24a4a"], ["blue", "蓝色", "#287ed1"], ["green", "绿色", "#218748"],
    ["yellow", "黄色", "#f7cd38"], ["white", "白色", "#ffffff"], ["black", "黑色", "#222222"],
    ["pink", "粉色", "#f38eb4"], ["purple", "紫色", "#9456bd"],
  ].map(([en, zh, color]) => ({ en, zh, color, picture: "" })) },
  { id: "animals", label: "动物", words: ["cat", "dog", "fish", "rabbit"].map(en => alphabet.find(w => w.en === en)!).concat([
    { en: "bird", zh: "鸟", picture: "🐦" }, { en: "bear", zh: "熊", picture: "🐻" },
    { en: "duck", zh: "鸭子", picture: "🦆" }, { en: "frog", zh: "青蛙", picture: "🐸" },
  ]) },
  { id: "numbers", label: "数字", words: ["one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"]
    .map((en, i) => ({ en, zh: ["一", "二", "三", "四", "五", "六", "七", "八", "九", "十"][i], picture: String(i + 1) })) },
  { id: "food", label: "食物", words: ["apple", "milk", "egg", "water"].map(en => alphabet.find(w => w.en === en)!).concat([
    { en: "banana", zh: "香蕉", picture: "🍌" }, { en: "bread", zh: "面包", picture: "🍞" },
    { en: "cake", zh: "蛋糕", picture: "🍰" }, { en: "rice", zh: "米饭", picture: "🍚" },
  ]) },
  { id: "home", label: "家庭", words: [
    { en: "home", zh: "家", picture: "🏠" }, { en: "book", zh: "书", picture: "📖" },
    { en: "bag", zh: "书包", picture: "🎒" }, { en: "table", zh: "桌子", picture: "🪑" },
    { en: "chair", zh: "椅子", picture: "🪑" }, { en: "door", zh: "门", picture: "🚪" },
    { en: "bed", zh: "床", picture: "🛏️" }, { en: "light", zh: "灯", picture: "💡" },
  ] },
  { id: "school", label: "校园", words: [
    { en: "school", zh: "学校", picture: "🏫" }, { en: "teacher", zh: "老师", picture: "🧑‍🏫" },
    { en: "student", zh: "学生", picture: "🎓" }, { en: "class", zh: "课堂", picture: "📚" },
    { en: "pencil", zh: "铅笔", picture: "✏️" }, { en: "paper", zh: "纸", picture: "📄" },
    { en: "desk", zh: "书桌", picture: "🪑" }, { en: "learn", zh: "学习", picture: "💡" },
  ] },
  { id: "feelings", label: "感受", words: [
    { en: "happy", zh: "开心", picture: "😊" }, { en: "sad", zh: "难过", picture: "😢" },
    { en: "tired", zh: "累了", picture: "😴" }, { en: "hungry", zh: "饿了", picture: "🍽️" },
    { en: "thirsty", zh: "渴了", picture: "🥤" }, { en: "ready", zh: "准备好了", picture: "👍" },
    { en: "excited", zh: "兴奋", picture: "🤩" }, { en: "calm", zh: "平静", picture: "🌿" },
  ] },
  { id: "actions", label: "动作", words: [
    { en: "look", zh: "看", picture: "👀" }, { en: "listen", zh: "听", picture: "👂" },
    { en: "say", zh: "说", picture: "💬" }, { en: "read", zh: "读", picture: "📖" },
    { en: "write", zh: "写", picture: "✍️" }, { en: "open", zh: "打开", picture: "📂" },
    { en: "close", zh: "关闭", picture: "📕" }, { en: "help", zh: "帮助", picture: "🤝" },
  ] },
  { id: "nature", label: "自然", words: [
    { en: "sky", zh: "天空", picture: "🌌" }, { en: "cloud", zh: "云", picture: "☁️" },
    { en: "rain", zh: "雨", picture: "🌧️" }, { en: "wind", zh: "风", picture: "💨" },
    { en: "flower", zh: "花", picture: "🌸" }, { en: "grass", zh: "草", picture: "🌱" },
    { en: "river", zh: "河流", picture: "🏞️" }, { en: "star", zh: "星星", picture: "⭐" },
  ] },
  { id: "time", label: "时间", words: [
    { en: "morning", zh: "早上", picture: "🌅" }, { en: "afternoon", zh: "下午", picture: "☀️" },
    { en: "evening", zh: "晚上", picture: "🌆" }, { en: "today", zh: "今天", picture: "📅" },
    { en: "tomorrow", zh: "明天", picture: "➡️" }, { en: "now", zh: "现在", picture: "⏰" },
    { en: "later", zh: "稍后", picture: "⌛" }, { en: "day", zh: "日子", picture: "🌞" },
  ] },
  { id: "shapes", label: "形状", words: [
    { en: "big", zh: "大的", picture: "🔵" }, { en: "small", zh: "小的", picture: "🔹" },
    { en: "round", zh: "圆的", picture: "⚪" }, { en: "long", zh: "长的", picture: "📏" },
    { en: "short", zh: "短的", picture: "➖" }, { en: "square", zh: "正方形", picture: "⬜" },
    { en: "star", zh: "星形", picture: "⭐" }, { en: "line", zh: "线", picture: "〰️" },
  ] },
  { id: "body", label: "身体", words: [
    { en: "head", zh: "头", picture: "🙂" }, { en: "hand", zh: "手", picture: "✋" },
    { en: "foot", zh: "脚", picture: "🦶" }, { en: "eye", zh: "眼睛", picture: "👁️" },
    { en: "ear", zh: "耳朵", picture: "👂" }, { en: "mouth", zh: "嘴巴", picture: "👄" },
    { en: "stand", zh: "站", picture: "🧍" }, { en: "walk", zh: "走", picture: "🚶" },
  ] },
  { id: "transport", label: "交通", words: [
    { en: "bus", zh: "公交车", picture: "🚌" }, { en: "train", zh: "火车", picture: "🚆" },
    { en: "car", zh: "汽车", picture: "🚗" }, { en: "bike", zh: "自行车", picture: "🚲" },
    { en: "station", zh: "车站", picture: "🚉" }, { en: "ticket", zh: "票", picture: "🎫" },
    { en: "left", zh: "左边", picture: "⬅️" }, { en: "right", zh: "右边", picture: "➡️" },
  ] },
  { id: "weather", label: "天气", words: [
    { en: "sunny", zh: "晴朗", picture: "☀️" }, { en: "cloudy", zh: "多云", picture: "☁️" },
    { en: "rainy", zh: "下雨", picture: "🌧️" }, { en: "windy", zh: "有风", picture: "💨" },
    { en: "spring", zh: "春天", picture: "🌷" }, { en: "summer", zh: "夏天", picture: "🏖️" },
    { en: "coat", zh: "外套", picture: "🧥" }, { en: "shoes", zh: "鞋子", picture: "👟" },
  ] },
  { id: "shopping", label: "购物", words: [
    { en: "shop", zh: "商店", picture: "🏪" }, { en: "price", zh: "价格", picture: "🏷️" },
    { en: "money", zh: "钱", picture: "💰" }, { en: "two", zh: "两个", picture: "2️⃣" },
    { en: "please", zh: "请", picture: "🤲" }, { en: "here", zh: "这里", picture: "📍" },
    { en: "want", zh: "想要", picture: "🙋" }, { en: "buy", zh: "购买", picture: "🛒" },
  ] },
  { id: "rooms", label: "房间", words: [
    { en: "room", zh: "房间", picture: "🚪" }, { en: "box", zh: "盒子", picture: "📦" },
    { en: "floor", zh: "地板", picture: "🟫" }, { en: "pick", zh: "捡起", picture: "🤏" },
    { en: "put", zh: "放置", picture: "📥" }, { en: "open", zh: "打开", picture: "📂" },
    { en: "close", zh: "关闭", picture: "📕" }, { en: "clean", zh: "整理", picture: "🧹" },
  ] },
  { id: "descriptions", label: "描述", words: [
    { en: "fast", zh: "快的", picture: "💨" }, { en: "slow", zh: "慢的", picture: "🐢" },
    { en: "hot", zh: "热的", picture: "🔥" }, { en: "cold", zh: "冷的", picture: "🧊" },
    { en: "new", zh: "新的", picture: "✨" }, { en: "old", zh: "旧的", picture: "🕰️" },
    { en: "soft", zh: "柔软的", picture: "🧸" }, { en: "hard", zh: "坚硬的", picture: "🪨" },
  ] },
  { id: "interests", label: "兴趣", words: [
    { en: "draw", zh: "画画", picture: "🎨" }, { en: "music", zh: "音乐", picture: "🎵" },
    { en: "dance", zh: "跳舞", picture: "💃" }, { en: "swim", zh: "游泳", picture: "🏊" },
    { en: "read", zh: "阅读", picture: "📖" }, { en: "make", zh: "制作", picture: "🛠️" },
    { en: "join", zh: "参加", picture: "🤝" }, { en: "show", zh: "展示", picture: "🎁" },
  ] },
  { id: "projects", label: "作品", words: [
    { en: "idea", zh: "想法", picture: "💡" }, { en: "plan", zh: "计划", picture: "🗺️" },
    { en: "write", zh: "写下", picture: "✍️" }, { en: "draw", zh: "画出", picture: "🖍️" },
    { en: "make", zh: "做出", picture: "🔧" }, { en: "share", zh: "分享", picture: "📤" },
    { en: "show", zh: "展示", picture: "🖼️" }, { en: "good", zh: "好的", picture: "👍" },
  ] },
];

export function englishQuestion(words: EnglishWord[], index: number, random = Math.random) {
  if (words.length < 2) throw new Error("A question needs at least two words.");
  const position = ((index % words.length) + words.length) % words.length;
  const answer = words[position];
  const others = words.filter(w => w.en !== answer.en);
  const other = others[Math.floor(random() * others.length)];
  return { answer, options: random() < 0.5 ? [answer, other] : [other, answer] };
}

export const englishDialogues = [
  { title: "见面打招呼", picture: "👋", lines: [["A", "Hello!", "你好！"], ["B", "Hi!", "嗨！"], ["A", "How are you?", "你好吗？"], ["B", "I'm fine, thank you.", "我很好，谢谢。"]] },
  { title: "点心时间", picture: "🍎", lines: [["A", "Apple, please.", "请给我苹果。"], ["B", "Here you are.", "给你。"], ["A", "Thank you.", "谢谢。"], ["B", "You're welcome.", "不客气。"]] },
  { title: "礼貌道歉", picture: "💛", lines: [["A", "Sorry.", "对不起。"], ["B", "It's OK.", "没关系。"], ["A", "Thank you.", "谢谢。"]] },
  { title: "挥手告别", picture: "🌤️", lines: [["A", "Goodbye!", "再见！"], ["B", "See you!", "回头见！"], ["A", "Bye!", "拜拜！"]] },
  { title: "回到家", picture: "🏠", lines: [["A", "I'm home.", "我回家了。"], ["B", "Welcome home.", "欢迎回家。"], ["A", "Where is my bag?", "我的书包在哪里？"], ["B", "It is on the chair.", "它在椅子上。"]] },
  { title: "课堂开始", picture: "🏫", lines: [["A", "Are you ready?", "你准备好了吗？"], ["B", "Yes, I am ready.", "是的，我准备好了。"], ["A", "Open your book.", "打开你的书。"], ["B", "OK, let's learn.", "好的，我们开始学习。"]] },
  { title: "说说感受", picture: "😊", lines: [["A", "How do you feel?", "你感觉怎么样？"], ["B", "I feel happy.", "我感觉很开心。"], ["A", "Are you tired?", "你累了吗？"], ["B", "A little.", "有一点。"]] },
  { title: "一起做动作", picture: "👀", lines: [["A", "Look and listen.", "看并听。"], ["B", "I am listening.", "我在听。"], ["A", "Now say it.", "现在说出来。"], ["B", "I can say it.", "我会说。"]] },
  { title: "观察天气", picture: "☀️", lines: [["A", "Look at the sky.", "看看天空。"], ["B", "I see a cloud.", "我看见一朵云。"], ["A", "Is it raining?", "下雨了吗？"], ["B", "No, it is sunny.", "没有，天气晴朗。"]] },
  { title: "看时间", picture: "⏰", lines: [["A", "Good morning.", "早上好。"], ["B", "Good morning.", "早上好。"], ["A", "See you later.", "稍后见。"]] },
  { title: "找形状", picture: "🔵", lines: [["A", "What shape is it?", "它是什么形状？"], ["B", "It is round.", "它是圆的。"], ["A", "Good job!", "做得好！"]] },
  { title: "身体动作", picture: "✋", lines: [["A", "Stand up, please.", "请站起来。"], ["B", "I am standing.", "我站起来了。"], ["A", "Walk slowly.", "慢慢走。"]] },
  { title: "去车站", picture: "🚆", lines: [["A", "Where is the station?", "车站在哪里？"], ["B", "Go straight.", "直走。"], ["A", "Thank you.", "谢谢。"]] },
  { title: "今天的天气", picture: "🌦️", lines: [["A", "How is the weather?", "天气怎么样？"], ["B", "It is cloudy.", "多云。"], ["A", "Take your coat.", "带上你的外套。"]] },
  { title: "小商店", picture: "🛒", lines: [["A", "I want two apples, please.", "我想要两个苹果。"], ["B", "Here you are.", "给你。"], ["A", "How much is it?", "多少钱？"]] },
  { title: "整理房间", picture: "🧹", lines: [["A", "Pick up the book.", "捡起书。"], ["B", "Put it here.", "把它放这里。"], ["A", "Thank you for helping.", "谢谢你的帮助。"]] },
  { title: "兴趣邀请", picture: "🎨", lines: [["A", "What do you like?", "你喜欢什么？"], ["B", "I like drawing.", "我喜欢画画。"], ["A", "Do you want to join?", "你想参加吗？"]] },
  { title: "展示作品", picture: "🖼️", lines: [["A", "What is your idea?", "你的想法是什么？"], ["B", "This is my plan.", "这是我的计划。"], ["A", "Can you show me?", "你能展示给我吗？"]] },
];
