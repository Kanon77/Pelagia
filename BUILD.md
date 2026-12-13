# 制作与验证

## 从源码打开交互版

以下命令在 Pelagia 项目目录里执行，示例使用 Windows PowerShell。制作环境为 Node.js 24、Blender 5.0.1、Edge、FFmpeg。三维引擎 Three.js r170 已保存在 vendor 内。用 Node.js 启动开发服务器或生成独立网页，不需要下载依赖。

```powershell
node tools/build.mjs
node tools/server.mjs
```

构建会在当前项目中更新 Pelagia.html、Pelagia-Pure.html 和 Pelagia-Christmas.html。开发服务器绑定本机回环地址，打开 <http://127.0.0.1:4197/> 看源码版。刷新页面即可加载改动。按 Ctrl + C 停止。可在另一个窗口运行后续测试。

- 追加 `?inspect` 开启只读观察所需的开发数据，同时提供镜头控制函数。控制台可查看 `inspectSea.mix`、`inspectSea.camera`、`inspectSea.perf`。
- `?tour` 进入 38 秒巡游，`?clean` 隐藏操作界面，`#octo` 直接跟随桃桃。其余动物的链接见 README。
- `?inspect&film` 交给导出和截图工具按固定时步推进。正常浏览无需打开这些参数。
- 单独执行 `node tools/build.mjs --pure --silent` 可生成连录音都不带的纯代码文件，这会更新 Pelagia-Pure.html。再运行默认构建即可恢复海浪。

## 在线展示与更新

[浮游屿 Demo](https://kanon77.github.io/Pelagia/) 使用 GitHub Pages，从 `main` 分支根目录发布。`.nojekyll` 让网页、模块和媒体按现有目录提供。网页均使用相对路径，不需要额外服务器。仓库内的 `index.html` 是浏览器交互版，`showcase.html` 为适合分享的作品页，`atlas.html` 为按需加载图片的设定集。

| 网址后缀 | 效果 |
| --- | --- |
| `?pure=1` | 使用纯代码生成的视觉资源，不下载 models.gz 和天空图 |
| `?theme=christmas` | 全年开启圣诞装饰，默认夜晚、初雪 |
| `?theme=classic` | 全年从四季海景开场 |
| `?tour=1` | 自动开始 38 秒巡游 |
| `?theme=christmas#berry` | 跟随圣诞访客莓莓，观看她举起礼物 |
| `?theme=christmas#octo` | 跟随桃桃，打开扇贝 |
| `?time=dusk#octo` | 黄昏时跟随章鱼 |
| `?weather=snow&season=winter#shark` | 初冬、初雪、跟随鲸鲨 |

跟随动物、选择时间、天气或季节后，地址栏会同步更新。分享链接包含主题，不包含网易云歌单、音量和静音状态。动物位置、个体编号和手动旋转角度也不会固定。分享按钮里的二维码指向交互版首页。

### 预览 GitHub 项目子路径

```powershell
node tools/server.mjs 4197 /Pelagia
```

打开 <http://127.0.0.1:4197/Pelagia/>。执行以下浏览器测试需要 Playwright 和 Edge，依赖安装方式见后面的交互检查。第一条命令使用隔离的本机端口，第二条命令只读访问公开站点。

```powershell
node tools/site-test.cjs reports/pages
node tools/site-test.cjs reports/live live
```

### 修改内容

- 修改交互体验时，编辑根目录的 HTML、CSS 或 JS。发布前执行 `npm test`。三份离线 HTML 可随时重新生成。
- 修改作品页时，编辑 `tools/start.html`、`tools/start.cjs` 和 `tools/pages.cjs`，执行 `node tools/start.cjs showcase.html web`，把生成的 `showcase.html` 和源码一起提交。
- 重新制作设定集后，执行 `node tools/pages.cjs`，把本地 `Pelagia-Atlas.html` 中的 35 张 WebP 图分离到 `assets/plates/`，同时更新 `atlas.html`。网页无需下载整本设定集才显示第一张图。
- 巡游和毛绒短片来自本机的两支 1080p 成片。执行 `node tools/web-media.mjs ffmpeg blender/renders/web-export` 可在新目录生成两支 1600 × 900 的在线播放版、四季试听与分享预览图。检查后再更新 `assets/screening/` 下的同名文件。影片和四季试听都在点击播放时加载。
- 《雪港的两份礼物》单独从 `Pelagia-Christmas-Friends.mp4` 转码。将画面缩至 1600 × 900、30 fps，以 H.264（CRF 25，目标峰值 3700 kbps）编码，保留原片的 AAC 立体声和署名，启用 `+faststart`。网站文件为 `assets/screening/presents.mp4`，展示图取自片中两只章鱼的近景。
- 将验证过的文件推送到 `main` 后，仓库的 Actions 页面会显示 Pages 的部署状态。若迁移仓库，记得同步更新说明、社交预览图网址、分享网址、测试地址和 `assets/scan.png`。


## 文件分工

| 位置 | 内容 |
| --- | --- |
| index.html、ui.css、main.js | 场景启动、触控拾取、镜头阻挡处理、跟随、界面、暂停和分辨率调节 |
| animals.js、octo.js、fur.js | 程序化版型、拼缝、绣线、腕足、小吸盘、渐进生成的短绒 |
| life.js、contacts.js、reef.js | 自主游动、碰撞体、约束、地形、礁石、珊瑚、海草与水流响应 |
| ocean.js、optics.js、shore.js、sky.js、sun.js、weather.js | 多阶段 WebGL 渲染、水面反射、玻璃、折射、日照、焦散、散景和天气 |
| holiday.js、garland.js、snow-geometry.js、ribbon.js | 鹿角珊瑚圣诞树、海星点灯、金铃、丝带、针织帽与贝壳 |
| sleigh.js、tools/noel | 雪港远景、两队雪橇的三维建模、动作图集和绘制 |
| berry.js、presents.js | 圣诞小章鱼的蒙皮和挂饰、桃桃的贝壳、两次点选之间的动作过渡 |
| radio.js、tools/noel/snowbox.py | 本地八音盒、网易云单曲播放、独立音量和歌单链接解析 |
| director.js、acoustics.js | 巡游时间线、镜头缓动、随景季节和远岸潮声 |
| cache.js、assets/models.gz | 预制基础网格和遮光数据。不可用时可回退至生成器 |
| blender/habitat.py、rigs.py、grooming.py | 建场、骨架动作、形态键、逐根短绒和贴附抽查 |
| blender/globe.py、tidelight.py、lenses.py、camera_fit.py、clearance.py | 玻璃球、光学材质、摆动叶片、焦点、投影范围和前景遮挡 |
| blender/workspace.py、proof.py | 原生工程打开时的视口、使用说明、归档核对和批量渲染 |
| tools | 构建、验证、截图、设定集、影片和入口页面 |

## 数据与交互检查

```powershell
node tools/check.mjs
node tools/flow.mjs
node tools/archive-test.mjs
node tools/holiday-test.mjs
node tools/presents-test.mjs
node tools/probe.mjs 1860 probe-60.json 60
node tools/probe.mjs 1220 probe-90.json 90
```

前四项也可用 `npm test` 运行。几何一致性检查发现缓存过旧时，按下一节重建遮光。长时压力测试用固定步长推进数千秒模拟时间并定期采样变形网格，输出每个物种的最大穿透和速度。

浏览器脚本需要 Playwright 和 Edge。重制设定集缩略图需 sharp。可用 `npm install` 安装 package.json 中的制作依赖。自动测试只启动独立的无头浏览器。

```powershell
node tools/browser-test.cjs reports
node tools/bench.cjs Pelagia.html reports/studio 260 1920 1080
node tools/bench.cjs Pelagia-Pure.html reports/pure 260 1920 1080
```

测试覆盖离线交互、双指缩放、季节切换、巡游恢复、长按音量、页面尺寸与本地开发服务。测性能时建议单独运行，不要同时渲染 Cycles。浏览器每秒绘制的场景帧数与固定时间步长导出的影片帧率分别统计。

## 刷新基础模型和局部光照

将下面的 blender 和 ffmpeg 换成本机可执行程序路径，或直接用已加入 PATH 的命令。修改动物版型、材质图案或礁石拓扑后，依次重算。只改界面或声音不需要重算几何。

```powershell
node tools/export_scene.mjs --out blender/cache --frames 1 --fps 24 --start 0.455
blender --background --factory-startup --disable-autoexec --python-exit-code 6 --python blender/irradiance.py -- --cache blender/cache --samples 44 --save blender/cache/irradiance
node tools/pack.mjs
node tools/archive-test.mjs
node tools/build.mjs
```

照明表用 Blender 的 BVH 向每个顶点附近发射半球射线，记录遮挡和第一次反弹的颜色。阳光方向、天气和水纹继续在网页中随时间变化。重新制作海浪时参阅 [素材来源](assets/SOURCES.md)。

## 建立 Blender 工程

```powershell
node tools/export_scene.mjs --out blender/poses --frames 288 --fps 24 --start 0.455
blender --background --factory-startup --disable-autoexec --python-exit-code 6 --python blender/habitat.py -- --mode habitat --cache blender/poses --look wide --still 1 --samples 86 --width 1920 --height 1080 --coat 1 --save blender/Pelagia.blend --name Pelagia-Globe
blender --background --factory-startup --disable-autoexec --python-exit-code 6 --python blender/proof.py -- --file blender/Pelagia.blend --name Native --audio 1 --frames 1,132,288 --width 864 --samples 19
```

- 默认尝试使用 OptiX，可加 `--device CPU`。只生成文件可加 `--render 0`。用 `--coat 0.1` 做小样或用 `--coat 0` 关闭短绒。重复生成时请另取文件名，保留你手动调整过的工程。
- 第一次生成约 130 MiB 的姿势缓存，全量工程还会打包六张材质图和实录 A。它无需依赖缓存运行。用于前景淡出的属性连接仅引用当前相机，不需要允许脚本自动执行。
- 镜头编号在导出命令里从 0 开始。0 为全景，1 鲸鲨，2 海龟，3 章鱼，4 蝠鲼，5 小丑鱼，6 刺尾鱼，7 水母。默认输出到 blender/renders。每个已存在的同名 PNG 会跳过，修改渲染设置后请使用新前缀。

## 造型室与设定集

完成单帧缓存导出后运行。四个摄影角度和水下实景分别来自 Cycles 与实时网页。

```powershell
blender --background --factory-startup --disable-autoexec --python-exit-code 6 --python blender/habitat.py -- --mode plates --cache blender/cache --look all --coat 1.11 --samples 48 --width 2200 --height 1624 --name Atlas --save blender/Pelagia-Atelier.blend
node tools/stills.cjs blender/renders/env tools/atlas-poses.json 1560 1120 Pelagia.html 60 false
node tools/atlas.cjs blender/renders blender/renders/env
node tools/book-test.cjs blender/renders/book Pelagia-Atlas.html Pelagia-Atlas.pdf
```

## 制作海浪和四季试听

`assets/surf.m4a` 已随项目提供。要重新制作，可按[素材来源](assets/SOURCES.md)取得原始试听 MP3，执行 `node tools/swell.mjs perfect-ocean-hq.mp3 ffmpeg`，再用 `node tools/build.mjs` 刷新离线网页。在线版直接从 `assets` 播放。用 `node tools/surf-browser.cjs` 检查自动播放、触摸解锁和静音记忆，用 `node tools/sea-test.mjs` 检查长循环的响度与接缝。

执行 `node tools/mix.mjs --seasons Pelagia-Seasons.wav` 会按实际交互版的默认音量从同一个浪头渲染春、夏、秋、冬，分别淡入淡出。每段 8 秒，WAV 文件采用 48 kHz 单声道、16 位 PCM。交互版持续播放时平滑改变音量、速度和高频衰减。

## 输出短片

交互巡游的导出使用同一份网页代码，在 60 fps 下逐帧渲染，将每帧的镜头和季节状态交给同一份 Web Audio 音频图。输出文件名需尚未使用。

```powershell
node tools/web-movie.mjs blender/renders/web Pelagia.mp4 ffmpeg
```

制作原生动画短片时，先按前面步骤用 proof.py 的 `--audio 1` 从工程读取音轨。以下五段镜头在交接时分别多渲染了 12 帧，用于半秒叠化。脚本共读取 336 张图，最终输出 288 帧。运动模糊快门按一帧的比例设置。

```powershell
blender --background --factory-startup --disable-autoexec --python-exit-code 6 --python blender/proof.py -- --file blender/Pelagia.blend --name Native --run 0:1:60,3:49:121,1:110:191,2:180:247,0:236:288 --takes --width 1920 --samples 33 --shutter 0.275
node tools/native-movie.mjs blender/renders/Native blender/renders/Native.wav Pelagia-Cycles.mp4 ffmpeg
node tools/qc.mjs Pelagia-Cycles.mp4 ffmpeg
```

## 作品总入口

`node tools/start.cjs` 会用 assets/exhibit 中的本项目实景缩略图生成 Pelagia-Start.html。它使用相对链接，完整目录下才能访问全部配套成品。三个独立交互网页不依赖入口页。原生工程位于 blender，商品图库单独位于 references，其余成品与总入口同级。用 `node tools/start-test.cjs reports/entry Pelagia-Start.html` 检查完整目录下的链接、两段视频、四季试听、七个跟随入口和十种布局。图库中的商品图与造型研究另存，源码包不包含这些第三方图片。

## 打包源码

在项目目录运行 `python tools/package-source.py`。需要 Python 3.9 或更高版本，无需安装额外模块。脚本会生成或更新 Pelagia-Source.zip。包内 SHA256SUMS 记录每个源文件的校验和。已渲染的文件、第三方商品照片、Blender 缓存和原生工程均另存，只将商品来源索引打进源码包。

## 雪港圣诞夜的制作

`assets/noel` 中的两张雪港背景分别用于横屏与竖屏。雪橇、驯鹿及金铃的制作与音乐使用方式见[素材来源](assets/SOURCES.md)。`tools/holiday-browser.cjs` 在隔离环境里测试海星点按、拖动、旋转后拾取、暂停时的倒影、单曲播放和音量。测试拦截外链，用 12 秒的静音 WAV 验证真实媒体元素、暂停与定位，不需要账号或网络。八音盒使用打包的真实音轨验证循环、拖动进度、音量和切换来源。

下面的命令依次检查交互、从三维模型重建动作图集，以及用固定时步录制 24 秒的无界面画面。制作图集需要 Playwright、Edge 和 Sharp。录制使用 FFmpeg，不包含音乐，输出前缀需要是新文件名。

```powershell
node tools/holiday-browser.cjs reports/christmas
node tools/presents-browser.cjs reports/friends
node tools/noel/stage.cjs deer atlas 64
node tools/noel/stage.cjs sleigh atlas 64
node tools/build.mjs
node tools/film.cjs reports/christmas/noel ffmpeg 60 24 1920 1080 Pelagia-Christmas.html tools/noel/voyage.json 17
```

### 海星点灯

`garland.js` 让每颗灯珠和对应的光晕读取同一段灯串动画。海星和灯珠使用原有的网格，星光与光晕合在一次绘制中。点灯单独计时，暂停鱼群也能点亮树灯。低负载模式会在灯效结束时刷新最后一次倒影。

重现 12.5 秒的双视角演示时，先运行 `node tools/build.mjs`。在项目根目录执行以下命令。录像调用与轻点海星相同的 `lightStar` 函数，第一轮在 1.2 秒开始，第二轮在 7.2 秒开始。

```powershell
New-Item -ItemType Directory -Force -Path reports/christmas | Out-Null
node tools/film.cjs reports/christmas/star ffmpeg 60 12.5 1920 1080 Pelagia-Christmas.html tools/noel/starlight.json 17
node tools/mix.mjs reports/christmas/star.json reports/christmas/star.wav 0.22
ffmpeg -n -i reports/christmas/star.mp4 -i reports/christmas/star.wav -c:v copy -af "pan=stereo|c0=c0|c1=c0" -c:a aac -b:a 192k -movflags +faststart reports/christmas/Pelagia-Starlight.mp4
```

### 两份礼物

四季海景保留 17 位常住居民。圣诞模式再加入一只粉色章鱼。腕足根据沙床高度调整关节角度，四件礼物的骨骼跟随各自掌心。靠近腕足的海草会弯曲。桃桃的贝壳有两片共用铰链的壳瓣，打开时可看到内层珠母色和珍珠。动作独立计时，暂停游动后仍可触发。

仓库提供渲染好的 `assets/noel/snowbox.m4a`。如需改变音乐速度、和弦或音色，编辑 `tools/noel/snowbox.py`，使用 Python 3、NumPy 与 FFmpeg 重新合成后再打包。只运行网页无需安装这些音频工具。

```powershell
python tools/noel/snowbox.py
node tools/build.mjs
node tools/presents-browser.cjs reports/friends
node tools/film.cjs reports/friends/presents ffmpeg 60 17.5 1920 1080 Pelagia-Christmas.html tools/noel/presents.json 17
node tools/mix.mjs reports/friends/presents.json reports/friends/presents.wav 0.18
```

最后两条命令分别生成无声的实景短片和跟随镜头的海浪音轨。使用 `assets/noel/snowbox.m4a` 的前 17.5 秒配乐，片尾在第 15.16 秒开始淡出。

将两条音轨和实景画面合成预览。在输出目录已经有同名文件时，先给新片取另一个名字。

```powershell
ffmpeg -n -i reports/friends/presents.mp4 -i reports/friends/presents.wav -i assets/noel/snowbox.m4a -filter_complex "[1:a]pan=stereo|c0=c0|c1=c0,volume=2.26[shore];[2:a]aresample=48000,volume=0.6,atrim=0:17.5,afade=t=out:st=15.16:d=2.34[music];[shore][music]amix=inputs=2:duration=first:normalize=0,afade=t=out:st=17.1:d=0.4[final]" -map 0:v:0 -map "[final]" -c:v copy -c:a aac -b:a 192k -movflags +faststart Pelagia-Christmas-Friends.mp4
node tools/qc.mjs Pelagia-Christmas-Friends.mp4 ffmpeg reports/friends/presents.json reports/friends/presents.qc.json
```
