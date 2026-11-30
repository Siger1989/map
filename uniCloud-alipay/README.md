# 山兔好友与私聊云服务

使用 uniCloud 支付宝云。单个 Node.js 18 HTTP 云函数提供账号、好友、组队、私聊和经用户明确授权的队内位置共享。客户端以 JSON POST 访问，并用本设备生成的随机凭据登录。

## 部署

1. 在 HBuilderX 中打开或新建一个空白 uni-app 云项目，将本目录下的 `cloudfunctions` 和 `database` 放进该项目的 `uniCloud-alipay`，关联自己控制的支付宝云服务空间。
2. 初始化数据库，核对 `shantu-social-profiles`、`shantu-social-relations`、`shantu-social-messages`、`shantu-social-inbox`、`shantu-social-teams`、`shantu-social-team-members`、`shantu-social-team-invites` 和 `shantu-social-team-locations` 的 Schema 及索引已上传。普通客户端读、写、删均禁用。账号、消息去重、一人一队和队伍定位读取使用数据库自带的唯一 `_id`。
3. 上传 `shantu-team-social` 云函数，在 uniCloud 控制台核对 Node.js 18 和 URL 化路径 `/shantu-social`。旧函数 `shantu-social` 退役时须先解除其 URL 化绑定。复制现用函数的 HTTPS URL 化地址给山兔构建配置。以控制台给出的 URL 为准，部署文件中无需存放 URL、服务空间密钥或设备密钥。
4. 用实际网页版及两台测试设备检查 HTTPS 和跨域请求。以独立账号测试改名、互加、拒绝、双向消息、至少 31 条历史的翻页、发送重试、地图标记和位置共享的启用、替换与撤销。再用独立第三个账号确认私聊与共享位置不可访问，并检查普通客户端无法直读集合。云日志只排查错误状态，避免记录请求正文。

参考 [HTTP 云函数](https://doc.dcloud.net.cn/uniCloud/http.html)、[云函数配置](https://doc.dcloud.net.cn/uniCloud/cf-functions.html)、[支付宝云索引类型](https://doc.dcloud.net.cn/uniCloud/db-index.html) 和 [DB Schema 权限](https://doc.dcloud.net.cn/uniCloud/schema.html)。

### Windows 官方命令行

在 Windows 上使用 HBuilderX 安装目录里的 `cli.exe`，启动 HBuilderX 并导入上面准备的 uni-app 项目。若云开发命令未出现，运行 `cli.exe installPlugin --name unicloud` 安装官方云开发插件。完成 HBuilderX 桌面端的 DCloud 登录后，在项目的 `manifest.json` 打开「基础配置 → uni-app 应用标识」，获取属于该账号的 AppID。CLI 在 AppID 空白时无法列出支付宝云空间。使用自己控制的专用空间，首次写入前核对归属、启用状态和费用。以下命令使用 PowerShell，`$cli` 与 `$projectPath` 对应实际安装及项目目录。

```powershell
& $cli project open --path $projectPath
$projectName = Split-Path $projectPath -Leaf
& $cli cloud functions --list space --prj $projectName --provider alipay
```

选择已核对的 `$spaceId` 后先关联，再初始化数据库和上传函数。部署后在控制台核对集合权限、两个好友关系索引、一个消息索引、两个组队邀请索引以及函数 URL。更新既有空间时，上传新队伍定位集合 Schema。原 `shantu-social-locations` 集合及历史数据保留，当前版队伍定位只读写 `shantu-social-team-locations`。退役函数只返回 HTTP 410，其部署文件中不设置 URL 化路径。

```powershell
& $cli cloud functions --prj $projectName --provider alipay --assignspace $spaceId
& $cli cloud functions --prj $projectName --provider alipay --initdatabase
& $cli cloud functions --upload cloudfunction --prj $projectName --provider alipay --name shantu-team-social
```

参考 [HBuilderX 官方 CLI](https://hx.dcloud.net.cn/cli/README) 和 [uniCloud 资源命令](https://hx.dcloud.net.cn/cli/uniCloud)。

## 接口

每个 POST 使用 `Content-Type: application/json` 和 `{ "action": "...", "secret": "..." }`。使用设备的安全随机数生成器一次生成并保存 32 字节随机凭据，传入 64 字符十六进制或 43 字符无填充 base64url。凭据通过 HTTPS 请求正文发送。账号从凭据确定性派生，数据库保存独立摘要。设备凭据丢失后无法恢复该账号。公开好友编号为 12 位大写十六进制，输入接受大小写。

| 操作 | 额外入参 | `data` |
| --- | --- | --- |
| `profile` | 可选 `name`，1–24 个 Unicode 码点，以及可选 `avatar` | `{id,name,avatar?}` |
| `friends` | | `{friends,incoming,outgoing}`，每项含 `id,name,avatar?` |
| `inbox` | 可选 `notificationAccess:true`，使用设备原凭据 | `{items:[{peer,name,id,time}],notificationToken?}`，按最近入站时间排序 |
| `notificationInbox` | `user,notificationToken`，使用通知凭据 | `{items:[{peer,name,id,time}]}` |
| `request` | `peer` | `{}` |
| `accept` / `decline` | `peer` | `{}` |
| `messages` | `peer`，可选 `before` 为上页最早一条的 `id` | `{messages,more}`，每页至多 30 条，按时间从旧到新 |
| `send` | `peer,text,nonce`，文本 1–1000 个 Unicode 码点，nonce 支持 UUID。可加 `marker:{name,lng,lat}` 或 `kind:"route",route:{name,coordinates,breaks?}`，带附件时文本可为空 | `{id,from,text,time,marker?,kind?,route?}` |
| `team` / `teamLeave` | | `{members,incoming,outgoing,teamId}`，前三项每项含 `id,name,avatar?`，成员含自己，无队时 teamId 为 null |
| `teamInvite` / `teamJoin` / `teamDecline` | `peer`，后两项传入邀请者编号 | 同 `team` |
| `locations` | 新版 `teamPolicy:true`，可选 `enabled` 或 `fix`，固定位置推送须带 `teamId,grantToken` | `{locations:[{id,name,avatar?,lng,lat,time,expiresAt}],shareWith,expiresAt,teamId,enabled,grantToken}` |

先调用 `profile` 建立账号。每次发送使用新的 nonce，网络重试沿用首次发送的 nonce 和原文本。成功响应为 `{ok:true,data}`，失败为 `{ok:false,error}`。`OPTIONS` 返回 204。好友只有接收方同意后才能私聊，拒绝后同一发起方隔一天才能再次申请。

头像是 `data:image/jpeg;base64,` 开头的图片，原始 JPEG 不超过 12 KiB，最长边为 128 像素。空字符串清空头像，省略字段保留头像。路线附件包含 2–512 个 WGS84 坐标点，形如 `[经度,纬度]`。可选 `breaks` 记录后续分段的起始点索引，必须严格递增，且不能包含首点或超出坐标范围。路线与地图标记只能选一个。

收件摘要与消息在一个事务中写入。每个收件人与好友组合只保存最新入站摘要，查询使用 `by_recipient_order` 索引，每轮至多返回 200 个好友的新消息摘要。摘要只带好友 ID、昵称、消息 ID 和实际入站时间。上线前的聊天历史继续在会话中读取，摘要从上线后的发送或重试开始建立。系统后台通知用 `notificationInbox`，64 位十六进制通知凭据绑定单个账号，服务端只保存其摘要。通知凭据没有聊天、位置或账号写权限。

每个账号只能加入一队，每队最多 32 人。任意成员均可邀请自己的好友。邀请者尚未入队时自动创建队伍，受邀者确认后才加入。邀请绑定发送者当时的队伍和成员身份，发送者退出后该邀请不能再被接受。共同入队不改变私聊的好友权限。

新版首次调用 `locations({teamPolicy:true})` 后采用默认开启的个人位置开关。未启用新版策略的旧记录继续按原逐人范围读取，首次切换会清掉旧位置，队友可在新版首次发布后查看当前位置。开关关闭后清除云端最后点，关闭偏好跨重开应用、退队和换队保留。同队当前所有队友可看到处于有效期内的点，包括后来加入者。好友未入同队与陌生人均无法读取。

新版上传绑定当前队伍和 32 位十六进制 `grantToken`。开启时提交当前 `teamId`，没有队伍时为 null。关闭、退队、换队或重入都会使原令牌失效，旧客户端提交的定位或逐人授权也无法重新启用新版共享。设备可用 `uploadOnly:true` 获取轻量回执，避免后台下载队友坐标和头像。成功刷新或查询会为原生后台返回滚动四小时租期，令牌同时按当前成员身份校验，租期续期无需再次操作开关。远端有效期始终以实际定位时间计算。定位时间使用 Unix 毫秒，服务端拒绝超出四小时的旧时间与超过服务端时间 10 秒的未来值。乱序旧点不覆盖新点。授权失效时返回 `{ok:false,error,code:"LOCATION_GRANT_INACTIVE"}`。

服务使用按需 HTTP 查询，无常驻进程和定时任务。消息列表按会话索引读取，好友列表按关系状态与成员索引读取，队内位置批量读取当前成员的记录并校验授权。每个成员方向分别读取最近 100 条已接受和 100 条待处理好友关系。超出量级时需要增加分页。云空间管理员拥有数据库管理权限。部署者应在云空间核对可用配额、用量告警和默认 URL 限流。在公开扩展前需要另行配置网关限流和账号滥用防护。

本地定向验证执行 `node --test tests/social-cloud.test.cjs`。用数据库替身验证行为，云空间的实际权限、网关响应和计费以部署后检查为准。
