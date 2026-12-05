# electerm-harmony

<h1 align="center" style="padding-top: 60px;padding-bottom: 40px;">
    <a href="https://electerm.org">
        <img src="https://github.com/electerm/electerm-resource/raw/master/static/images/electerm.png", alt="" />
    </a>
</h1>

[![GitHub version](https://badgers.space/github/release/electerm/electerm?corner_radius=m)](https://github.com/electerm/electerm/releases)
[![Build Status](https://github.com/electerm/electerm/actions/workflows/mac-test-1.yml/badge.svg)](https://github.com/electerm/electerm/actions)
[![license](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/electerm/electerm/blob/master/LICENSE)
[![Get it from the Snap Store](https://img.shields.io/badge/Snap-Store-green)](https://snapcraft.io/electerm)
[![Get it from the Microsoft Store](https://img.shields.io/badge/Microsoft-Store-blue)](https://www.microsoft.com/store/apps/9NCN7272GTFF)
[![GitHub Sponsors](https://img.shields.io/github/sponsors/electerm?label=Sponsors)](https://github.com/sponsors/electerm)
[![star](https://atomgit.com/electerm/electerm/star/badge.svg)](https://atomgit.com/electerm/electerm)


> 语言 / Language: [English](README.md) | **简体中文**

---

- [electerm.org](https://electerm.org)：官网，下载，视频等
- [electerm-web](https://github.com/electerm/electerm-web)：浏览器端 Web 应用版本（含移动设备）
- [electerm-web-docker](https://github.com/electerm/electerm-web-docker)：electerm-web 的 Docker 镜像
- [electerm 在线版](https://cloud.electerm.org)：免费公共在线 electerm 应用
- [electerm 演示](https://demo.electerm.org)：electerm 在线演示
- [electerm AI](https://ai.electerm.org)：electerm 用户免费 AI
- [Electerm 文档](https://docs.electerm.org)
- [electerm theme](https://theme.electerm.org)：创建/分享主题站点，支持实时预览与 AI 创建
- [electerm Android](https://github.com/electerm/electerm-android)：electerm 安卓版
- [electerm iOS](https://github.com/electerm/electerm-ios)：electerm iOS 版
- [electerm deb 仓库](https://repos.electerm.org/deb)：electerm Debian 仓库
- [electerm rpm 仓库](https://repos.electerm.org/rpm)：electerm RPM 仓库

---

**electerm** 是一个免费开源的 ssh/sftp/telnet/RDP/VNC/Spice/ftp 客户端（支持 Linux、Mac、Windows、HarmonyOS、Android、iOS）。

本项目使用一种轻量级的端侧运行时将 electerm 移植到 **HarmonyOS** —— **不再使用 Electron**：

- **ArkWeb**（`@kit.ArkWeb` 的 `Web` 组件）负责渲染 electerm-web 前端界面。
- 端侧 **Node.js** 后端负责提供界面并运行 SSH/SFTP/telnet/ftp/RDP/VNC/Spice 协议。Node.js 运行时（共享库 `libnode.so`）来自 [electerm/ohos-node-shared](https://github.com/electerm/ohos-node-shared)，打包进 HAP 的原生 `libs` 目录。

后端默认在**主应用进程内**运行：由 `libnode_ctl.so` 这个 NAPI 模块 `dlopen` `libnode.so` 并调用 `node::Start`；若进程内启动失败，则回退为**原生子进程**（`libnode_launcher.so`，通过 `childProcessManager.startNativeChildProcess` 启动）。

```
ArkWeb（前端）── http://127.0.0.1:5577 ──► Node.js 后端（libnode.so）
   Web 组件加载界面                              提供界面 + SSH/SFTP/telnet/ftp/RDP/VNC/Spice
```

electerm 应用（前端 + 后端打包产物）打包在 HAP 的 `resfile/electerm` 中，由 node 进程直接读取；Node.js 共享库打包为 `libs/arm64-v8a/libnode.so`。端侧启动诊断信息位于 `<filesDir>/electerm-data/node-boot.log`。

> **分支说明：** 本分支（`dev2`）为 Node.js + ArkWeb 构建。本仓库的其他分支（`main`/`dev`/`dev1`）曾使用 [Electron 鸿蒙运行时](https://gitcode.com/openharmony-sig/electron)；本分支不再使用。本分支 CI：`.github/workflows/build-web.yml`（推送 `dev2` 触发）。

---

商店地址: [Google Play](https://play.google.com/store/apps/details?id=org.electerm.electerm) · [Huawei AppGallery](https://appgallery.huawei.com/app/detail?id=org.electerm.electerm) · [Apple App Store](https://apps.apple.com/us/app/electerm/id6792971552)

## 开源协议

MIT —— 与 [electerm](https://github.com/electerm/electerm) 相同
