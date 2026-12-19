import type { TripPlace } from './types';

type HubEntry = {
  kind: 'airport' | 'station';
  name: string;
  short: string;
  code?: string;
  aliases: string[];
  coordinates: [number, number]; // [lng, lat]
};

/** Offline catalog of major Chinese & international airports and HSR/railway stations (zero paid API). */
export const TRIP_HUBS: readonly HubEntry[] = [
  // === Airports (China + major international hubs) ===
  { kind: 'airport', name: '成都天府国际机场', short: '天府', code: 'TFU', aliases: ['成都天府', '天府机场', '天府国际', '天府'], coordinates: [104.4413, 30.3125] },
  { kind: 'airport', name: '成都双流国际机场', short: '双流', code: 'CTU', aliases: ['成都双流', '双流机场', '双流国际', '双流'], coordinates: [103.9471, 30.5785] },
  { kind: 'airport', name: '北京首都国际机场', short: '北京首都', code: 'PEK', aliases: ['北京首都', '首都机场', '首都国际'], coordinates: [116.5975, 40.0799] },
  { kind: 'airport', name: '北京大兴国际机场', short: '北京大兴', code: 'PKX', aliases: ['北京大兴', '大兴机场', '大兴国际'], coordinates: [116.4106, 39.5098] },
  { kind: 'airport', name: '上海浦东国际机场', short: '上海浦东', code: 'PVG', aliases: ['上海浦东', '浦东机场', '浦东国际'], coordinates: [121.8052, 31.1443] },
  { kind: 'airport', name: '上海虹桥国际机场', short: '上海虹桥', code: 'SHA', aliases: ['上海虹桥机场', '虹桥机场'], coordinates: [121.3363, 31.1979] },
  { kind: 'airport', name: '广州白云国际机场', short: '广州白云', code: 'CAN', aliases: ['广州白云', '白云机场', '白云国际'], coordinates: [113.2988, 23.3924] },
  { kind: 'airport', name: '深圳宝安国际机场', short: '深圳宝安', code: 'SZX', aliases: ['深圳宝安', '宝安机场', '宝安国际'], coordinates: [113.8107, 22.6393] },
  { kind: 'airport', name: '重庆江北国际机场', short: '重庆江北', code: 'CKG', aliases: ['重庆江北', '江北机场', '江北国际'], coordinates: [106.6417, 29.7192] },
  { kind: 'airport', name: '西安咸阳国际机场', short: '西安咸阳', code: 'XIY', aliases: ['西安咸阳', '咸阳机场', '咸阳国际'], coordinates: [108.7516, 34.4471] },
  { kind: 'airport', name: '昆明长水国际机场', short: '昆明长水', code: 'KMG', aliases: ['昆明长水', '长水机场', '长水国际'], coordinates: [102.9292, 25.1019] },
  { kind: 'airport', name: '乌鲁木齐地窝堡国际机场', short: '乌鲁木齐', code: 'URC', aliases: ['乌鲁木齐地窝堡', '地窝堡机场', '乌鲁木齐机场', '天山国际'], coordinates: [87.4742, 43.9071] },
  { kind: 'airport', name: '拉萨贡嘎国际机场', short: '拉萨贡嘎', code: 'LXA', aliases: ['拉萨贡嘎', '贡嘎机场'], coordinates: [90.9119, 29.2978] },
  { kind: 'airport', name: '杭州萧山国际机场', short: '杭州萧山', code: 'HGH', aliases: ['杭州萧山', '萧山机场'], coordinates: [120.4344, 30.2295] },
  { kind: 'airport', name: '南京禄口国际机场', short: '南京禄口', code: 'NKG', aliases: ['南京禄口', '禄口机场'], coordinates: [118.8620, 31.7420] },
  { kind: 'airport', name: '武汉天河国际机场', short: '武汉天河', code: 'WUH', aliases: ['武汉天河', '天河机场'], coordinates: [114.2081, 30.7838] },
  { kind: 'airport', name: '长沙黄花国际机场', short: '长沙黄花', code: 'CSX', aliases: ['长沙黄花', '黄花机场'], coordinates: [113.2196, 28.1892] },
  { kind: 'airport', name: '郑州新郑国际机场', short: '郑州新郑', code: 'CGO', aliases: ['郑州新郑', '新郑机场'], coordinates: [113.8409, 34.5197] },
  { kind: 'airport', name: '青岛胶东国际机场', short: '青岛胶东', code: 'TAO', aliases: ['青岛胶东', '胶东机场'], coordinates: [120.0954, 36.3661] },
  { kind: 'airport', name: '厦门高崎国际机场', short: '厦门高崎', code: 'XMN', aliases: ['厦门高崎', '高崎机场'], coordinates: [118.1277, 24.5440] },
  { kind: 'airport', name: '三亚凤凰国际机场', short: '三亚凤凰', code: 'SYX', aliases: ['三亚凤凰', '凤凰机场'], coordinates: [109.4123, 18.3029] },
  { kind: 'airport', name: '海口美兰国际机场', short: '海口美兰', code: 'HAK', aliases: ['海口美兰', '美兰机场'], coordinates: [110.4590, 19.9349] },
  { kind: 'airport', name: '贵阳龙洞堡国际机场', short: '贵阳龙洞堡', code: 'KWE', aliases: ['贵阳龙洞堡', '龙洞堡机场'], coordinates: [106.8007, 26.5385] },
  { kind: 'airport', name: '兰州中川国际机场', short: '兰州中川', code: 'LHW', aliases: ['兰州中川', '中川机场'], coordinates: [103.6208, 36.5152] },
  { kind: 'airport', name: '西宁曹家堡国际机场', short: '西宁曹家堡', code: 'XNN', aliases: ['西宁曹家堡', '曹家堡机场'], coordinates: [102.0427, 36.5275] },
  { kind: 'airport', name: '银川河东国际机场', short: '银川河东', code: 'INC', aliases: ['银川河东', '河东机场'], coordinates: [106.3926, 38.3217] },
  { kind: 'airport', name: '哈尔滨太平国际机场', short: '哈尔滨太平', code: 'HRB', aliases: ['哈尔滨太平', '太平机场'], coordinates: [126.2503, 45.6234] },
  { kind: 'airport', name: '沈阳桃仙国际机场', short: '沈阳桃仙', code: 'SHE', aliases: ['沈阳桃仙', '桃仙机场'], coordinates: [123.4834, 41.6398] },
  { kind: 'airport', name: '大连周水子国际机场', short: '大连周水子', code: 'DLC', aliases: ['大连周水子', '周水子机场'], coordinates: [121.5386, 38.9657] },
  { kind: 'airport', name: '长春龙嘉国际机场', short: '长春龙嘉', code: 'CGQ', aliases: ['长春龙嘉', '龙嘉机场'], coordinates: [125.6849, 43.9962] },
  { kind: 'airport', name: '天津滨海国际机场', short: '天津滨海', code: 'TSN', aliases: ['天津滨海', '滨海机场'], coordinates: [117.3462, 39.1244] },
  { kind: 'airport', name: '济南遥墙国际机场', short: '济南遥墙', code: 'TNA', aliases: ['济南遥墙', '遥墙机场'], coordinates: [117.2160, 36.8572] },
  { kind: 'airport', name: '太原武宿国际机场', short: '太原武宿', code: 'TYN', aliases: ['太原武宿', '武宿机场'], coordinates: [112.6284, 37.7469] },
  { kind: 'airport', name: '呼和浩特白塔国际机场', short: '呼和浩特', code: 'HET', aliases: ['呼和浩特白塔', '白塔机场'], coordinates: [111.8241, 40.8514] },
  { kind: 'airport', name: '福州长乐国际机场', short: '福州长乐', code: 'FOC', aliases: ['福州长乐', '长乐机场'], coordinates: [119.6633, 25.9351] },
  { kind: 'airport', name: '南昌昌北国际机场', short: '南昌昌北', code: 'KHN', aliases: ['南昌昌北', '昌北机场'], coordinates: [115.9000, 28.8650] },
  { kind: 'airport', name: '合肥新桥国际机场', short: '合肥新桥', code: 'HFE', aliases: ['合肥新桥', '新桥机场'], coordinates: [116.9758, 31.9872] },
  { kind: 'airport', name: '南宁吴圩国际机场', short: '南宁吴圩', code: 'NNG', aliases: ['南宁吴圩', '吴圩机场'], coordinates: [108.1724, 22.6083] },
  { kind: 'airport', name: '桂林两江国际机场', short: '桂林两江', code: 'KWL', aliases: ['桂林两江', '两江机场'], coordinates: [110.0392, 25.2181] },
  { kind: 'airport', name: '丽江三义国际机场', short: '丽江三义', code: 'LJG', aliases: ['丽江三义', '三义机场'], coordinates: [100.2460, 26.6792] },
  { kind: 'airport', name: '大理凤仪机场', short: '大理凤仪', code: 'DLU', aliases: ['大理机场', '大理凤仪'], coordinates: [100.3194, 25.6500] },
  { kind: 'airport', name: '西双版纳嘎洒机场', short: '版纳嘎洒', code: 'JHG', aliases: ['西双版纳机场', '嘎洒机场'], coordinates: [100.7596, 21.9739] },
  { kind: 'airport', name: '九寨黄龙机场', short: '九寨黄龙', code: 'JZH', aliases: ['九黄机场', '九寨黄龙'], coordinates: [103.6833, 32.8570] },
  { kind: 'airport', name: '西昌青山机场', short: '西昌青山', code: 'XIC', aliases: ['西昌机场', '青山机场'], coordinates: [102.1844, 27.9891] },
  { kind: 'airport', name: '稻城亚丁机场', short: '稻城亚丁', code: 'DCY', aliases: ['稻城机场', '亚丁机场'], coordinates: [100.0533, 29.3231] },
  { kind: 'airport', name: '康定机场', short: '康定机场', code: 'KGT', aliases: ['康定机场'], coordinates: [101.7347, 30.1575] },
  { kind: 'airport', name: '林芝米林机场', short: '林芝米林', code: 'LZY', aliases: ['林芝机场', '米林机场'], coordinates: [94.3353, 29.3034] },
  { kind: 'airport', name: '喀什徕宁国际机场', short: '喀什徕宁', code: 'KHG', aliases: ['喀什机场', '徕宁机场'], coordinates: [76.0200, 39.5429] },
  { kind: 'airport', name: '伊宁机场', short: '伊宁机场', code: 'YIN', aliases: ['伊宁机场'], coordinates: [81.3303, 43.9558] },
  { kind: 'airport', name: '阿勒泰雪都机场', short: '阿勒泰', code: 'AAT', aliases: ['阿勒泰机场', '雪都机场'], coordinates: [88.0861, 47.7504] },
  { kind: 'airport', name: '绵阳南郊机场', short: '绵阳南郊', code: 'MIG', aliases: ['绵阳机场', '南郊机场'], coordinates: [104.7414, 31.4281] },
  { kind: 'airport', name: '宜宾五粮液机场', short: '宜宾五粮液', code: 'YBP', aliases: ['宜宾机场', '五粮液机场'], coordinates: [104.5444, 28.8003] },
  { kind: 'airport', name: '泸州云龙机场', short: '泸州云龙', code: 'LZO', aliases: ['泸州机场', '云龙机场'], coordinates: [105.4730, 29.0355] },
  { kind: 'airport', name: '香港国际机场', short: '香港', code: 'HKG', aliases: ['香港机场', '赤鱲角'], coordinates: [113.9185, 22.3080] },
  { kind: 'airport', name: '澳门国际机场', short: '澳门', code: 'MFM', aliases: ['澳门机场'], coordinates: [113.5915, 22.1496] },
  { kind: 'airport', name: '台北桃园国际机场', short: '台北桃园', code: 'TPE', aliases: ['台北桃园', '桃园机场'], coordinates: [121.2342, 25.0797] },
  { kind: 'airport', name: '东京成田国际机场', short: '东京成田', code: 'NRT', aliases: ['东京成田', '成田机场'], coordinates: [140.3929, 35.7720] },
  { kind: 'airport', name: '东京羽田国际机场', short: '东京羽田', code: 'HND', aliases: ['东京羽田', '羽田机场'], coordinates: [139.7798, 35.5494] },
  { kind: 'airport', name: '大阪关西国际机场', short: '大阪关西', code: 'KIX', aliases: ['大阪关西', '关西机场'], coordinates: [135.2440, 34.4347] },
  { kind: 'airport', name: '首尔仁川国际机场', short: '首尔仁川', code: 'ICN', aliases: ['首尔仁川', '仁川机场'], coordinates: [126.4407, 37.4602] },
  { kind: 'airport', name: '新加坡樟宜机场', short: '新加坡', code: 'SIN', aliases: ['新加坡樟宜', '樟宜机场'], coordinates: [103.9915, 1.3644] },
  { kind: 'airport', name: '曼谷素万那普机场', short: '曼谷', code: 'BKK', aliases: ['曼谷素万那普', '素万那普'], coordinates: [100.7501, 13.6900] },
  { kind: 'airport', name: '吉隆坡国际机场', short: '吉隆坡', code: 'KUL', aliases: ['吉隆坡机场'], coordinates: [101.7099, 2.7456] },
  { kind: 'airport', name: '迪拜国际机场', short: '迪拜', code: 'DXB', aliases: ['迪拜机场'], coordinates: [55.3657, 25.2532] },
  { kind: 'airport', name: '伦敦希思罗机场', short: '伦敦', code: 'LHR', aliases: ['伦敦希思罗', '希思罗'], coordinates: [-0.4543, 51.4700] },
  { kind: 'airport', name: '巴黎戴高乐机场', short: '巴黎', code: 'CDG', aliases: ['巴黎戴高乐', '戴高乐'], coordinates: [2.5479, 49.0097] },
  { kind: 'airport', name: '法兰克福国际机场', short: '法兰克福', code: 'FRA', aliases: ['法兰克福机场'], coordinates: [8.5622, 50.0379] },
  { kind: 'airport', name: '悉尼金斯福德机场', short: '悉尼', code: 'SYD', aliases: ['悉尼机场'], coordinates: [151.1772, -33.9461] },
  { kind: 'airport', name: '洛杉矶国际机场', short: '洛杉矶', code: 'LAX', aliases: ['洛杉矶机场'], coordinates: [-118.4085, 33.9416] },
  { kind: 'airport', name: '旧金山国际机场', short: '旧金山', code: 'SFO', aliases: ['旧金山机场'], coordinates: [-122.3790, 37.6213] },
  { kind: 'airport', name: '纽约肯尼迪机场', short: '纽约', code: 'JFK', aliases: ['纽约肯尼迪', '肯尼迪机场'], coordinates: [-73.7781, 40.6413] },

  // === Railway & HSR Stations (China major hubs) ===
  { kind: 'station', name: '成都东站', short: '成都东', aliases: ['成都东站', '成都东'], coordinates: [104.1411, 30.6295] },
  { kind: 'station', name: '成都西站', short: '成都西', aliases: ['成都西站', '成都西'], coordinates: [103.9896, 30.6889] },
  { kind: 'station', name: '成都南站', short: '成都南', aliases: ['成都南站', '成都南'], coordinates: [104.0695, 30.6061] },
  { kind: 'station', name: '成都站', short: '成都站', aliases: ['成都站', '火车北站'], coordinates: [104.0736, 30.6974] },
  { kind: 'station', name: '双流机场站', short: '双流机场站', aliases: ['双流机场站'], coordinates: [103.9562, 30.5675] },
  { kind: 'station', name: '天府机场站', short: '天府机场站', aliases: ['天府机场站'], coordinates: [104.4426, 30.3121] },
  { kind: 'station', name: '资阳北站', short: '资阳北', aliases: ['资阳北站', '资阳北'], coordinates: [104.6494, 30.1456] },
  { kind: 'station', name: '内江北站', short: '内江北', aliases: ['内江北站', '内江北'], coordinates: [105.0596, 29.6227] },
  { kind: 'station', name: '永川东站', short: '永川东', aliases: ['永川东站', '永川东'], coordinates: [105.9437, 29.3607] },
  { kind: 'station', name: '重庆北站', short: '重庆北', aliases: ['重庆北站', '重庆北'], coordinates: [106.5499, 29.6095] },
  { kind: 'station', name: '重庆西站', short: '重庆西', aliases: ['重庆西站', '重庆西'], coordinates: [106.4368, 29.4981] },
  { kind: 'station', name: '沙坪坝站', short: '沙坪坝', aliases: ['沙坪坝站', '沙坪坝'], coordinates: [106.4628, 29.5579] },
  { kind: 'station', name: '乐山站', short: '乐山', aliases: ['乐山站', '乐山'], coordinates: [103.7192, 29.6054] },
  { kind: 'station', name: '峨眉山站', short: '峨眉山', aliases: ['峨眉山站', '峨眉山'], coordinates: [103.4573, 29.5752] },
  { kind: 'station', name: '宜宾西站', short: '宜宾西', aliases: ['宜宾西站', '宜宾西'], coordinates: [104.5811, 28.7495] },
  { kind: 'station', name: '自贡站', short: '自贡', aliases: ['自贡站', '自贡'], coordinates: [104.8058, 29.3081] },
  { kind: 'station', name: '泸州站', short: '泸州', aliases: ['泸州站', '泸州'], coordinates: [105.4146, 28.9488] },
  { kind: 'station', name: '雅安站', short: '雅安', aliases: ['雅安站', '雅安'], coordinates: [103.0581, 30.0029] },
  { kind: 'station', name: '西昌西站', short: '西昌西', aliases: ['西昌西站', '西昌西'], coordinates: [102.1892, 27.8788] },
  { kind: 'station', name: '攀枝花南站', short: '攀枝花南', aliases: ['攀枝花南站', '攀枝花南'], coordinates: [101.7377, 26.5305] },
  { kind: 'station', name: '绵阳站', short: '绵阳', aliases: ['绵阳站', '绵阳'], coordinates: [104.7037, 31.4648] },
  { kind: 'station', name: '德阳站', short: '德阳', aliases: ['德阳站', '德阳'], coordinates: [104.3746, 31.1489] },
  { kind: 'station', name: '江油站', short: '江油', aliases: ['江油站', '江油'], coordinates: [104.7259, 31.7871] },
  { kind: 'station', name: '广元站', short: '广元', aliases: ['广元站', '广元'], coordinates: [105.8156, 32.4446] },
  { kind: 'station', name: '茂县站', short: '茂县', aliases: ['茂县站', '茂县'], coordinates: [103.8548, 31.6821] },
  { kind: 'station', name: '松潘站', short: '松潘', aliases: ['松潘站', '松潘'], coordinates: [103.6122, 32.6377] },
  { kind: 'station', name: '黄龙九寨站', short: '黄龙九寨', aliases: ['黄龙九寨站', '黄龙九寨'], coordinates: [103.6712, 32.8936] },
  { kind: 'station', name: '陇南站', short: '陇南', aliases: ['陇南站', '陇南'], coordinates: [104.9609, 33.3688] },
  { kind: 'station', name: '兰州站', short: '兰州', aliases: ['兰州站', '兰州'], coordinates: [103.8508, 36.0342] },
  { kind: 'station', name: '兰州西站', short: '兰州西', aliases: ['兰州西站', '兰州西'], coordinates: [103.7510, 36.0637] },
  { kind: 'station', name: '西宁站', short: '西宁', aliases: ['西宁站', '西宁'], coordinates: [101.8124, 36.6209] },
  { kind: 'station', name: '格尔木站', short: '格尔木', aliases: ['格尔木站', '格尔木'], coordinates: [94.9096, 36.3849] },
  { kind: 'station', name: '拉萨站', short: '拉萨', aliases: ['拉萨站', '拉萨'], coordinates: [91.0736, 29.6279] },
  { kind: 'station', name: '乌鲁木齐站', short: '乌鲁木齐', aliases: ['乌鲁木齐站'], coordinates: [87.5290, 43.8415] },
  { kind: 'station', name: '吐鲁番北站', short: '吐鲁番北', aliases: ['吐鲁番北站', '吐鲁番北'], coordinates: [89.1707, 43.0054] },
  { kind: 'station', name: '嘉峪关南站', short: '嘉峪关南', aliases: ['嘉峪关南站', '嘉峪关南'], coordinates: [98.2683, 39.7294] },
  { kind: 'station', name: '敦煌站', short: '敦煌', aliases: ['敦煌站', '敦煌'], coordinates: [94.7975, 40.1684] },
  { kind: 'station', name: '西安北站', short: '西安北', aliases: ['西安北站', '西安北'], coordinates: [108.9388, 34.3767] },
  { kind: 'station', name: '西安站', short: '西安', aliases: ['西安站', '西安'], coordinates: [108.9631, 34.2778] },
  { kind: 'station', name: '汉中站', short: '汉中', aliases: ['汉中站', '汉中'], coordinates: [107.0315, 33.0811] },
  { kind: 'station', name: '宝鸡南站', short: '宝鸡南', aliases: ['宝鸡南站', '宝鸡南'], coordinates: [107.2202, 34.3315] },
  { kind: 'station', name: '天水南站', short: '天水南', aliases: ['天水南站', '天水南'], coordinates: [105.8473, 34.5582] },
  { kind: 'station', name: '北京西站', short: '北京西', aliases: ['北京西站', '北京西'], coordinates: [116.3212, 39.8949] },
  { kind: 'station', name: '北京南站', short: '北京南', aliases: ['北京南站', '北京南'], coordinates: [116.3790, 39.8651] },
  { kind: 'station', name: '北京丰台站', short: '北京丰台', aliases: ['北京丰台站', '北京丰台'], coordinates: [116.3029, 39.8520] },
  { kind: 'station', name: '北京朝阳站', short: '北京朝阳', aliases: ['北京朝阳站', '北京朝阳'], coordinates: [116.5067, 39.9462] },
  { kind: 'station', name: '北京北站', short: '北京北', aliases: ['北京北站', '北京北'], coordinates: [116.3532, 39.9415] },
  { kind: 'station', name: '北京站', short: '北京站', aliases: ['北京站'], coordinates: [116.4272, 39.9028] },
  { kind: 'station', name: '天津西站', short: '天津西', aliases: ['天津西站', '天津西'], coordinates: [117.1636, 39.1581] },
  { kind: 'station', name: '天津站', short: '天津', aliases: ['天津站', '天津'], coordinates: [117.2098, 39.1355] },
  { kind: 'station', name: '石家庄站', short: '石家庄', aliases: ['石家庄站', '石家庄'], coordinates: [114.4847, 38.0124] },
  { kind: 'station', name: '太原南站', short: '太原南', aliases: ['太原南站', '太原南'], coordinates: [112.6054, 37.7924] },
  { kind: 'station', name: '郑州东站', short: '郑州东', aliases: ['郑州东站', '郑州东'], coordinates: [113.7785, 34.7592] },
  { kind: 'station', name: '郑州站', short: '郑州', aliases: ['郑州站', '郑州'], coordinates: [113.6584, 34.7458] },
  { kind: 'station', name: '武汉站', short: '武汉', aliases: ['武汉站', '武汉'], coordinates: [114.4244, 30.6073] },
  { kind: 'station', name: '汉口站', short: '汉口', aliases: ['汉口站', '汉口'], coordinates: [114.2547, 30.6197] },
  { kind: 'station', name: '武昌站', short: '武昌', aliases: ['武昌站', '武昌'], coordinates: [114.3168, 30.5284] },
  { kind: 'station', name: '长沙南站', short: '长沙南', aliases: ['长沙南站', '长沙南'], coordinates: [113.0652, 28.1472] },
  { kind: 'station', name: '长沙站', short: '长沙', aliases: ['长沙站', '长沙'], coordinates: [113.0128, 28.1944] },
  { kind: 'station', name: '上海虹桥站', short: '上海虹桥', aliases: ['上海虹桥站', '上海虹桥', '虹桥站'], coordinates: [121.3204, 31.1941] },
  { kind: 'station', name: '上海站', short: '上海站', aliases: ['上海站'], coordinates: [121.4557, 31.2494] },
  { kind: 'station', name: '上海南站', short: '上海南', aliases: ['上海南站', '上海南'], coordinates: [121.4301, 31.1544] },
  { kind: 'station', name: '杭州东站', short: '杭州东', aliases: ['杭州东站', '杭州东'], coordinates: [120.2127, 30.2909] },
  { kind: 'station', name: '杭州西站', short: '杭州西', aliases: ['杭州西站', '杭州西'], coordinates: [119.9923, 30.3129] },
  { kind: 'station', name: '南京南站', short: '南京南', aliases: ['南京南站', '南京南'], coordinates: [118.7978, 31.9690] },
  { kind: 'station', name: '苏州站', short: '苏州', aliases: ['苏州站', '苏州'], coordinates: [120.6104, 31.3297] },
  { kind: 'station', name: '合肥南站', short: '合肥南', aliases: ['合肥南站', '合肥南'], coordinates: [117.2916, 31.7976] },
  { kind: 'station', name: '广州南站', short: '广州南', aliases: ['广州南站', '广州南'], coordinates: [113.2690, 22.9890] },
  { kind: 'station', name: '广州东站', short: '广州东', aliases: ['广州东站', '广州东'], coordinates: [113.3249, 23.1506] },
  { kind: 'station', name: '广州白云站', short: '广州白云站', aliases: ['广州白云站'], coordinates: [113.2414, 23.1950] },
  { kind: 'station', name: '深圳北站', short: '深圳北', aliases: ['深圳北站', '深圳北'], coordinates: [114.0292, 22.6097] },
  { kind: 'station', name: '福田站', short: '福田', aliases: ['福田站', '福田'], coordinates: [114.0566, 22.5382] },
  { kind: 'station', name: '香港西九龙站', short: '西九龙', aliases: ['香港西九龙', '西九龙站', '西九龙'], coordinates: [114.1649, 22.3036] },
  { kind: 'station', name: '昆明南站', short: '昆明南', aliases: ['昆明南站', '昆明南'], coordinates: [102.8606, 24.8648] },
  { kind: 'station', name: '昆明站', short: '昆明', aliases: ['昆明站', '昆明'], coordinates: [102.7219, 25.0155] },
  { kind: 'station', name: '大理站', short: '大理', aliases: ['大理站', '大理'], coordinates: [100.2512, 25.5882] },
  { kind: 'station', name: '丽江站', short: '丽江', aliases: ['丽江站', '丽江'], coordinates: [100.2208, 26.8099] },
  { kind: 'station', name: '香格里拉站', short: '香格里拉', aliases: ['香格里拉站', '香格里拉'], coordinates: [99.6939, 27.7918] },
  { kind: 'station', name: '贵阳北站', short: '贵阳北', aliases: ['贵阳北站', '贵阳北'], coordinates: [106.6744, 26.6177] },
  { kind: 'station', name: '贵阳东站', short: '贵阳东', aliases: ['贵阳东站', '贵阳东'], coordinates: [106.7627, 26.6537] },
  { kind: 'station', name: '南宁东站', short: '南宁东', aliases: ['南宁东站', '南宁东'], coordinates: [108.4275, 22.8452] },
  { kind: 'station', name: '桂林北站', short: '桂林北', aliases: ['桂林北站', '桂林北'], coordinates: [110.3031, 25.3274] },
  { kind: 'station', name: '厦门北站', short: '厦门北', aliases: ['厦门北站', '厦门北'], coordinates: [118.0740, 24.6368] },
  { kind: 'station', name: '福州站', short: '福州', aliases: ['福州站', '福州'], coordinates: [119.3204, 26.1160] },
  { kind: 'station', name: '南昌西站', short: '南昌西', aliases: ['南昌西站', '南昌西'], coordinates: [115.7924, 28.6186] },
  { kind: 'station', name: '济南西站', short: '济南西', aliases: ['济南西站', '济南西'], coordinates: [116.8902, 36.6684] },
  { kind: 'station', name: '青岛北站', short: '青岛北', aliases: ['青岛北站', '青岛北'], coordinates: [120.3746, 36.1695] },
  { kind: 'station', name: '沈阳北站', short: '沈阳北', aliases: ['沈阳北站', '沈阳北'], coordinates: [123.4342, 41.8171] },
  { kind: 'station', name: '长春西站', short: '长春西', aliases: ['长春西站', '长春西'], coordinates: [125.2116, 43.8768] },
  { kind: 'station', name: '哈尔滨西站', short: '哈尔滨西', aliases: ['哈尔滨西站', '哈尔滨西'], coordinates: [126.5747, 45.7064] },
  { kind: 'station', name: '大连北站', short: '大连北', aliases: ['大连北站', '大连北'], coordinates: [121.6095, 39.0159] },
  { kind: 'station', name: '三亚站', short: '三亚', aliases: ['三亚站', '三亚'], coordinates: [109.4959, 18.2940] },
  { kind: 'station', name: '海口东站', short: '海口东', aliases: ['海口东站', '海口东'], coordinates: [110.3422, 19.9854] },
];

/** Default city fallbacks when user text says only "北京" / "成都" / "上海" without terminal or station suffix. */
const CITY_FALLBACK_AIRPORT: Record<string, string> = {
  成都: 'TFU',
  北京: 'PEK',
  上海: 'PVG',
  广州: 'CAN',
  深圳: 'SZX',
  重庆: 'CKG',
  西安: 'XIY',
  昆明: 'KMG',
  乌鲁木齐: 'URC',
  拉萨: 'LXA',
  杭州: 'HGH',
  南京: 'NKG',
  武汉: 'WUH',
  长沙: 'CSX',
  郑州: 'CGO',
  青岛: 'TAO',
  厦门: 'XMN',
  三亚: 'SYX',
  海口: 'HAK',
  贵阳: 'KWE',
  兰州: 'LHW',
  西宁: 'XNN',
  银川: 'INC',
  哈尔滨: 'HRB',
  沈阳: 'SHE',
  大连: 'DLC',
  长春: 'CGQ',
  天津: 'TSN',
  济南: 'TNA',
  太原: 'TYN',
  呼和浩特: 'HET',
  福州: 'FOC',
  南昌: 'KHN',
  合肥: 'HFE',
  南宁: 'NNG',
  桂林: 'KWL',
  丽江: 'LJG',
  大理: 'DLU',
  西昌: 'XIC',
  绵阳: 'MIG',
  宜宾: 'YBP',
  香港: 'HKG',
  澳门: 'MFM',
  台北: 'TPE',
  东京: 'NRT',
  大阪: 'KIX',
  首尔: 'ICN',
  新加坡: 'SIN',
  曼谷: 'BKK',
  吉隆坡: 'KUL',
  迪拜: 'DXB',
  伦敦: 'LHR',
  巴黎: 'CDG',
  法兰克福: 'FRA',
  悉尼: 'SYD',
  洛杉矶: 'LAX',
  旧金山: 'SFO',
  纽约: 'JFK',
};

const CITY_FALLBACK_STATION: Record<string, string> = {
  成都: '成都东站',
  重庆: '重庆北站',
  北京: '北京西站',
  上海: '上海虹桥站',
  广州: '广州南站',
  深圳: '深圳北站',
  杭州: '杭州东站',
  南京: '南京南站',
  武汉: '武汉站',
  长沙: '长沙南站',
  西安: '西安北站',
  郑州: '郑州东站',
  兰州: '兰州站',
  西宁: '西宁站',
  拉萨: '拉萨站',
  乌鲁木齐: '乌鲁木齐站',
  昆明: '昆明南站',
  贵阳: '贵阳北站',
  南宁: '南宁东站',
  桂林: '桂林北站',
  厦门: '厦门北站',
  福州: '福州站',
  南昌: '南昌西站',
  合肥: '合肥南站',
  济南: '济南西站',
  青岛: '青岛北站',
  天津: '天津站',
  石家庄: '石家庄站',
  太原: '太原南站',
  沈阳: '沈阳北站',
  长春: '长春西站',
  哈尔滨: '哈尔滨西站',
  大连: '大连北站',
  三亚: '三亚站',
  海口: '海口东站',
  西昌: '西昌西站',
};

function toPlace(entry: HubEntry, terminal?: string): TripPlace {
  const cleanTerminal = terminal?.trim().toUpperCase();
  const baseLabel = entry.kind === 'airport' ? entry.short : entry.name;
  return {
    name: cleanTerminal && entry.kind === 'airport' ? `${baseLabel} ${cleanTerminal}` : baseLabel,
    short: entry.short,
    code: entry.code,
    terminal: cleanTerminal || undefined,
    coordinates: [entry.coordinates[0], entry.coordinates[1]],
  };
}

/** Resolve an airport or railway station name / IATA code to exact coordinates. */
export function resolveHub(raw: string, preferredKind: 'airport' | 'station'): TripPlace | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const terminalMatch = trimmed.match(/\b(T[1-5])\b/i) ?? trimmed.match(/([1-5])号?航站楼/);
  const terminal = terminalMatch ? `T${terminalMatch[1].replace(/^T/i, '')}` : undefined;
  const cleaned = trimmed
    .replace(/\b(T[1-5])\b/gi, '')
    .replace(/[1-5]号?航站楼/g, '')
    .replace(/[()（）【】[\]·\s]+/g, '')
    .trim();

  // 1. Exact IATA code match
  const iata = trimmed.match(/\b([A-Z]{3})\b/)?.[1];
  if (iata) {
    const byCode = TRIP_HUBS.find((h) => h.code === iata);
    if (byCode) return toPlace(byCode, terminal);
  }

  // 2. Longest alias match prioritizing preferredKind
  const candidates = TRIP_HUBS
    .filter((h) => h.kind === preferredKind)
    .concat(TRIP_HUBS.filter((h) => h.kind !== preferredKind));

  let best: { entry: HubEntry; score: number } | null = null;
  for (const entry of candidates) {
    const kindBonus = entry.kind === preferredKind ? 100 : 0;
    const names = [entry.name, entry.short, ...entry.aliases];
    for (const alias of names) {
      if (!alias) continue;
      if (cleaned === alias) {
        return toPlace(entry, terminal);
      }
      if (cleaned.includes(alias) || alias.includes(cleaned)) {
        const len = Math.min(alias.length, cleaned.length);
        if (len < 2) continue;
        const score = kindBonus + len * 10 - Math.abs(alias.length - cleaned.length);
        if (!best || score > best.score) best = { entry, score };
      }
    }
  }
  if (best) return toPlace(best.entry, terminal);

  // 3. City fallback
  if (preferredKind === 'airport') {
    for (const [city, code] of Object.entries(CITY_FALLBACK_AIRPORT)) {
      if (cleaned.includes(city)) {
        const entry = TRIP_HUBS.find((h) => h.code === code);
        if (entry) return toPlace(entry, terminal);
      }
    }
  } else {
    for (const [city, stationName] of Object.entries(CITY_FALLBACK_STATION)) {
      if (cleaned.includes(city)) {
        const entry = TRIP_HUBS.find((h) => h.name === stationName);
        if (entry) return toPlace(entry);
      }
    }
  }
  return null;
}

export function findHubsInText(text: string, preferredKind: 'airport' | 'station'): Array<{ place: TripPlace; index: number }> {
  const hits: Array<{ place: TripPlace; index: number; len: number }> = [];
  const sameKind = TRIP_HUBS.filter((h) => h.kind === preferredKind);
  const terms: Array<{ entry: HubEntry; term: string }> = [];
  for (const entry of sameKind) {
    const uniq = new Set([entry.name, ...entry.aliases]);
    if (entry.code) uniq.add(entry.code);
    for (const term of uniq) {
      if (term.length >= 2) terms.push({ entry, term });
    }
  }
  // Sort longest terms first so "成都天府国际机场" beats "天府"
  terms.sort((a, b) => b.term.length - a.term.length);

  const occupied = new Uint8Array(text.length);
  for (const { entry, term } of terms) {
    let from = 0;
    while (from < text.length) {
      const idx = text.indexOf(term, from);
      if (idx === -1) break;
      from = idx + term.length;
      if (entry.code === term) {
        const prev = idx > 0 ? text[idx - 1] : ' ';
        const next = idx + term.length < text.length ? text[idx + term.length] : ' ';
        if (/[A-Za-z0-9]/.test(prev) || /[A-Za-z0-9]/.test(next)) continue;
      }
      let overlap = false;
      for (let i = idx; i < idx + term.length; i++) {
        if (occupied[i]) { overlap = true; break; }
      }
      if (overlap) continue;
      for (let i = idx; i < idx + term.length; i++) occupied[i] = 1;
      const tail = text.slice(idx + term.length, idx + term.length + 10);
      const tMatch = tail.match(/^\s*(?:[-(（]?\s*)(T[1-5]|[1-5]号?航站楼)/i);
      const terminal = tMatch ? `T${tMatch[1].replace(/^T|号?航站楼$/gi, '')}` : undefined;
      hits.push({ place: toPlace(entry, terminal), index: idx, len: term.length });
    }
  }

  // City fallback scan if fewer than 2 specific hubs matched
  if (hits.length < 2) {
    const fallbackMap = preferredKind === 'airport' ? CITY_FALLBACK_AIRPORT : CITY_FALLBACK_STATION;
    const cities = Object.keys(fallbackMap).sort((a, b) => b.length - a.length);
    for (const city of cities) {
      const idx = text.indexOf(city);
      if (idx === -1) continue;
      let overlap = false;
      for (let i = idx; i < idx + city.length; i++) {
        if (occupied[i]) { overlap = true; break; }
      }
      if (overlap) continue;
      const target = fallbackMap[city];
      const entry = TRIP_HUBS.find((h) => h.code === target || h.name === target);
      if (!entry) continue;
      for (let i = idx; i < idx + city.length; i++) occupied[i] = 1;
      const tail = text.slice(idx + city.length, idx + city.length + 8);
      const tMatch = tail.match(/^\s*(T[1-5]|[1-5]号?航站楼)/i);
      const terminal = tMatch ? `T${tMatch[1].replace(/^T|号?航站楼$/gi, '')}` : undefined;
      hits.push({ place: toPlace(entry, terminal), index: idx, len: city.length });
    }
  }

  hits.sort((a, b) => a.index - b.index);
  // Deduplicate identical consecutive hubs
  const deduped: Array<{ place: TripPlace; index: number }> = [];
  for (const hit of hits) {
    const prev = deduped[deduped.length - 1];
    if (prev && prev.place.short === hit.place.short && prev.place.code === hit.place.code) continue;
    deduped.push({ place: hit.place, index: hit.index });
  }
  return deduped;
}
