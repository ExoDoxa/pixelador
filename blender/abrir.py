# Abre en Blender los modelos de Bogotá en píxeles y agrega el botón "Enviar a píxeles".
# Lo lanza servidor.mjs:  blender.exe --python blender/abrir.py -- <carpeta modelos> <archivo.obj> ...
# Ejes: los mismos del motor (Z arriba, X hacia adelante de la carroza). 1 unidad ≈ 75 cm; una persona mide ~2,2.
import sys, os, bpy

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
MODELOS = args[0] if args else os.path.join(os.path.dirname(__file__), "..", "modelos")
archivos = args[1:]

# escena limpia
bpy.ops.wm.read_factory_settings(use_empty=True)
for f in archivos:
    bpy.ops.wm.obj_import(filepath=f, forward_axis="Y", up_axis="Z")
    nombre = os.path.splitext(os.path.basename(f))[0]
    for o in bpy.context.selected_objects:
        o.name = nombre
        o["pixeles_nombre"] = nombre

# referencia de escala: una persona de 2,2 unidades al lado
bpy.ops.mesh.primitive_cylinder_add(radius=0.3, depth=2.2, location=(4, -3, 1.1))
ref = bpy.context.active_object
ref.name = "_persona_escala (no se envía)"
ref.display_type = "WIRE"

# vista con colores de material y luz plana, parecida a lo que hará el motor
for area in bpy.context.screen.areas if bpy.context.screen else []:
    if area.type == "VIEW_3D":
        for sp in area.spaces:
            if sp.type == "VIEW_3D":
                sp.shading.type = "SOLID"
                sp.shading.color_type = "MATERIAL"

class PIXELES_OT_enviar(bpy.types.Operator):
    bl_idname = "pixeles.enviar"
    bl_label = "Enviar a píxeles"
    bl_description = "Exporta los objetos seleccionados a la carpeta modelos/ con su nombre. El editor los recarga solo"

    def execute(self, context):
        sel = [o for o in context.selected_objects if o.type == "MESH" and not o.name.startswith("_")]
        if not sel:
            self.report({"WARNING"}, "Selecciona al menos un objeto")
            return {"CANCELLED"}
        for o in sel:
            nombre = o.get("pixeles_nombre", o.name)
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            context.view_layer.objects.active = o
            bpy.ops.wm.obj_export(filepath=os.path.join(MODELOS, nombre + ".obj"), export_selected_objects=True,
                                  forward_axis="Y", up_axis="Z", export_materials=True, export_uv=False,
                                  export_normals=False, export_smooth_groups=False, apply_modifiers=True)
        for o in sel:
            o.select_set(True)
        self.report({"INFO"}, f"Enviados {len(sel)} modelos a {MODELOS}")
        return {"FINISHED"}

class PIXELES_PT_panel(bpy.types.Panel):
    bl_label = "Bogotá en píxeles"
    bl_space_type = "VIEW_3D"
    bl_region_type = "UI"
    bl_category = "Píxeles"

    def draw(self, context):
        c = self.layout.column()
        c.label(text="1. Edita la malla y sus materiales")
        c.label(text="2. Selecciona y pulsa:")
        c.operator("pixeles.enviar", icon="EXPORT")
        c.label(text="Sombrear suave/plano: clic derecho")
        c.label(text="  > Shade Smooth / Shade Flat")

for cls in (PIXELES_OT_enviar, PIXELES_PT_panel):
    try:
        bpy.utils.register_class(cls)
    except ValueError:
        pass
