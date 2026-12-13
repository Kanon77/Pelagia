# 浮游屿 · Pelagia

**[进入海晶球 · Live Demo](https://kanon77.github.io/Pelagia/)**　·　[看 38 秒巡游](https://kanon77.github.io/Pelagia/?tour=1)　·　[作品页与短片](https://kanon77.github.io/Pelagia/showcase.html)　·　[动物设定集](https://kanon77.github.io/Pelagia/atlas.html)　·　[纯代码视觉版](https://kanon77.github.io/Pelagia/?pure=1)

[![雪港圣诞夜。雪橇飞过月亮，戴红帽的洄星游过树旁。点图进入圣诞海晶球。](assets/screening/starlight.jpg)](https://kanon77.github.io/Pelagia/?theme=christmas)

**[雪港圣诞夜](https://kanon77.github.io/Pelagia/?theme=christmas)**　轻点树顶的海星，看暖光沿着灯串一路绕到海底。　[回到四季海景](https://kanon77.github.io/Pelagia/?theme=classic)

一颗玻璃球里住着 17 只毛绒海洋动物。每到圣诞，粉色小章鱼莓莓也会来做客。跟着鲸鲨穿过水面下的光斑，看小丑鱼钻回海葵，或者等一等，看看桃桃会怎样卷起腕足。

*An interactive miniature ocean with 17 plush residents and a visiting Christmas octopus. Follow a swimmer, change the weather or listen to the tide.*

## 选一个伙伴下潜

| [![鲸鲨](assets/exhibit/shark.webp)](https://kanon77.github.io/Pelagia/#shark) | [![绿海龟](assets/exhibit/turtle.webp)](https://kanon77.github.io/Pelagia/#turtle) | [![蝠鲼](assets/exhibit/ray.webp)](https://kanon77.github.io/Pelagia/#ray) | [![小丑鱼](assets/exhibit/clown.webp)](https://kanon77.github.io/Pelagia/#clown) | [![黄高鳍刺尾鱼](assets/exhibit/tang.webp)](https://kanon77.github.io/Pelagia/#tang) | [![章鱼](assets/exhibit/octo.webp)](https://kanon77.github.io/Pelagia/#octo) | [![水母](assets/exhibit/jelly.webp)](https://kanon77.github.io/Pelagia/#jelly) |
| :---: | :---: | :---: | :---: | :---: | :---: | :---: |
| [洄星](https://kanon77.github.io/Pelagia/#shark) | [青团](https://kanon77.github.io/Pelagia/#turtle) | [风筝](https://kanon77.github.io/Pelagia/#ray) | [蜜柑](https://kanon77.github.io/Pelagia/#clown) | [柠黄](https://kanon77.github.io/Pelagia/#tang) | [桃桃](https://kanon77.github.io/Pelagia/#octo) | [云朵](https://kanon77.github.io/Pelagia/#jelly) |

- **转动与缩放**　拖动旋转，滚轮或双指缩放。点水面会泛起波纹。
- **跟随**　点一只动物，或按数字 1 至 7。圣诞版按 8 找莓莓。同种有多只时，再点图鉴即可切换。按 Esc 回到全景。
- **时间与声音**　右上角可调时间、天气和季节。海浪默认以 25% 音量淡入，盛夏约 7 分钟一轮。如果浏览器限制自动播放，轻点画面即可。点扬声器静音，长按或悬停调音量。
- **雪港圣诞夜**　点「圣诞」切换主题。按 L 也能点亮树灯。敲蝴蝶结上的金铃或按 B 召唤雪橇。戴毛线帽的鲸鲨会从树旁游过。
- **两份礼物**　跟随 [莓莓](https://kanon77.github.io/Pelagia/?theme=christmas#berry)，她会把绿礼盒举到脸旁。点点 [桃桃](https://kanon77.github.io/Pelagia/?theme=christmas#octo)，看看扇贝里的珍珠。再点角色或介绍卡上的动作按钮可以重播，暂停游动时也能玩。也可以在作品页观看 [《雪港的两份礼物》](https://kanon77.github.io/Pelagia/showcase.html#films)。
- **雪港唱片店**　点「歌单」或按 M，第一首《Jingle Bells》是可离线播放的八音盒与轻钢琴合奏。选择其他曲目时才连接网易云音乐。歌曲和海浪各有音量滑杆与静音开关。
- **巡游**　按 T 播放 38 秒巡游，按 H 隐藏界面。

### 把喜欢的场景发给朋友

选择动物、时间、天气和季节后，复制浏览器地址栏里的网址。比如 [黄昏的桃桃](https://kanon77.github.io/Pelagia/?time=dusk#octo) 或 [初雪里的洄星](https://kanon77.github.io/Pelagia/?weather=snow#shark)。动物会从新一轮游动开始。还可以分享[手机二维码](assets/scan.png)。

互动版需要 WebGL 2。手机内置浏览器无法显示时，可以用系统浏览器打开，或直接看[网页实景与 Blender 短片](https://kanon77.github.io/Pelagia/showcase.html#films)。

## 它是怎么做的

主版与纯代码视觉版共用 Three.js、GLSL 和同一套动物行为。主版会读取程序化生成的基础网格、织物纹样和 Blender 预先计算的局部遮光。纯代码视觉版在设备上生成几何和天空，省去模型文件的下载。两个版本都实时计算游动、避让、水面波纹和天气。

[![黄昏的海晶球。点图看巡游。](assets/exhibit/tour.webp)](https://kanon77.github.io/Pelagia/?tour=1)

水下近景逐步生成短绒。海床、珊瑚、海草和海葵都由几何模型构成。交互版用简化的碰撞体和水波模型来表现接触与水流。Blender 脚本则把一段连续游动导出成可编辑的骨架、绒毛和跟随相机。

## 本机运行

安装 Node.js 22.16 或更高版本后，进入项目目录。运行交互版无需安装 npm 依赖。

```sh
git clone https://github.com/Kanon77/Pelagia.git
cd Pelagia
node tools/server.mjs
```

打开 [本机交互版](http://127.0.0.1:4197/) 或 [本机作品页](http://127.0.0.1:4197/showcase.html)。修改源码后刷新页面即可预览。

```sh
node tools/build.mjs
npm test
```

第一条命令生成可离线打开的 `Pelagia.html`、`Pelagia-Pure.html` 和 `Pelagia-Christmas.html`。第三个文件全年都以雪港夜景开场。第二条命令检查游动、植被、几何数据、圣诞树避碰、章鱼动作、海草接触和网易云链接解析。在线作品页、设定图和三段轻量视频随仓库提供。原始大体积渲染文件、Blender 工作文件和第三方商品照片另存。

[操作手册](GUIDE.md)　·　[制作、测试与发布](BUILD.md)　·　[实测记录](QA.md)　·　[素材来源](assets/SOURCES.md)

交互版海浪来自 composingatnight 的 [Perfect Ocean](https://freesound.org/people/composingatnight/sounds/693745/)。早期短片和 Blender 工程保留 Alex_hears_things 的 [Gentle small waves lapping on shore.wav](https://freesound.org/people/Alex_hears_things/sounds/352356/)。两段均为 CC0，详见[素材来源](assets/SOURCES.md)。Three.js 的 [MIT 许可](vendor/LICENSE.txt) 随源码提供。
