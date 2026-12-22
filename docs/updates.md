# 发布游戏更新

0.9.2 是第一个支持在线更新的版本。0.9.0 可以继续离线玩。升级时先手动安装一次带更新功能的版本，后续就能在游戏里下载内容。

## 玩家会看到什么

- 桌面版、Android 和 HTTPS 网页默认在启动时检查更新。直接打开本地 HTML 时默认关闭。玩家可以在「设置 → 游戏更新」切换，也可以手动检查。
- 检查成功后一小时内不会再次自动检查。首页有新版提示，战斗中没有弹窗。检查只读取版本清单，玩家点下载后才会取有变化的内容。
- 下载期间可以继续玩，也可以取消。文件保存并校验后，玩家在首页点「重启并更新」。未结束的对局会阻止切换版本，包括回到首页但仍有「继续」按钮的情况。
- 第一次打开新版成功后，首页会短暂显示新版本号。如果新版无法启动，游戏会退回最近一次可用的版本。下载中断或服务不可用时可以继续使用当前版本。
- 进度、收藏和画册保留在原来的存储位置。清空浏览器网站数据或卸载应用可能同时清掉存档和下载的内容。请勿在更新前清除数据。

## 什么时候需要安装包

卡牌、数值、界面、画册、战斗程序、声音、字体和图片都可以单独更新。游戏网页与 `updates` 分支使用相同的 15 个文件。玩法、界面和卡牌数据放在 `book.json`，音效和字体各一个文件，配乐分四个文件，美术分八个。相同的文件会直接复用。

启动程序、更新协议、公钥、系统权限、桌面运行环境等决定了更新是否兼容。构建时会生成一个 `runtime` 标识。标识不同时，游戏只提示去发布页下载完整安装包。更新程序不会覆盖应用、安装 APK 或执行下载的本机程序。

开发新版时，保留旧贴纸 ID、存档格式和旧画册读取逻辑。新增数据字段要给默认值。需要改动存档时，先测试老存档和退回旧版后能否读取。

## 日常发布

1. 修改游戏，递增 `package.json` 和 `package-lock.json` 中的版本。使用三段数字，每段 0 到 999。完整安装包还要同步 Mac 和 Android 版本号并递增构建号。
2. 在项目根目录构建和测试，然后用单独保存的更新私钥签名。更新说明会直接显示给玩家，限制在 240 字以内。

```sh
npm ci
npm run build
npm test
npm run update:sign -- '给玩家看的简短更新说明'
npm run update:verify
node tests/live-update.cjs
```

3. 提交源码并推送到 `main`。首次发布或者 `runtime` 变化时，先按[打包说明](build.md)生成四个平台的包，以当前提交创建正式 Release，上传四个下载文件和 `SHA256SUMS.txt`。其余内容更新可以直接进入下一步。
4. 确认仓库干净，Git 和 GitHub CLI 能访问当前仓库。以下第一条命令会向公开分支推送更新，第二条会用临时旧版本连接线上服务，实际下载和切换一次。临时旧版不会出现在 Release 中。

```sh
npm run update:publish
node tests/live-update.cjs --public
```

发布命令会从当前提交重建游戏，核对签名、文件、版本和远端仓库。首次或不兼容更新还会比对 Release 的提交以及五个附件的摘要。发布时只生成 `stable.json` 和 `parts/`，不切换当前工作区，不强推。新提交保留上一个版本为父提交。GitHub 缓存尚未刷新时，稍后再检查。

同一版本一经发布就不要覆盖。需要撤回有问题的玩法时，恢复上一版内容，递增版本，再走正常发布流程。已经退回旧版的设备会跳过失败的版本。

## 密钥和校验

- 更新签名使用独立的 P-256 私钥。发布脚本读取 `STICKER_UPDATE_KEY` 指定的 PEM，默认在用户数据目录的 `.local/share/once-upon-a-sticker/updates/release.pem`。在类 Unix 系统上只给本人读写权限。私钥必须保存在仓库外。请把它和 Android 的签名文件分别妥善备份。
- 客户端只带 `config/updates.json` 中的公开仓库编号和公钥。使用 [Web Crypto 验证签名](https://developer.mozilla.org/en-US/docs/Web/API/SubtleCrypto/verify)，再检查版本、文件清单、大小和 SHA-256。每次启动还会重新验证缓存。Git 对象编号只负责定位文件。
- 兼容更新走原来的本机页面，使用独立的 IndexedDB 数据库保存。切换前先暂存，打开首页才确认成功。遇到损坏、启动失败或试运行中断，优先退回上一份可用缓存，最后使用安装包自带的游戏。
- 首次检查通过 [GitHub 的文件接口](https://docs.github.com/en/rest/repos/contents)读取公开清单。验签通过后可记住公开仓库位置，后续优先读取原始文件。缓存中的文件尚未刷新时，可根据清单从 GitHub 取指定对象。遇到[匿名访问限制](https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api)请稍后再试。客户端不带 GitHub 凭据，不向服务器发送游戏进度、画册、设备标识或本地路径。
- 当前 Android 包用于 GitHub 直接分发。若改为应用商店分发，请先按目标渠道的现行规定审查可下载内容，参考 [Android 关于动态加载代码的说明](https://developer.android.com/privacy-and-security/risks/dynamic-code-loading)。

## 单独排查

| 命令 | 检查内容 |
| --- | --- |
| `node tests/update-protocol.cjs` | 版本比较、签名、大小和文件损坏 |
| `node tests/update-packaging.cjs` | 在临时 Git 仓库里检查分支内容和连续发布 |
| `node tests/updates.cjs` | 临时密钥、断网、取消、存档、旧版本、损坏缓存和自动恢复 |
| `node tests/live-update.cjs` | 用正式签名和本地文件模拟下载，重启后断网再打开 |
| `node tests/live-update.cjs --public` | 从公开的更新分支下载。运行前确保本机构建与最新更新一致 |
