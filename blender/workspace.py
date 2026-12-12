"""Presentation and viewport defaults, only for the portable file."""
from __main__ import bpy,sc,water,animals,lights,views,studio,reef,Vector
def prepare():
    note=bpy.data.texts.new('00 · 浮游屿 · 使用说明')
    note.write("""Pelagia   /   浮游屿    •    Blender 5.0.1
——————————————————————————————————

时间轴共 288 帧，每秒 24 帧。空格播放，F12 渲染当前帧。
默认相机沿玻璃球做一小段横移。菜单「视图 → 摄像机」切换相机视图。
在 06 • Cameras 里选中另一台相机，按 Ctrl + 小键盘 0 设为活动相机。

01    海晶球   全景           05    风筝   蝠鲼
02    洄星     鲸鲨           06    蜜柑   小丑鱼
03    青团     海龟           07    柠黄   刺尾鱼
04    桃桃     章鱼           08    云朵   水母

打开后以实体模式预览。玻璃、液体、前景和密集短绒在视口中隐藏，以便编辑。
需要在视口显示时，可在大纲视图打开眼睛图标。渲染时会自动显示完整内容。
选中带 Rig 名称的骨架，打开「显示叠加层」，进入姿态模式即可编辑动作。
短绒的 Coat anchors 是独立的附着 UV，不要用它替换印花用的 Surface UV。
海草、海葵、水面和细小气泡的运动保存在形态键中。镜头、材质和形态键有独立动作。
跟随相机使用为对应动物运动范围设置的近裁剪面，改作自由机位时可减小裁剪起点。
片段记录一段连续的游动，首尾姿势不同。交互、天气和自主行为的源码在网页项目里。

声音 A 取自 Alex_hears_things 在 Freesound 发布的沙滩实录 352356，CC0。
https://freesound.org/people/Alex_hears_things/sounds/352356/
在视频序列编辑器内调节音条，或用时间轴的静音开关。PNG 序列不含声音。
输出目录为当前工程旁的 renders。按机器配置选用 Cycles 的 GPU 或 CPU。
""")
    bpy.context.view_layer.update()
    for block in [water,studio]:
        for o in block.all_objects:o.hide_set(True)
    for o in animals.all_objects:
        if o.type=='CURVES':o.hide_set(True)
    for o in [*reef.all_objects,*animals.all_objects]:
        if o.type!='MESH':continue
        colours=o.data.color_attributes
        if len(colours):colours.active_color=colours.get('Dye') or colours[0]
    for o in bpy.context.selected_objects:o.select_set(False)
    bpy.context.view_layer.objects.active=sc.camera
    sc.camera.select_set(True)
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                space=area.spaces.active
                space.clip_start=.008;space.clip_end=220
                space.region_3d.view_distance=15.3
                space.region_3d.view_location=Vector((0.,0.,-.322))
                space.region_3d.view_rotation=sc.camera.matrix_world.to_quaternion()
                space.region_3d.view_perspective='CAMERA'
                space.region_3d.view_camera_zoom=9.6
                space.camera=sc.camera
                space.overlay.show_overlays=False
                shade=space.shading
                shade.type='SOLID';shade.color_type='VERTEX';shade.light='STUDIO'
                shade.background_type='WORLD';shade.show_cavity=True
                shade.cavity_type='WORLD';shade.curvature_ridge_factor=1.
                shade.cavity_ridge_factor=.728;shade.cavity_valley_factor=1.13
            if area.type=='TEXT_EDITOR':area.spaces.active.text=note
    sc.world.color=(.027,.099,.148)
    sc.render.use_persistent_data=True
    sc.cycles.preview_samples=15
    sc.sync_mode='FRAME_DROP'
    sc['notes']='使用说明在文本编辑器的 00 · 浮游屿 · 使用说明 中。'
    print('Workspace prepared.',len(bpy.data.screens),'screens;',len(bpy.data.texts),'text blocks',flush=True)