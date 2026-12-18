# 电商视频素材 · 蝉镜 AI 服务端接入

Python 3.12+，标准库实现，无外部依赖。此仓库是服务端模块和验收 CLI，不将授权密钥、令牌或成本型接口暴露到浏览器。

## 配置

通过部署系统注入服务端环境变量 `CHANJING_APP_ID` 和 `CHANJING_SECRET_KEY`，或在项目根目录创建权限为 0600 的 `.env.local`。该文件、验收状态和日志均被 Git 忽略。不要把真实凭证加入版本控制。

## 使用

- `python -m unittest discover -s tests -v`：本地无网络单元测试。
- `python -m chanjing.verify`：完成一次真实独立 TTS → 公共数字人视频验收，会消耗额度。该流程只提交一次音频与视频；状态文件存在时拒绝再次运行。失败后检查 `.chanjing-acceptance.json` 和 `.chanjing-acceptance.jsonl`，不要盲目删除状态或重复提交。
- 业务侧可直接复用 `chanjing.client.Client`；令牌只保存在进程内，提前刷新。实际验收返回了 Unix 秒级过期时间，因此同时支持绝对过期秒数及相对 TTL 秒数。

官方规范：https://doc.chanjing.cc/openapi/chanjing-openapi.yaml
固定 API 地址：https://open-api.chanjing.cc/open/v1
临时生成的媒体 URL 请尽快转存。
