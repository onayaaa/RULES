const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const assert = require("node:assert/strict");
const test = require("node:test");
const source = fs.readFileSync(path.join(__dirname, "override.js"), "utf8");

function run(config, homeSettings) {
  const result = vm.runInNewContext(source + "\nmain(config)", { config, homeSettings }, { timeout: 1000 });
  return JSON.parse(JSON.stringify(result));
}

const nodes = names => ({ proxies: names.map(name => ({ name })) });
const groups = config => Object.fromEntries(config["proxy-groups"].map(g => [g.name, g]));

test("Steam 使用系统 DNS，服务器列表走代理，连接服务器直连", () => {
  const cfg = run(nodes(["JP01"]));
  const policy = cfg.dns["nameserver-policy"];
  for (const host of ["+.steamconnecttest.com", "+.steamserver.net", "api.steampowered.com", "login.steampowered.com"]) {
    assert.deepEqual(policy[host], ["system"]);
    const type = host.startsWith("+.") ? "DOMAIN-SUFFIX" : "DOMAIN";
    const prefix = type + "," + host.replace(/^\+\./, "") + ",";
    const target = host === "api.steampowered.com" ? "Proxy" : "Direct";
    assert.deepEqual(cfg.rules.filter(rule => rule.startsWith(prefix)), [prefix + target]);
    assert(cfg.rules.indexOf(prefix + target) < cfg.rules.indexOf("RULE-SET,steamCN,Direct"));
  }
  for (const host of ["+.steampowered.com", "store.steampowered.com", "+.steamcommunity.com"]) {
    assert.equal(policy[host], undefined);
  }
});

test("节点只属于一个地区，英文前缀不误匹配，过滤说明节点", () => {
  const g = groups(run(nodes(["TRUST - 日本", "US01", "sg-2", "HK 套餐", "台湾", "澳门", "韩国"])));
  assert.deepEqual(g.US.proxies, ["US01"]);
  assert.deepEqual(g.JP.proxies, ["TRUST - 日本"]);
  assert.deepEqual(g.SG.proxies, ["sg-2"]);
  assert.deepEqual(g.TW.proxies, ["台湾"]);
  assert.deepEqual(g.Others.proxies, ["韩国"]);
  assert.equal(g.Select.proxies.length, 5);
  assert(!g.HK && !g.Proxy.proxies.includes("HK"));
  assert.deepEqual(g.Thrifty.proxies, ["Auto"]);
  assert.throws(() => run(nodes(["剩余流量"])), /没有可用/);
});

test("纯代理集合订阅、独立低费率池与专用 DNS", () => {
  const cfg = run({
    "proxy-providers": { subscription: {} },
    dns: { "proxy-server-nameserver-policy": { "+.a.test": ["192.0.2.1"] } }
  }, { providers: { extra: {} }, nodeDns: { "+.b.test": ["192.0.2.2"] } });
  const g = groups(cfg);
  assert.deepEqual(g.Select.use, ["subscription"]);
  assert.deepEqual(g.Thrifty.use, ["extra"]);
  assert.equal(g.Thrifty.proxies, undefined);
  assert.equal(g.Thrifty["empty-fallback"], "REJECT");
  assert.equal(Object.keys(cfg.dns["proxy-server-nameserver-policy"]).length, 2);
  assert.throws(() => run({ "proxy-providers": { extra: {} } }, { providers: { extra: {} } }), /重名/);
});

test("分组引用、规则来源和分流顺序", () => {
  const cfg = run(nodes(["日本", "US-2", "HK-1"]));
  const g = groups(cfg);
  const valid = new Set(["DIRECT", "REJECT", ...Object.keys(g), ...g.Select.proxies]);
  for (const group of Object.values(g)) {
    for (const name of group.proxies || []) assert(valid.has(name), name);
  }
  const used = new Set();
  for (const rule of cfg.rules) {
    const parts = rule.split(",");
    if (parts[0] === "RULE-SET") used.add(parts[1]);
    assert(valid.has(parts.at(-1) === "no-resolve" ? parts.at(-2) : parts.at(-1)), rule);
  }
  assert.deepEqual(used, new Set(Object.keys(cfg["rule-providers"])));
  for (const { url } of Object.values(cfg["rule-providers"])) {
    if (url.includes("/RULES/master/")) {
      assert(fs.existsSync(path.resolve(__dirname, "../..", url.split("/RULES/master/")[1])), url);
    }
  }
  assert.equal(cfg.rules.at(-1), "MATCH,Global");
  assert(cfg.rules.includes("RULE-SET,zjuip,Direct,no-resolve"));
  assert(cfg.rules.includes("DOMAIN-SUFFIX,ttvnw.net,Twitch"));
  assert(!cfg.rules.some(rule => /cloudfront\.net|stripe\.com/.test(rule)));
  assert(cfg.rules.indexOf("RULE-SET,myrules,Direct") < cfg.rules.indexOf("RULE-SET,Video,Video"));
  assert.equal(g.AI.proxies[0], "DIRECT");
  assert.equal(g.DL.proxies[0], "Thrifty");
});
