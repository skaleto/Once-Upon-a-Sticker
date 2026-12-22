# 构建和测试

游戏逻辑、界面和资源只有一份。先生成离线网页，Mac、Windows、Android 再分别打包这份网页。项目使用锁定的 npm 依赖。

## 从源码运行

需要 Node.js 22.12 或更新版本。以下命令都从项目根目录执行。

```sh
npm ci
npm run build
```

用浏览器打开 `dist/h5/index.html`。这个文件已经包含所有贴纸、音效、音乐、字体和署名。直接打开 `src/index.html` 只能看到模板。

| 目录 | 内容 |
| --- | --- |
| `src` | 游戏代码、界面样式、运行所需的图像、声音、字体和素材来源 |
| `assets` | 新图标的原图。`npm run icons` 会生成各平台需要的尺寸 |
| `platforms` | Mac、Windows 和 Android 的启动程序与打包脚本 |
| `tools` | 生成图标、构建离线网页和核对发布包的工具 |
| `tests` | 规则、操作、存档、浏览器和 Mac 原生测试，以及实机录制脚本 |
| `dist` | 本机生成的文件，不进入 Git |

## 打包

以下流程在 macOS 上验证过。打包前先执行 `npm run build`。

### Mac

安装带 Swift 编译器和 macOS SDK 的 Xcode，运行 `npm run mac`。结果在 `dist/mac`。同一个 App 包含 arm64 和 x86_64 两个版本。

Mac 的应用标识和游戏的存档键沿用早期测试版，方便已有玩家继续读档。生成的应用使用临时签名，不含开发者个人证书。

### Windows

运行 `npm run windows`。首次构建会用 `curl` 下载指定版本的 Electron，并核对 SHA-256。已下载官方压缩包时，可以用 `ELECTRON_WINDOWS_ZIP` 指向它。构建还需要 `unzip`。

把 `dist/windows/Once Upon a Sticker` 整个文件夹一起分发。这里包含启动程序、游戏网页、运行环境和第三方许可。按 `F11` 可以切换全屏。

### Android

需要 JDK 21、Android SDK Platform 36、Build Tools 36.1.0、`zip` 和 `openssl`。将 `JAVA_HOME` 和 `ANDROID_HOME` 分别设为本机 JDK 和 Android SDK 的安装位置。选用其他已安装的 Build Tools 版本时，可以设置 `BUILD_TOOLS`。

生成自己的安装包时，先将 `STICKER_SIGNING_DIR` 设为仓库外的私有目录。首次创建签名时该目录不能已存在。

```sh
bash platforms/android/new-key.sh
npm run android
```

请把签名目录中的 `release.p12` 和 `password` 私下备份。后续更新只运行 `npm run android`，继续使用原来的签名。使用不同签名生成的包无法直接覆盖安装。项目的发布密钥不在仓库里。

安装包位于 `dist/android`。游戏页面和全部资源保存在 APK 里。清单只申请联网权限，用来检查并下载玩家同意的更新。断网时仍能进入游戏。

## 验证

```sh
npx playwright install chromium
npm test
```

测试需要 Bash。它会运行规则和浏览器测试，在 Mac 上还会运行独立的 WKWebView 测试程序。测试使用隔离的存档。默认输出目录会在测试开始时打印，也可以通过 `TESTDIR` 指定。

- `node tests/rules.cjs` 验证贴纸结算、容量、重叠和摆放顺序。
- `node tests/forecast.cjs` 对比拖动预览、实际消费和战斗结算。
- `node tests/economy.cjs 100 standard` 使用固定种子，每本书模拟 100 局。
- `node tests/pace.cjs 300 0` 逐关比较四种打法。将最后一项换成 300，可换一批随机种子。
- `node tests/reward-drop.cjs` 验证战后选牌、商店自动展开、往书页拖、左下角出售和撤回。
- `node tests/updates.cjs` 用临时密钥在本地模拟更新。另有协议和打包测试，详见[发布游戏更新](updates.md)。
- `node tests/recordings.cjs` 检查已打包录音的校验值、剪辑记录、播放事件和署名。

如需更新字体子集，`tools/subset.py` 接受一个包含三份原始字体的目录。具体文件名见脚本。构建当前版本直接使用仓库内的 WOFF2 字体。

## 生成发布文件

四个平台都构建完成后，在配置好 Android 工具链的 Mac 上运行 `npm run release`。脚本会比较四份游戏内容、检查 Mac 和 Android 签名、检查 Windows 程序架构，随后生成三个 ZIP、一个 APK 和 `SHA256SUMS.txt`。输出在 `dist/release`。

发布前可在这个目录运行 `shasum -a 256 -c SHA256SUMS.txt`。下载 Release 后，也可以把校验文件与四个下载包放在一起运行同一条命令。
