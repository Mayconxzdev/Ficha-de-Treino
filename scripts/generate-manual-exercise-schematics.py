"""Original schematic exercise frames, without borrowing an unrelated exercise's media.

Two movements absent from pinned external libraries:
- shoulder pass-through with a straight dowel
- seated neutral-grip preacher curl using an H/hammer bar
Schematic, not a substitute for individual biomechanical review.
"""
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
DEST=ROOT/"public/demonstracoes/manual-v1"
DEST.mkdir(parents=True,exist_ok=True)
header='''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" width="512" height="512" role="img">
<rect width="512" height="512" fill="#f8fafc"/>
<rect x="16" y="16" width="480" height="480" rx="25" fill="#ffffff" stroke="#e2e8f0" stroke-width="2"/>
<g stroke-linecap="round" stroke-linejoin="round">
'''
footer='''</g></svg>'''
def labels(title,subtitle):
 return f'<text x="256" y="50" text-anchor="middle" font-size="20" font-family="Arial,sans-serif" font-weight="700" fill="#172554">{title}</text><text x="256" y="473" text-anchor="middle" font-size="16" font-family="Arial,sans-serif" fill="#334155">{subtitle}</text>\n'
def body():
 return '''<circle cx="256" cy="126" r="34" fill="#e4c9ae" stroke="#986d50" stroke-width="3"/>
<path d="M225 162 L287 162 L308 286 L204 286 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
<path d="M228 289 L220 403 M284 289 L292 403" stroke="#334155" stroke-width="24"/>
<path d="M213 405 L186 411 M299 405 L326 411" stroke="#1e293b" stroke-width="11"/>
'''
def arm(x1,y1,x2,y2):
 return f'<path d="M{x1} {y1} L{x2} {y2}" stroke="#e2bea0" stroke-width="21"/><path d="M{x1} {y1} L{x2} {y2}" stroke="#986d50" stroke-width="2"/>'
for i,(y,above,title,subtitle) in enumerate([
 (321,False,'Mobilidade com bastão','1. Pegada ampla, bastão à frente'),
 (85,True,'Passe acima da cabeça','2. Cotovelos estendidos, sem forçar'),
 (324,False,'Passe para trás','3. Desça atrás somente se confortável')
]):
 svg=header+labels(title,subtitle)
 if i==2:
  # A true side view: bar and hands behind the trunk rather than visually repeating
  # the front-start pose. Perspective is diagrammatic, not a professional tutorial.
  svg+='''<text x="397" y="112" text-anchor="middle" font-size="12" fill="#64748b">VISTA LATERAL</text>
<circle cx="210" cy="126" r="34" fill="#e4c9ae" stroke="#986d50" stroke-width="3"/>
<path d="M203 162 L265 162 L288 286 L218 286 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
<path d="M234 290 L223 402 M275 289 L290 402" stroke="#334155" stroke-width="24"/>
<path d="M218 406 L191 413 M296 405 L319 413" stroke="#1e293b" stroke-width="11"/>
<path d="M237 178 L290 258 L368 334" stroke="#e4bea0" stroke-width="20"/>
<path d="M253 178 L310 254 L393 335" stroke="#e4bea0" stroke-width="17" opacity=".8"/>
<path d="M332 321 L462 361" stroke="#64748b" stroke-width="12"/>
<circle cx="368" cy="334" r="12" fill="#e4c9ae" stroke="#986d50" stroke-width="2"/>
<circle cx="393" cy="340" r="10" fill="#e4c9ae" stroke="#986d50" stroke-width="2"/>
<path d="M170 300 C115 234 141 93 252 74 C331 63 421 137 417 247" fill="none" stroke="#a78bfa" stroke-width="5" stroke-dasharray="10 9" opacity=".7"/>
<path d="M405 238 L417 252 L428 235" fill="none" stroke="#a78bfa" stroke-width="5"/>
'''
 else:
  svg+=body()
  if above:
   svg+=arm(223,176,170,94)+arm(289,176,342,94)
   svg+='<path d="M124 85 H388" stroke="#64748b" stroke-width="12"/><circle cx="170" cy="85" r="12" fill="#e4c9ae"/><circle cx="342" cy="85" r="12" fill="#e4c9ae"/>'
  else:
   svg+=arm(223,176,170,y)+arm(289,176,342,y)
   svg+=f'<path d="M124 {y} H388" stroke="#64748b" stroke-width="12"/><circle cx="170" cy="{y}" r="12" fill="#e4c9ae"/><circle cx="342" cy="{y}" r="12" fill="#e4c9ae"/>'
 svg+=footer
 (DEST/f"mobilidade-ombro-bastao-{i}.svg").write_text(svg,encoding="utf-8")
def preacher(phase:int):
 # Side-view silhouette: arms remain supported by a 45-degree preacher pad.
 hand=(358,358) if phase==0 else (282,184)
 x,y=hand
 content=header+labels('Rosca Scott • barra H',('1. Braço estendido, controlado' if phase==0 else '2. Eleve sem tirar o cotovelo do apoio'))
 content+='''<path d="M235 255 L345 372" stroke="#94a3b8" stroke-width="31"/>
<path d="M235 255 L345 372" stroke="#cbd5e1" stroke-width="23"/>
<path d="M262 365 L262 428 M262 428 L345 428" stroke="#475569" stroke-width="14"/>
<circle cx="190" cy="140" r="32" fill="#e4c9ae" stroke="#986d50" stroke-width="3"/>
<path d="M163 180 L224 178 L245 285 L165 280 Z" fill="#2563eb" stroke="#1e3a8a" stroke-width="4"/>
<path d="M170 285 L151 381 M215 285 L232 381" stroke="#334155" stroke-width="22"/>
<path d="M148 384 L124 392 M234 384 L258 392" stroke="#1e293b" stroke-width="10"/>
<path d="M221 201 L270 281" stroke="#e4b89a" stroke-width="20"/>
<circle cx="270" cy="281" r="13" fill="#e4b89a" stroke="#986d50" stroke-width="2"/>
'''
 content+=f'<path d="M270 281 L{x} {y}" stroke="#e4b89a" stroke-width="18"/><circle cx="{x}" cy="{y}" r="12" fill="#e4b89a" stroke="#986d50" stroke-width="2"/>'
 # Close view of the H bar handle, not a straight/EZ bar.
 content+=f'''<g transform="translate({x} {y})" stroke="#334155" stroke-width="7">
<path d="M-23 -23 L23 -23 M-23 23 L23 23 M0 -23 L0 23" />
</g>
<rect x="329" y="165" width="151" height="84" rx="10" fill="#f1f5f9" stroke="#94a3b8"/>
<text x="404" y="188" text-anchor="middle" font-size="12" fill="#334155">PEGADA NEUTRA</text>
<path d="M374 203 H434 M374 231 H434 M389 202 V232 M418 202 V232" stroke="#475569" stroke-width="5"/>
'''
 content+=footer
 return content
for i in (0,1):
 (DEST/f"rosca-scott-barra-h-{i}.svg").write_text(preacher(i),encoding="utf-8")
print("Generated",len(list(DEST.glob("*.svg"))),"original, equipment-specific schematic images")
