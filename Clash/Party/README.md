# Clash Party 全局覆写

将 [override.js](./override.js) 作为 JavaScript 覆写，在 Clash Party 中启用。它读取当前订阅的节点及代理集合，重新生成策略组、DNS、规则和规则集。已有自定义分组和路由规则会被替换。请先备份旧脚本。

## 路由和默认选择

| 组 | 默认行为 |
| --- | --- |
| Proxy | 从 Select 手选，另可选自动测速、故障转移、两种负载均衡和非空地区 |
| Thrifty | 从本机指定的独立集合测速，未指定时使用 Auto |
| Video、DL | 默认走 Thrifty |
| Twitch、AI | 默认直连，可在客户端改选 Proxy 或具体地区 |
| Global | 规则未命中时走 Proxy |

- 区域分组只分析静态节点名。纯代理集合订阅可通过 Select、Auto、Fallback 和负载均衡使用。
- Twitch 匹配 ttvnw.net，直播视频仍按 Video.yaml 分流。通用 CloudFront、支付和验证码域名沿用常规规则。
- Steam 的联网检测、连接服务器和登录使用系统 DNS 并走 Direct。服务器列表所在的 `api.steampowered.com` 单独走 Proxy，商店和社区仍按原规则分流。
- Microsoft 登录和 Windows 联网检测例外内置在脚本中。日常维护直连、代理、下载和视频规则时，分别更新仓库根目录的 MyRules.yaml、proxy.yaml、download.yaml 和 Video.yaml。规则集刷新间隔为 24 小时。
- 保留境外 UDP/443 限制，优先处理内网和已指定服务。若需 HTTP/3，可按需移除 buildRules 中的 UDP/443 规则。

## 本机参数

公开脚本可独立使用。需要独立代理集合或节点专用 DNS 时，在**本机副本**顶部定义 homeSettings。providers 的键是集合名，值是 Mihomo 代理集合配置。nodeDns 的键是域名匹配模式，值是 DNS 地址数组。

更新有本机参数的副本时，仅替换公共脚本部分，保留顶部参数。请勿提交含订阅、节点或专用 DNS 的副本。覆写本身无需在运行时下载或执行远程 JavaScript。

## 检查

在仓库根目录运行 `node --test Clash/Party/override.test.cjs`。测试只使用模拟节点，不读取客户端配置。部署前还可使用 Mihomo 的 `-t` 检查生成的配置。

参考 [Mihomo 代理组](https://wiki.metacubex.one/config/proxy-groups/)、[路由规则](https://wiki.metacubex.one/config/rules/) 和 [DNS 配置](https://wiki.metacubex.one/config/dns/)。
