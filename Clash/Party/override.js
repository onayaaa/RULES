// Clash Party 全局脚本。私有参数只在本机文件顶部定义。
// 参考 https://github.com/abrclano/Meandering.Path
// https://github.com/clash-verge-rev/clash-verge-rev/issues/1311
// https://github.com/dahaha-365/YaNet/blob/main/Mihomo/global_script.js

function buildDns(original, local) {
  const domestic = ["https://dns.alidns.com/dns-query", "https://doh.pub/dns-query"];
  const foreign = ["https://1.1.1.1/dns-query", "https://208.67.222.222/dns-query"];
  return {
    enable: true,
    ipv6: false,
    "use-system-hosts": false,
    "cache-algorithm": "arc",
    "enhanced-mode": "fake-ip",
    "fake-ip-range": "198.18.0.1/16",
    "fake-ip-filter": [
      "+.lan", "+.local", "+.msftconnecttest.com", "+.msftncsi.com",
      "localhost.ptlogin2.qq.com", "localhost.sec.qq.com", "localhost.work.weixin.qq.com",
      "stun.*.*.*", "stun.*.*", "miwifi.com", "+.music.163.com", "*.126.net",
      "api-jooxtt.sanook.com", "api.joox.com", "joox.com", "+.y.qq.com",
      "streamoc.music.tc.qq.com", "mobileoc.music.tc.qq.com", "isure.stream.qqmusic.qq.com",
      "dl.stream.qqmusic.qq.com", "aqqmusic.tc.qq.com", "amobile.music.tc.qq.com",
      "*.xiami.com", "+.music.migu.cn", "netis.cc", "router.asus.com",
      "repeater.asus.com", "routerlogin.com", "routerlogin.net", "tendawifi.com",
      "tendawifi.net", "tplinklogin.net", "tplinkwifi.net", "tplinkrepeater.net",
      "*.ntp.org.cn", "*.openwrt.pool.ntp.org", "*.*.*.srv.nintendo.net",
      "*.*.stun.playstation.net", "xbox.*.*.microsoft.com", "*.ipv6.microsoft.com",
      "*.*.xboxlive.com", "speedtest.cros.wr.pvp.net"
    ],
    "default-nameserver": ["223.5.5.5", "1.1.1.1", "8.8.8.8"],
    nameserver: [domestic[0], foreign[0]],
    "proxy-server-nameserver": [domestic[0], foreign[0]],
    "proxy-server-nameserver-policy": {
      ...original["proxy-server-nameserver-policy"],
      ...local.nodeDns
    },
    "nameserver-policy": {
      // Steam 客户端直连时，用系统 DNS 解析联网检测、登录和连接服务器。
      "+.steamconnecttest.com": ["system"],
      "+.steamserver.net": ["system"],
      "api.steampowered.com": ["system"],
      "login.steampowered.com": ["system"],
      "geosite:private,cn,geolocation-cn": domestic,
      "geosite:google,youtube,telegram,gfw,geolocation-!cn": foreign
    }
  };
}

function buildRuleProviders() {
  const providers = {};
  function add(name, behavior, url) {
    providers[name] = { type: "http", format: "yaml", interval: 86400, behavior, url };
  }
  const upstream = "https://fastly.jsdelivr.net/gh/Loyalsoldier/clash-rules@release/";
  const files = {
    domain: ["reject", "icloud", "apple", "proxy", "direct", "private", "gfw", "tld-not-cn"],
    ipcidr: ["telegramcidr", "cncidr", "lancidr"],
    classical: ["applications"]
  };
  for (const behavior of Object.keys(files)) {
    for (const name of files[behavior]) add(name, behavior, upstream + name + ".txt");
  }
  const repo = "https://raw.githubusercontent.com/onayaaa/RULES/master/";
  const custom = {
    zju: "ZJU", zjuip: "ZJUIPCIDR", zjuscholar: "ZJUScholar",
    myrules: "MyRules", myproxy: "proxy", download: "download", Video: "Video",
    steamCN: "Clash/Providers/Ruleset/SteamCN", tiktok: "Clash/Providers/Ruleset/TikTok"
  };
  for (const name of Object.keys(custom)) add(name, "classical", repo + custom[name] + ".yaml");
  return providers;
}

function buildRules() {
  // 登录和联网检测在离线或规则集首次下载时也能匹配。
  const directHosts = [
    "account.live.com", "signup.live.com", "auth.live.com", "consent.live.com",
    "account.microsoft.com", "login.microsoft.com", "login.windows.net",
    "login.microsoftonline-p.com", "login.steampowered.com"
  ];
  const directDomains = [
    "login.live.com", "login.microsoftonline.com", "msauth.net", "msftauth.net",
    "msauthimages.net", "msftauthimages.net", "msftconnecttest.com", "msftncsi.com",
    "steamconnecttest.com", "steamserver.net"
  ];
  function suffixes(domains, target) {
    return domains.map(domain => "DOMAIN-SUFFIX," + domain + "," + target);
  }
  return [
    ...directHosts.map(host => "DOMAIN," + host + ",Direct"),
    ...suffixes(directDomains, "Direct"),
    // 服务器列表 API 直连容易超时，实际游戏连接仍直连。
    "DOMAIN,api.steampowered.com,Proxy",
    "RULE-SET,private,Direct",
    "RULE-SET,lancidr,Direct,no-resolve",
    "GEOIP,LAN,Direct,no-resolve",
    "RULE-SET,zju,Direct,no-resolve",
    // 在学术站点的 sso 关键字和通用 azureedge.net 之前匹配。
    "DOMAIN,sso.openai.com,AI",
    "DOMAIN,openaiapi-site.azureedge.net,AI",
    "RULE-SET,zjuscholar,Direct",
    "RULE-SET,zjuip,Direct,no-resolve",
    "RULE-SET,steamCN,Direct",
    "RULE-SET,myrules,Direct",
    // 共享 CDN 和登录、支付服务不整域交给某个应用。
    "DOMAIN-SUFFIX,ttvnw.net,Twitch",
    "RULE-SET,download,DL",
    "RULE-SET,Video,Video",
    "RULE-SET,myproxy,Proxy",
    ...suffixes(["openai.com", "chatgpt.com", "oaistatic.com", "oaiusercontent.com", "sora.com"], "AI"),
    "RULE-SET,tiktok,Proxy",
    "GEOSITE,Category-games@cn,Direct",
    "GEOSITE,Microsoft@cn,Direct",
    // 保留境外 UDP/443 限制，不为判断 IP 强制解析域名。
    "AND,((NETWORK,UDP),(DST-PORT,443),(NOT,((GEOSITE,CN))),(NOT,((GEOIP,CN,no-resolve)))),REJECT",
    ...suffixes(["googleapis.cn", "gstatic.com", "xn--ngstr-lra8j.com", "github.io"], "Proxy"),
    "DOMAIN,v2rayse.com,Proxy",
    "RULE-SET,reject,Adblock",
    "RULE-SET,icloud,Direct",
    "RULE-SET,apple,Direct",
    "RULE-SET,proxy,Proxy",
    "RULE-SET,gfw,Proxy",
    "RULE-SET,tld-not-cn,Proxy",
    "RULE-SET,applications,Direct",
    "RULE-SET,direct,Direct",
    "RULE-SET,cncidr,Direct,no-resolve",
    "RULE-SET,telegramcidr,Proxy,no-resolve",
    "GEOIP,CN,Direct,no-resolve",
    "MATCH,Global"
  ];
}

function splitNodes(proxies) {
  const regions = {
    JP: /日本|东京|東京|大阪|🇯🇵|japan|(?:^|[^a-z])jp(?![a-z])/i,
    HK: /香港|🇭🇰|hong[ -]?kong|(?:^|[^a-z])hk(?![a-z])/i,
    US: /美国|美國|洛杉矶|圣何塞|🇺🇸|united states|(?:^|[^a-z])usa?(?![a-z])/i,
    SG: /新加坡|狮城|獅城|🇸🇬|singapore|(?:^|[^a-z])sg(?![a-z])/i,
    TW: /台湾|台灣|臺灣|台北|🇹🇼|taiwan|(?:^|[^a-z])tw(?![a-z])/i
  };
  const codes = Object.keys(regions);
  const buckets = { JP: [], HK: [], US: [], SG: [], TW: [], Others: [] };
  const all = [];
  for (const proxy of proxies) {
    const name = proxy.name;
    if (!name || /自动|故障|流量|官网|套餐|机场|订阅|到期|失联|频道|重置|客服|澳门|澳門|🇲🇴/.test(name)) continue;
    all.push(name);
    const code = codes.find(key => regions[key].test(name)) || "Others";
    buckets[code].push(name);
  }
  return { all, buckets };
}

function buildGroups(proxies, sources, extra) {
  const { all, buckets } = splitNodes(proxies);
  if (!all.length && !sources.length) throw new Error("订阅中没有可用节点或代理集合");
  const groups = [];
  function select(name, proxies) {
    groups.push({ name, type: "select", proxies });
  }
  const checks = {
    interval: 300, timeout: 3000, lazy: true, "max-failed-times": 3,
    url: "https://www.google.com/generate_204"
  };
  const pool = {};
  if (all.length) pool.proxies = all;
  if (sources.length) Object.assign(pool, { use: sources, "empty-fallback": "REJECT" });
  const regions = Object.keys(buckets).filter(key => buckets[key].length);
  const balance = ["consistent-hashing", "round-robin"];
  select("Proxy", ["Select", "Auto", "Fallback", ...balance.map(s => "Balance(" + s + ")"), ...regions, "Thrifty"]);
  groups.push({ name: "Select", type: "select", ...pool });
  if (extra.length) {
    groups.push({ name: "Thrifty", type: "url-test", use: extra, ...checks,
      "exclude-filter": "^DIRECT$", "empty-fallback": "REJECT" });
  } else {
    select("Thrifty", ["Auto"]);
  }
  const choices = ["Thrifty", "Proxy", ...regions];
  select("Video", [...choices, "DIRECT"]);
  select("Twitch", ["DIRECT", ...choices]);
  select("DL", [...choices, "DIRECT"]);
  for (const name of regions) {
    groups.push({ name, type: "url-test", proxies: buckets[name], ...checks });
  }
  groups.push(
    { name: "All", type: "url-test", ...pool, ...checks },
    { name: "Auto", type: "url-test", ...pool, ...checks, tolerance: 100 },
    { name: "Fallback", type: "fallback", ...pool, ...checks }
  );
  for (const strategy of balance) {
    groups.push({ name: "Balance(" + strategy + ")", type: "load-balance", strategy, ...pool, ...checks });
  }
  select("AI", ["DIRECT", ...choices]);
  select("Adblock", ["REJECT", "DIRECT", "Proxy"]);
  select("Direct", ["DIRECT", "Proxy"]);
  select("Reject", ["REJECT", "DIRECT", "Proxy"]);
  select("Global", ["Proxy", "DIRECT"]);
  return groups;
}

function main(config) {
  const local = typeof homeSettings === "undefined" ? {} : homeSettings;
  const original = config["proxy-providers"] || {};
  const extra = local.providers || {};
  const sources = Object.keys(original);
  if (sources.some(key => Object.prototype.hasOwnProperty.call(extra, key))) {
    throw new Error("订阅和本机代理集合重名，请修改本机集合名称");
  }
  config["proxy-groups"] = buildGroups(config.proxies || [], sources, Object.keys(extra));
  config["proxy-providers"] = { ...original, ...extra };
  config.dns = buildDns(config.dns || {}, local);
  config["rule-providers"] = buildRuleProviders();
  config.rules = buildRules();
  return config;
}
