# 仙境游园 · 3D 交互国风世界 / Xianjing Explorable 3D World

[![License: MITNC-1.0](https://img.shields.io/badge/License-MITNC--1.0-red.svg)](LICENSE)

从太湖的长春桥出发，穿过梅庄和云门雪峡，或御剑前往五岳。五座山可各自游览，也可切换到五岳连游。

[下载离线试玩版 · 142 MiB](https://github.com/litany-lty/elidli-xianjing-world-3d/releases/download/v1.0.1/xianjing-play.zip)　[下载完整版 · 985 MiB](https://github.com/litany-lty/elidli-xianjing-world-3d/releases/download/v1.0.1/xianjing-complete.zip)　[校验文件](https://github.com/litany-lty/elidli-xianjing-world-3d/releases/download/v1.0.1/SHA256SUMS.txt)

两个版本的游戏内容相同。完整版另含太湖画册、原画和历次实机对照。**先完整解压，再用支持 WebGL 2 的浏览器打开 `仙境游园.html`**。保留旁边的同名文件夹，里面有地图和五岳图录。

![太湖长春桥，雪樱与灯舟](previews/taihu.jpg)

用 WASD 行走，按住 Shift 加速。空格起落，E 和 Q 升降。F 往返太湖与五岳，进入五岳后按 Y 选山。K 近看清灵，J 打开三花笺。点击右上角的“听景”开启声音。

Extract the entire ZIP and open `仙境游园.html` in a WebGL 2 browser. Both downloads contain the same offline game. The complete edition adds artwork and development galleries.


| 晨渡 | 悬山 | 烟柳 | 晴桥 |
|---|---|---|---|
| ![A](previews/A-%E6%99%A8%E6%B8%A1.png) | ![B](previews/B-%E6%82%AC%E5%B1%B1.png) | ![C](previews/C-%E7%83%9F%E6%9F%B3.png) | ![D](previews/D-%E6%99%B4%E6%A1%A5.png) |

## 从源码构建

本次使用 Node.js 24 和 npm。首次安装依赖需要联网，之后可以离线构建。请在仓库根目录运行以下命令。

```sh
npm --prefix work/game ci --ignore-scripts
node work/twin/build.mjs
```

打开 `outputs/仙境游园.html` 即可试玩。主程序和 15 个兼容或快捷入口都在 `outputs/` 下。七张地图由 [places.js](work/twin/places.js) 定义，输出到 `outputs/仙境游园/三维地图/`。单独更新程序或地图可在构建命令后加 `--game` 或 `--maps`。

- [work/twin](work/twin/) 包含场景、角色、动作、地图生成器和五岳高程格网。
- [work/game](work/game/) 包含共享代码、贴图、音频和锁定版本的 npm 依赖清单。
- [五岳实录](work/twin/real-ranges/offline/仙境游园/五岳实录/) 保留路线、建筑量测和取景资料。
- [项目约定](AGENTS.md) · [场景精修记录](docs_scene_notes.md) · [建模优化记录](docs_modeling_notes.md)

## 打包与检查

使用 Python 3.11 或更新版本。安装上述 npm 依赖后，打包脚本会在空目录重新构建，生成 `outputs/xianjing-play.zip` 和 `outputs/SHA256SUMS.txt`。

```sh
python3 scripts/package_offline.py
```

如需同时生成完整版，可在命令末尾加 `--gallery-v1 路径/default.zip`，传入 [v1.0.0 归档](https://github.com/litany-lty/elidli-xianjing-world-3d/releases/tag/v1.0.0)中的原始 ZIP。脚本会先检查归档摘要，只复用附加画册和历史资料。清灵制作短片也保留在该版发布页。

安装 Python Playwright 和 Chrome 后，可对**解压后的目录**执行断网检查。第一条命令测试步行、御剑、换景和画质切换，第二条检查五岳山域、连游与模拟触控。

```sh
python3 work/garden-polish/probe.py offline-tour --unpacked ./play --tour --width 1920 --height 1080
python3 work/garden-polish/probe.py offline-atlas --unpacked ./play --atlas
```

## License

项目代码遵循 [MIT + NO CLAUDE License (MITNC-1.0)](LICENSE)。素材来源与第三方条款见 [NOTICES.md](NOTICES.md)。
