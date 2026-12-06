// names.js — the naming pools and log voice of Stardrift Survey: star names, planet names and
// the captain's-log phrasing that makes each discovery read like a real survey record.

import { pick } from './rng.js';

const STAR_ROOTS = [
  '天枢', '玉衡', '开阳', '摇光', '紫微', '文昌', '太微', '南门', '心宿', '参宿',
  '毕宿', '井宿', '柳宿', '翼宿', '角宿', '亢宿', '房宿', '尾宿', '斗宿', '牛宿',
  '织女', '河鼓', '天津', '辇道', '阁道', '传舍', '华盖', '璇玑', '天市', '天苑',
];

const STAR_SUFFIX = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];

const PLANET_MORPH = [
  '岚', '汐', '砾', '霜', '烬', '澜', '矶', '霭', '珀', '璇',
  '玦', '砡', '汀', '渚', '屿', '峦', '涧', '湫', '沄', '泠',
];

const PLANET_SECOND = [
  '原', '泽', '丘', '渊', '屿', '漠', '矶', '湾', '脊', '环',
  '心', '瞳', '脊', '喉', '门', '脊', '屿', '泽', '庭', '墟',
];

export function systemName(rng, index) {
  const root = STAR_ROOTS[index % STAR_ROOTS.length];
  return `${root}${STAR_SUFFIX[index % STAR_SUFFIX.length]}`;
}

export function planetName(rng, systemShort) {
  return `${pick(rng, PLANET_MORPH)}${pick(rng, PLANET_SECOND)}`;
}

export const PLANET_TYPES = {
  gas: { label: '气态巨行星', en: 'Gas Giant' },
  lava: { label: '熔岩行星', en: 'Lava World' },
  ice: { label: '冰封行星', en: 'Ice World' },
  ocean: { label: '海洋行星', en: 'Ocean World' },
  barren: { label: '荒漠行星', en: 'Barren World' },
  crystal: { label: '晶簇行星', en: 'Crystal World' },
};

// One flavour sentence per planet type, spoken in the survey log after a scan lands.
export const TYPE_FLAVOUR = {
  gas: [
    '氨云带缓缓翻卷，环面冰晶在恒星光里像一条碎银河。',
    '大红斑似的气旋已经转了至少三百年，我们只是路过的一瞬。',
    '射电噪声里有规律的低鸣，仪器说那是磁层在唱歌。',
  ],
  lava: [
    '熔岩河在夜半球亮成一张网，地壳还在年轻地生长。',
    '热浪扭曲了镜头，这里的白天能把探测器烤化。',
    '火山口喷出的硫磺羽流升到近百公里，像一面烧着的旗。',
  ],
  ice: [
    '冰盖下的暗海有微光浮动，也许只是矿物，也许不止是矿物。',
    '极光垂在冰原上，整颗星球安静得只剩风声采样。',
    '冰层裂缝里封着古老的气泡，是这颗星球出生时的呼吸。',
  ],
  ocean: [
    '全球海洋没有一块陆地，云影在蓝水面上慢慢漂移。',
    '声呐回波显示深海有大型物体移动，数据库里没有匹配项。',
    '潮汐把海水抬升了四十米，这颗星球的心跳是月亮给的。',
  ],
  barren: [
    '环形山一层叠一层，像被时间反复签名的文件。',
    '没有大气，没有水，只有辐射和尘埃，还有我们的脚印。',
    '荒原尽头有一道笔直的峡谷，直得不像天然形成。',
  ],
  crystal: [
    '晶簇在低角度光里折射出整片彩虹，频谱仪一度过载。',
    '晶体生长的方向全部指向同一颗恒星，像向日葵的田野。',
    '敲击采样传回的共振音很干净，这里的地壳是一整块乐器。',
  ],
};

// Discovery narration by kind; {name} is replaced with the planet's name.
export const DISCOVERY_LINES = {
  cache: [
    '在{name}的同步轨道上找到一枚前代测绘队的数据核心，密封完好。',
    '{name}的拉格朗日点上漂着一只数据核心，像一句没说完的话。',
    '回收成功：{name}轨道上的数据核心带着上一支队伍的全部测绘成果。',
  ],
  ruins: [
    '{name}表面发现非自然几何结构，年代测定超出仪器上限。',
    '遗迹的墙体在{name}的荒原上排成圆阵，没有任何已知文明的档案。',
    '{name}的地下空腔里排列着石碑，文字不在任何语料库中。',
  ],
  fuel: [
    '{name}的极冠下采到凝结的燃料晶体，纯度高得不像话。',
    '好运气：{name}的峡谷里裸露着燃料晶矿脉，直接补给。',
    '在{name}回收了逃生舱抛弃的燃料罐，还剩大半。',
  ],
  fragment: [
    '信标碎片！{name}的遗迹核心里嵌着第{n}块远古信标碎片，纹路正在发光。',
    '找到了：{name}深处藏着第{n}块信标碎片，它与船上的碎片产生了共鸣。',
    '第{n}块信标碎片就埋在{name}的晶簇中心，像一颗被等的种子。',
  ],
  hazard: [
    '{name}的磁层突然翻转，辐射脉冲扫过船体，外壳在报警声里发烫。',
    '扫描惊动了{name}的等离子体弧，船体被狠狠咬了一口。',
    '{name}轨道上埋着一颗失效的防御卫星，它把我们当成了目标。',
  ],
  derelict: [
    '一艘无名残骸卡在{name}的引力井边缘，货舱里还有能用的东西。',
    '{name}轨道上的漂流残骸来自六十年前的殖民船，日志只剩最后一页。',
    '残骸的信标还在闪，{name}替它守了半个世纪的夜。',
  ],
  empty: [
    '{name}测绘完毕：地形、轨道与辐射数据已归档，没有异常。',
    '{name}很安静，安静本身也是一种数据。测绘完成。',
    '在{name}没有找到前人，也没有危险，只有风和数字。测绘完成。',
  ],
};

// Warp-arrival events, picked by the warp counter stream.
export const WARP_EVENTS = {
  storm: '跃迁出口正撞上一场太阳风暴，船体在粒子流里撑了过去。',
  signal: '刚出跃迁通道就收到一段漂流信标的余音，顺手回收了它捎带的数据核心。',
  echo: '导航计算机在噪声里标出一道回声——信标碎片的共鸣方向已记录在星图上。',
  quiet: '这一跳很平稳，舷窗外的星群换了个角度，像换了一页书。',
};

export function line(rng, pool, ctx = {}) {
  let text = pick(rng, pool);
  for (const [key, value] of Object.entries(ctx)) {
    text = text.replaceAll(`{${key}}`, String(value));
  }
  return text;
}
