# ManyKeys

在 Windows 上为每把键盘单独改键。比如让左手键盘的 W 保持原样，右手键盘的 W 变成左 Win。界面使用中文，支持单键替换、组合键、草稿、撤销和 JSON 导入导出。

**Windows 11 x64 · .NET 10 · WebView2 · GPL-3.0-only**

| 罗技 K380 | 罗技 K780 |
| --- | --- |
| ![K380 键位图](docs/light.png) | ![K780 键位图](docs/dark.png) |

其他键盘可以在通用列表中选择原键和目标键，也可以手动指定布局。

![两把通用键盘分别配置](docs/list.png)

## 开始使用

1. 将 Windows 压缩包解压到自己的目录，保持各文件相对位置。需要 [.NET 10 桌面运行时 x64](https://dotnet.microsoft.com/download/dotnet/10.0) 和 [WebView2 Runtime](https://developer.microsoft.com/microsoft-edge/webview2/)。
2. 打开 **ManyKeys.exe**。无需管理员权限即可编辑和导出。没有驱动时，试用和应用按钮不可用。
3. 在「键盘设置」中选择实体设备。选择「按键识别」后，在目标键盘轻按一次 Shift，也可直接从下拉列表选择。设备识别只在应用前台使用。用「添加键盘」配置第二把键盘，名称可以是“左手”或“右手”。
4. 在键位图上点按一个键帽，或在通用列表点「添加映射」选择原键。选目标键即保存到本地草稿。组合键可以依次点选或录入，最多 8 个键。系统保留的快捷键建议用鼠标选择。
5. 安装下方驱动后，松开所有键并点击「试用 15 秒」。验证两把键盘的输出和自动回滚，然后根据需要选择「应用到系统」。生效后可关闭 ManyKeys。

## 系统级改键依赖

ManyKeys 是独立配置前端。系统级改键需要另行安装 [KbdRAlt 0.3.3 完整包](https://github.com/Lafnaps/KbdRAlt/releases/tag/v0.3.3) 中的驱动及配置工具。当前只接受该版本完整包中的 KbdRAltConfig.exe，使用 SHA-256 核对。它需要 [.NET 8 桌面运行时 x64](https://dotnet.microsoft.com/download/dotnet/8.0)。这些组件未随 ManyKeys 分发。

**先看 [KbdRAlt 安装说明](https://github.com/Lafnaps/KbdRAlt/blob/v0.3.3/INSTALL.md) 和 [故障恢复说明](https://github.com/Lafnaps/KbdRAlt/blob/v0.3.3/RECOVERY.md)。** 这是影响所有键盘和登录界面的预览版类过滤驱动。先在可恢复环境验证，按上游说明验签、预检、安装和重启。默认安装规则会改变右 Alt。15 秒回滚只恢复映射，无法撤销驱动安装。

首次提交时请选择完整包中的 KbdRAltConfig.exe，也可以将它放在 ManyKeys.exe 同级的 tools 目录中。试用、应用、回退会请求 Windows 管理员授权。驱动由微软签名，配置工具没有 Authenticode 签名。

- **应用会替换整套驱动配置**，包括其他工具创建的全局规则。请在原配置工具中备份。ManyKeys 显示本地草稿，不读取其他工具的当前配置。
- 「回退系统配置」调用驱动工具回到上一版，保留本地草稿。清空草稿不会直接改变系统。
- 单键替换保留按下与释放。组合键按一次触发一次。硬件 Fn、蓝牙切换及部分媒体键不一定提供标准扫描码。改键无法恢复键盘矩阵丢失的按键。
- 仅支持 Windows Raw Input 与驱动均能识别的键盘接口。设备可能有多个 HID 集合。若 Windows 无法区分两个来源，应用也无法独立绑定。不同设备使用相同型号时，按完整 PnP 实例 ID 区分。换端口或重新配对后若 ID 改变，请重新绑定。

## 文件与隐私

- 本机草稿与绑定存放在 `%LOCALAPPDATA%\ManyKeys\workspace.json`，配置工具路径存放在同目录的 `editor-path.txt`。首次启动可读取旧版 `draft.json`，不覆盖原文件。
- 导出为 KbdRAlt v2 JSON，只包含配置名和 Base 层的 Remap、Chord 规则。导出不包含系统设备 ID。导入时同名配置保留本机绑定，新名称需自行绑定。不同机器可手动切换键位图或列表。
- 不要公开本地工作区、驱动日志和含设备实例 ID 的文件。示例截图使用模拟设备。可导入 [示例配置](ManyKeys.kbdralt.json) 查看 K380 的 W、Y、G、B 映射。

## 从源码构建

准备 Windows x64、.NET 10 SDK、WebView2 Runtime 和 PowerShell 7。项目不需要 WDK、Node.js 或本机驱动即可编译。

```powershell
dotnet restore --locked-mode
dotnet build -c Release --no-restore
.\bin\Release\net10.0-windows\ManyKeys.exe
```

运行 `./Verify.ps1` 做模拟设备及界面测试。无交互桌面的 CI 可运行 `./Verify.ps1 -SkipUI`。使用 `dotnet ./bin/Release/net10.0-windows/ManyKeys.dll --devices` 查看识别到的布局和驱动匹配状态，不输出设备 ID。

在 Windows x64 上使用 `./Package.ps1` 生成源码、依赖运行时的 Windows 压缩包和 SHA-256 清单。请将 Windows 包和对应版本源码一起提供。详细结构见 [贡献说明](CONTRIBUTING.md)。

## 许可

ManyKeys 源码使用 [GNU GPL 第 3 版](LICENSE)（GPL-3.0-only）。[KbdRAlt](https://github.com/Lafnaps/KbdRAlt) 为独立第三方项目，依其自身许可分发。Windows 包中的 WebView2 SDK 组件附带微软的许可和通知。产品名称仅用于识别兼容设备。
