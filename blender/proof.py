"""Reopen a portable Pelagia .blend without executing embedded code.
Report the contents, proof camera contact sheets or render a selected run."""
from pathlib import Path
import argparse,sys,json,time,math
import bpy
from mathutils import Vector
parser=argparse.ArgumentParser()
parser.add_argument('--file',default='blender/Pelagia.blend')
parser.add_argument('--out',default='blender/renders')
parser.add_argument('--name',default='Proof')
parser.add_argument('--mode',default='habitat')
parser.add_argument('--frames',default='')
parser.add_argument('--cams',default='0,1,2,3,4,5,6,7')
parser.add_argument('--run',default='')
parser.add_argument('--takes',action='store_true')
parser.add_argument('--preview',action='store_true')
parser.add_argument('--width',default=720,type=int)
parser.add_argument('--samples',default=12,type=int)
parser.add_argument('--device',default='OPTIX')
parser.add_argument('--audio',default=0,type=int)
parser.add_argument('--shutter',default=0,type=float)
args=parser.parse_args(sys.argv[sys.argv.index('--')+1:])
src=Path(args.file).resolve()
out=Path(args.out).resolve();out.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=str(src),load_ui=False,use_scripts=False)
sc=bpy.context.scene
obs=list(sc.objects)
cameras=sorted((o for o in obs if o.type=='CAMERA'),key=lambda o:o.name)
rigs=[o for o in obs if o.type=='ARMATURE']
hairs=[o for o in obs if o.type=='CURVES']
bodies=[o for o in obs if o.type=='MESH' and 'pattern' in o]
textures=[im for im in bpy.data.images if im.name.startswith('Pelagia Atlas')]
info={
 'file':src.name,'sizeBytes':src.stat().st_size,'fps':sc.render.fps,'frames':sc.frame_end,
 'resolution':[sc.render.resolution_x,sc.render.resolution_y],
 'objects':len(obs),'cameras':[c.name for c in cameras],
 'actors':len({x.get('pelagia_id') for x in rigs}),'rigs':len(rigs),'bones':sum(len(rig.data.bones) for rig in rigs),
 'strands':sum(len(h.data.curves) for h in hairs),'furMeshes':len(hairs),
 'maps':len(textures),'packedMaps':sum(bool(im.packed_file) for im in textures),
 'audio':len(bpy.data.sounds),'packedSounds':sum(bool(a.packed_file) for a in bpy.data.sounds),
 'actions':len(bpy.data.actions),'activeCamera':sc.camera.name,'defaultOutput':sc.render.filepath,
 'shapes':{o.name:len(o.data.shape_keys.key_blocks) for o in obs if o.type=='MESH' and o.data.shape_keys},
 'runs':[]
}
print('Scene contents:',json.dumps(info,ensure_ascii=False),flush=True)
assert info['maps']==info['packedMaps'] and info['maps']>=4
assert not [o for o in obs if o.library]
assert sc.render.filepath.startswith('//')
if args.mode=='habitat':
    assert info['rigs']==20 and info['actors']==17 and info['bones']==374
    assert info['audio']==info['packedSounds']==1
    assert len(cameras)==8
    assert len(bodies)==20
    assert all(h.data.surface is not None and any(m.type=='NODES' for m in h.modifiers) for h in hairs)
    assert sc.sequence_editor and sc.sequence_editor.strips[0].sound.packed_file
    assert sc.sequence_editor.strips[0].frame_final_end==sc.frame_end+1
    if args.audio:
        bpy.ops.sound.mixdown(filepath=str(out/(args.name+'.wav')),container='WAV',codec='PCM',format='S16',split_channels=False)
    # A first/last pose check catches unbound animation slots after save/load.
    def frame_mark(f):
        sc.frame_set(f)
        deps=bpy.context.evaluated_depsgraph_get()
        mark=[]
        for o in bodies:
            e=o.evaluated_get(deps)
            mark.append(e.matrix_world@e.data.vertices[83].co)
        return mark
    a=frame_mark(1);b=frame_mark(sc.frame_end)
    minimum=min((x-y).length for x,y in zip(a,b))
    info['minTravel']=minimum
    assert minimum>.012
else:
    assert len(cameras)==28 and info['actors']==0
    assert len(hairs)==6 and info['strands']>=3000000
def record():
    (out/(args.name+'.json')).write_text(json.dumps(info,ensure_ascii=False,indent=2),encoding='utf8')
record()
if not args.frames and not args.run:sys.exit(0)
if args.device=='CPU':sc.cycles.device='CPU'
else:
    pref=bpy.context.preferences.addons['cycles'].preferences
    try:
        pref.compute_device_type=args.device
        devices=pref.get_devices_for_type(args.device)
        for d in devices:d.use=d.type==args.device
        sc.cycles.device='GPU' if any(d.use for d in devices) else 'CPU'
    except Exception:sc.cycles.device='CPU'
sc.render.resolution_x=args.width
sc.render.resolution_y=round(args.width*.5625)
sc.render.resolution_percentage=100
sc.cycles.samples=args.samples
sc.cycles.adaptive_threshold=.025 if args.samples<64 else .012
if args.preview:
    for h in hairs:h.hide_render=True
    sc.cycles.max_bounces=3
    sc.cycles.diffuse_bounces=1
    sc.cycles.volume_bounces=1
sc.render.use_persistent_data=True
sc.render.image_settings.file_format='PNG'
sc.render.image_settings.compression=15
if args.shutter:
    sc.render.use_motion_blur=True;sc.render.motion_blur_shutter=args.shutter
def render(f,cam,stem):
    start=time.perf_counter()
    dest=out/(stem+'.png')
    if dest.exists():return
    assert sc.frame_start<=f<=sc.frame_end,(sc.frame_start,f,sc.frame_end)
    sc.camera=cameras[cam]
    sc.frame_set(f)
    if args.mode=='habitat' and bpy.data.node_groups.get('Pelagia · Near-lens falloff'):
        grp=bpy.data.node_groups.get('Pelagia · Near-lens falloff')
        values={n.label:n.outputs[0].default_value for n in grp.nodes if n.type=='VALUE'}
        assert abs(values['Subject']-sc.camera.pass_index)<.01 and abs(values['Near plane']-sc.camera.data.clip_start)<.002,(values,sc.camera.name)
    sc.render.filepath=str(dest)
    bpy.ops.render.render(write_still=True)
    assert dest.stat().st_size>1024
    info['runs'].append([f,cam,round(time.perf_counter()-start,3)])
    if len(info['runs'])%10==1:record()
if args.run:
    for part in args.run.split(','):
        cam,start,stop=map(int,part.split(':'))
        for f in range(start,stop+1):
            stem=('%s-%d-%04d'%(args.name,cam,f)) if args.takes else ('%s-%04d'%(args.name,f))
            render(f,cam,stem)
if args.frames:
    for f in map(int,args.frames.split(',')):
        for a in map(int,args.cams.split(',')):
            render(f,a,'%s-%s-%03d'%(args.name,a,f))
record()
print('Rendered',len(info['runs']),'frames,',round(sum(s for f,c,s in info['runs']),2),'seconds',flush=True)