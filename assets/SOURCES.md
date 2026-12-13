# Pelagia 的声音、图像和网格

## 远岸潮声

交互版和四季试听采用 composingatnight 的 [Perfect Ocean](https://freesound.org/people/composingatnight/sounds/693745/)。录音由作者按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 发布，原长 11 分 16.524 秒。

- 输入为 Freesound 提供的[高质量试听 MP3](https://cdn.freesound.org/previews/693/693745_5557765-hq.mp3)，SHA-256 为 `455d0983f15facba146de2249bd82e747d047cc1e0b5caf543d5ff4fc519e5b8`。
- `node tools/swell.mjs perfect-ocean-hq.mp3 ffmpeg` 校正左右声道相位，选取九段实录，避开铃声和明显的鸟叫。共用双声道音量包络，收窄浪峰与回流的响度差，对短促风噪单独削减低频。片段交叠 1.75 秒，整体以原速的 80% 重新采样，未合成底噪。
- `assets/surf.m4a` 为 44.1 kHz、双声道 AAC。文件长 430 秒，最后 10 秒供播放器过渡。标准速度下每 420 秒接入下一轮，前 8 秒做等功率交叉淡化。浏览器流式播放，单文件版内嵌相同音频。电影导出工具离线解码。
- `assets/screening/seasons.m4a` 和本地的 `Pelagia-Seasons.wav` 使用同一段开头，依次试听春、夏、秋、冬。

## 沙滩浅浪 A（早期短片和 Blender）

本项目采用 Alex_hears_things 的 [Gentle small waves lapping on shore.wav](https://freesound.org/people/Alex_hears_things/sounds/352356/)，作者在 Freesound 发布的 352356 号录音，按 [CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) 提供。

- 处理输入为该条目的[公开高质量试听 MP3](https://cdn.freesound.org/previews/352/352356_2309965-hq.mp3)。文件 SHA-256 为 `768a4f8b84223ee73fb9435e19e48ee6653413b836393327136b9334258ed006`。
- 用 `node tools/shoreline.mjs input.mp3 ffmpeg` 转为 48 kHz，原左右声道相关系数超过 0.9999，合并为单声道。使用原时间线 8.00–39.45 秒，末尾 1.8 秒与 6.20–8.00 秒做等功率交叉淡化。音量预留给网页滑杆的调节范围，文件峰值约 0.449。
- `shore-a.flac` 封装处理后的 16 位 PCM。程序逐字节校验编码前和解码后的 PCM。原始输入经过 MP3 压缩，转存 FLAC 保留了本次剪辑的精度。
- 旧版成片和 Blender 动画工程仍保留这条录音。
- Blender 动画工程的声音条带单独封装 A，取开头 12 秒，固定为初始夏季音量。网页中的实时天气和声音交互由 Web Audio 实现。

## 视觉内容

`models.gz` 由本项目的程序化几何、纹样和 Blender 局部光照表生成。`lagoon.jpg` 是本项目之前用 OpenAI 图像生成制作的海天背景，作为光色和反射图输入。在纯代码视觉版中，天空由 `sky.js` 在 GPU 上生成。水、玻璃、天气、植物和动物模型均保留本地可编辑源代码。

assets/exhibit 内的缩略图来自本项目的 Cycles 画面、38 秒巡游影片和圣诞海晶球实景。网页版新增的 berry.webp 和 presents.webp 均截自项目中的 3D 场景。四季海景使用独立设计的七种海洋动物。商品图片仅存于分开的参考图库，造型研究与互动作品分开存放。参考图库的原始商品照片及商标归相应权利人所有。

## 渲染引擎

`vendor/three.module.js` 是 [Three.js r170](https://github.com/mrdoob/three.js/tree/r170)，保留原头部及 [MIT 许可证](../vendor/LICENSE.txt)。三个离线网页中均内嵌许可证。Blender、FFmpeg 与 Edge 是可选的本机制作或验证工具，播放离线版本无需安装它们。

## 在线作品页

- assets/plates 中的 35 张设定图分别来自本项目的 Cycles 造型室和 WebGL 实景。网页使用原设定集里的 WebP 文件。
- assets/screening 中的巡游和毛绒短片由本项目的成片转码。presents.mp4 来自 Pelagia-Christmas-Friends.mp4，配乐为下文的八音盒版 Jingle Bells 和实录 A。preview.jpg 取自网页巡游。starlight.jpg 截自网页圣诞模式中海星点亮灯串的一刻。seasons.m4a 采用上文的远岸潮声，八秒一季。
- assets/scan.png 是对应 [交互版首页](https://kanon77.github.io/Pelagia/) 的静态二维码。站点没有第三方统计脚本或远程字体依赖。
- references/catalog.json 保存商品名、编号和公开链接。互动场景不会加载这个文件或请求商品图。

## 雪港圣诞夜

- `noel/harbour.webp` 与 `noel/portrait.webp` 用 OpenAI 图像生成工具从本项目的圣诞概念图制作。画面保留远岸村落、湖面和松枝。球体、透射、水波、天气、海底、绒毛动物和节日装饰由页面实时渲染。
- `noel/deer.webp` 和 `noel/sleigh.webp` 分别是 `tools/noel/models.js` 中原创模型的 64 帧透明动作图集。页面根据模拟时间逐只绘制驯鹿和雪橇，计算路径、缰绳和金色尾迹。
- 莓莓的造型参照用户提供的山姆圣诞小章鱼玩偶照片。帽子、冬青、八条腕足和四件挂饰由 `berry.js` 在浏览器里建模。桃桃的珍珠贝见 `presents.js`。原照片未打包。
- [Jingle Bells 的 1857 年乐谱](https://www.loc.gov/item/2023812429/)收藏于美国国会图书馆音乐部，原曲为 James Lord Pierpont 的 The One Horse Open Sleigh。雪港八音盒版 `noel/snowbox.m4a` 由 `tools/noel/snowbox.py` 编曲、合成并混音，使用合成钢琴、八音盒与轻柔的玻璃泛音。
- 金铃的短音由 Web Audio 在操作时合成。三首人声版本与导入的单曲用浏览器音频元素播放网易云提供的在线音源。只有选曲后才发起请求。整张歌单使用平台的外链播放器或歌单页。打包文件仅保存这些在线曲目的曲名、艺人和数字标识。可播放的版本、时长和区域以服务商为准。
- 曲目入口为 Frank Sinatra 的 [Jingle Bells](https://music.163.com/song?id=572440536)、Wham! 的 [Last Christmas](https://music.163.com/song?id=36731197) 和 Mariah Carey 的 [All I Want for Christmas Is You](https://music.163.com/song?id=2652594677)。
