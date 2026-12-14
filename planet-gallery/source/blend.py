"""运行 blender -b -t 3 -P source/blend.py，从现有的 GLB 重建 Blender 工程。"""
from pathlib import Path
import bpy
root=Path(__file__).resolve().parents[1]

def aim(obj):
    obj.rotation_euler=(-obj.location).to_track_quat('-Z','Y').to_euler()

def area(name,pos,power,color):
    data=bpy.data.lights.new(name,'AREA')
    data.energy=power
    data.color=color
    data.size=4
    obj=bpy.data.objects.new(name,data)
    scene.collection.objects.link(obj)
    obj.location=pos
    aim(obj)

for role in ['mercury','venus','earth','mars','jupiter','saturn','uranus','neptune']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=30
    bpy.ops.import_scene.gltf(filepath=str(root/'models'/f'{role}.glb'),import_shading='NORMALS')
    scene.name=role.title()
    scene.frame_start=1
    scene.frame_end=132
    scene.frame_set(1)
    for ob in bpy.data.objects:
        if ob.animation_data:
            if len(ob.animation_data.nla_tracks):
                ob.animation_data.action=ob.animation_data.nla_tracks[0].strips[0].action
            for tr in ob.animation_data.nla_tracks:
                print('track',ob.name,tr.name,tr.mute)
    for act in bpy.data.actions:
        act.use_fake_user=True
    area('Key',(-3,-4,5),645,(1.0,.86,.69))
    area('Fill',(4,-4,2),405,(.72,.84,1.0))
    area('Edge',(1,2,3),650,(.67,.54,1.0))
    cam=bpy.data.cameras.new('Front')
    cam.type='ORTHO'
    cam.ortho_scale=3.72
    scene.camera=bpy.data.objects.new('Front',cam)
    scene.collection.objects.link(scene.camera)
    scene.camera.location=(0,-7,.05)
    aim(scene.camera)
    scene.render.resolution_x=1280
    scene.render.resolution_y=1120
    scene.world=bpy.data.worlds.new('Midnight')
    scene.world.color=(.04,.05,.14)
    scene.view_settings.view_transform='Standard'
    bpy.ops.object.select_all(action='DESELECT')
    for screen in bpy.data.screens:
        for area_ui in screen.areas:
            if area_ui.type=='VIEW_3D':
                space=area_ui.spaces.active
                space.overlay.show_overlays=False
                space.region_3d.view_rotation=scene.camera.rotation_euler.to_quaternion()
                space.region_3d.view_distance=4.6
                space.region_3d.view_perspective='ORTHO'
                space.shading.type='MATERIAL'
    bpy.context.preferences.filepaths.save_version=0
    target=root/'blender'/f'{role}.blend'
    bpy.ops.wm.save_as_mainfile(filepath=str(target),compress=True)
    bpy.ops.wm.open_mainfile(filepath=str(target))
    assert bpy.data.objects.get('Globe') and len(bpy.data.actions)>1
    print(role,len(bpy.data.meshes),len(bpy.data.objects),len(bpy.data.actions))
