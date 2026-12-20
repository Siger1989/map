# 山兔地点检索与地图标记

## 用户行为

自动搜索会合并可用的在线搜索、已保存的标记、GeoNames 全国地名与独立的云南 OSM 地点库。路线起终点也能使用云南地点。在主搜索中点击结果沿用山兔的保存标记和定位流程，同名异地要核对地址和距离。没有可信坐标时可用原名手选地图点。搜索页不再跳至外部应用搜索。短链接只处理官方高德短域名返回的单地点跳转，网页脚本、路线和只有地点 ID 的链接不给出推测坐标。

## 开放数据

云南包由 [Geofabrik 云南](https://download.geofabrik.de/asia/china/yunnan.html) 生成，归属 © OpenStreetMap contributors，按 [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) 提供。完整衍生库和出处保留在 public/poi-osm，并随 APK 提供。它与 GeoNames、用户标记、在线服务数据各自独立，按查询合并显示。重新提取可运行以下命令。

\`\`\`sh
python -m pip install osmium
python scripts/build-osm-poi.py yunnan-latest.osm.pbf public/poi-osm/yunnan.tsv
node --experimental-strip-types --test tests/open-places.test.mjs
\`\`\`

更新时同步 LICENSE.txt 中的时间戳、校验值和校验用例。仅提取有名称的点和简单闭合区域，范围内的参考位置不能代替入口。不覆盖复杂多边形关系、未收录和未命名商户。区域快照无自动更新。手填城市时只使用名称或地址能明确匹配该地区的记录，缺少城市字段的条目可能被筛掉。扩展到更多省份前先评估覆盖率和体积，采用分区索引避免全量载入。

## 可选高德服务

默认关闭。先确认在当前底图展示、坐标处理和保存选中标记等用途获得适用授权。[服务协议](https://lbs.amap.com/pages/terms/) 与 [计费说明](https://lbs.amap.com/upgrade)。不得采集高德结果生成离线库。

服务端部署 app/api/place-search/route.ts，参考 config/domestic-maps.env.example。上游 Web 服务密钥只放服务端环境。服务端须显式启用。客户端用构建变量预设 HTTPS 域名，或在搜索筛选中填写受信任的服务地址。自动检索向该服务提交关键词和用户填写的城市，不传设备坐标、用户图库和标记。返回结果经一次 GCJ-02 转 WGS84 后进入山兔选择流程。

部署前使用受控网络或接入层认证，确保反向代理覆盖来源 IP 头，设置共享总配额、并发限制和预算停止条件。当前内存限流仅适用于单实例，CORS 不提供身份验证。禁止对外开放无保护的代理，日志不得包含密钥、完整上游 URL 和原始搜索词。服务端和真机在线结果尚未验收。
