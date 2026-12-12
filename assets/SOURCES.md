# Pelagia 的声音、图像和网格

## 沙滩浅浪 A

本项目采用 Alex_hears_things 的 [Gentle small waves lapping on shore.wav](https://freesound.org/people/Alex_hears_things/sounds/352356/)，作者在 Freesound 发布的 352356 号录音，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。

- 处理输入为该条目的[公开高质量试听 MP3](https://cdn.freesound.org/previews/352/352356_2309965-hq.mp3)。文件 SHA-256 为 `768a4f8b84223ee73fb9435e19e48ee6653413b836393327136b9334258ed006`。
- 用 `node tools/shoreline.mjs input.mp3 ffmpeg` 转为 48 kHz，原左右声道相关系数超过 0.9999，合并为单声道。使用原时间线 8.00–39.45 秒，末尾 1.8 秒与 6.20–8.00 秒做等功率交叉淡化。音量预留给网页滑杆的调节范围，文件峰值约 0.449。
- `shore-a.flac` 封装处理后的 16 位 PCM。程序逐字节校验编码前和解码后的 PCM。原始输入经过 MP3 压缩，转存 FLAC 保留了本次剪辑的精度。
- 两个离线网页内嵌同一个文件。网页端和影片端共用 `acoustics.js`。只播放这一条实录，调节速度、音量和高频距离感。画面里的雪、雨、气泡和生物没有叠加其他声轨。
- Blender 动画工程的声音条带单独封装 A，取开头 12 秒，固定为初始夏季音量。网页中的实时天气和声音交互由 Web Audio 实现。

## 视觉内容

`models.gz` 由本项目的程序化几何、纹样和 Blender 局部光照表生成。`lagoon.jpg` 是本项目之前用 OpenAI 图像生成制作的海天背景，作为光色和反射图输入。在纯代码视觉版中，天空由 `sky.js` 在 GPU 上生成。水、玻璃、天气、植物和动物模型均保留本地可编辑源代码。

assets/exhibit 内的十张缩略图均来自本项目的 Cycles 画面或 38 秒巡游影片，用于本地总入口。互动场景使用独立设计的七种海洋动物。商品图片仅存于分开的参考图库，造型研究与互动作品分开存放。参考图库的原始商品照片及商标归相应权利人所有。

## 渲染引擎

`vendor/three.module.js` 是 [Three.js r170](https://github.com/mrdoob/three.js/tree/r170)，保留原头部及 [MIT 许可证](../vendor/LICENSE.txt)。两个离线网页中均内嵌许可证。Blender、FFmpeg 与 Edge 是可选的本机制作或验证工具，播放离线版本无需安装它们。

## 在线作品页

- assets/plates 中的 35 张设定图分别来自本项目的 Cycles 造型室和 WebGL 实景。网页使用原设定集里的 WebP 文件。
- assets/screening 中的巡游和毛绒短片由本项目的成片转码。preview.jpg 取自网页巡游。seasons.m4a 使用同一条实录 A，八秒一季。
- assets/scan.png 是对应 [交互版首页](https://kanon77.github.io/Pelagia/) 的静态二维码。站点没有第三方统计脚本或远程字体依赖。
- references/catalog.json 保存商品名、编号和公开链接。互动场景不会加载这个文件或请求商品图。
