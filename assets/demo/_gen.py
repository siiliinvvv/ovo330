# -*- coding: utf-8 -*-
"""生成一套风格统一的本地演示图（SVG）。配色与 App 白底/手写体调性一致。"""
import os

OUT = os.path.dirname(os.path.abspath(__file__))

INK = "#33312D"
PAPER = "#FAF7F2"
CREAM = "#F2E7D5"
BLUSH = "#E9D2C7"
SAGE = "#CBD9C6"
SKY = "#D5E3EC"
MIST = "#E7E4DE"

def w(name, s):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as f:
        f.write(s)
    print("  " + name)

# ---------------- 照片类：柔光胶片感 ----------------
w("photo-window.svg", f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 460" preserveAspectRatio="xMidYMid slice">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0.35" y2="1">
      <stop offset="0" stop-color="{SKY}"/><stop offset="0.55" stop-color="{CREAM}"/><stop offset="1" stop-color="{PAPER}"/>
    </linearGradient>
    <radialGradient id="sun" cx="0.72" cy="0.28" r="0.42">
      <stop offset="0" stop-color="#FFF6E4" stop-opacity="0.95"/><stop offset="1" stop-color="#FFF6E4" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="shaft" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0.55"/><stop offset="1" stop-color="#FFFFFF" stop-opacity="0"/>
    </linearGradient>
  </defs>
  <rect width="1200" height="460" fill="url(#sky)"/>
  <rect width="1200" height="460" fill="url(#sun)"/>
  <g stroke="#FFFFFF" stroke-opacity="0.65" stroke-width="6">
    <line x1="300" y1="0" x2="300" y2="460"/><line x1="0" y1="300" x2="1200" y2="300"/>
  </g>
  <polygon points="300,0 520,0 300,300 300,300" fill="url(#shaft)"/>
  <polygon points="300,300 900,300 620,460 300,460" fill="url(#shaft)" opacity="0.7"/>
  <g opacity="0.5" fill="{INK}">
    <rect x="60" y="330" width="150" height="130" rx="6" fill="#E4D9C8"/>
    <rect x="86" y="300" width="30" height="40" rx="6" fill="#D9CBB6"/>
  </g>
</svg>''')

w("photo-coffee.svg", f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.6" y2="1">
      <stop offset="0" stop-color="{CREAM}"/><stop offset="1" stop-color="{BLUSH}"/>
    </linearGradient>
    <linearGradient id="cup" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#FFFFFF"/><stop offset="1" stop-color="#EFEAE2"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <circle cx="400" cy="430" r="250" fill="#FFFFFF" opacity="0.35"/>
  <ellipse cx="400" cy="600" rx="210" ry="34" fill="{INK}" opacity="0.08"/>
  <path d="M250 360 h300 v90 a150 150 0 0 1 -300 0 z" fill="url(#cup)"/>
  <path d="M550 390 h50 a55 55 0 0 1 0 110 h-50" fill="none" stroke="#EFEAE2" stroke-width="26"/>
  <ellipse cx="400" cy="360" rx="150" ry="34" fill="#C9A98A"/>
  <ellipse cx="400" cy="360" rx="132" ry="26" fill="#7B5439"/>
  <g stroke="#FFFFFF" stroke-opacity="0.75" stroke-width="10" stroke-linecap="round" fill="none">
    <path d="M360 300 c-24 -30 24 -52 0 -84"/>
    <path d="M410 296 c-24 -30 24 -52 0 -84"/>
    <path d="M458 306 c-24 -30 24 -52 0 -84"/>
  </g>
</svg>''')

w("photo-plant.svg", f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0.4" y2="1">
      <stop offset="0" stop-color="{PAPER}"/><stop offset="1" stop-color="{SAGE}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <circle cx="250" cy="220" r="120" fill="#FFFFFF" opacity="0.45"/>
  <g fill="#8FA98A">
    <path d="M400 560 C300 500 280 380 330 300 C420 340 440 470 400 560 Z"/>
    <path d="M400 560 C500 510 540 400 500 320 C410 350 380 470 400 560 Z" opacity="0.9"/>
    <path d="M400 560 C360 440 380 340 420 270 C470 360 450 480 400 560 Z" opacity="0.75"/>
  </g>
  <g stroke="#6F8A6B" stroke-width="7" fill="none" stroke-linecap="round">
    <path d="M400 560 v-190"/>
  </g>
  <path d="M330 560 h140 l-18 150 a26 26 0 0 1 -26 22 h-52 a26 26 0 0 1 -26 -22 z" fill="#D8C3AC"/>
  <rect x="322" y="548" width="156" height="30" rx="12" fill="#C7AF95"/>
</svg>''')

w("photo-street.svg", f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E9D9CB"/><stop offset="0.5" stop-color="#F6EAD9"/><stop offset="1" stop-color="{PAPER}"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#sky)"/>
  <circle cx="560" cy="300" r="86" fill="#FFF3DE"/>
  <g fill="{MIST}">
    <rect x="0" y="470" width="800" height="330"/>
  </g>
  <path d="M0 470 h800 v40 H0 z" fill="#DCD3C6" opacity="0.8"/>
  <g fill="#C9BFB1">
    <rect x="90" y="360" width="90" height="112" rx="6"/>
    <rect x="210" y="392" width="70" height="80" rx="6"/>
    <rect x="640" y="380" width="80" height="92" rx="6"/>
  </g>
  <g stroke="#FFFFFF" stroke-width="8" stroke-linecap="round" opacity="0.85">
    <line x1="360" y1="600" x2="400" y2="540"/>
    <line x1="430" y1="600" x2="470" y2="540"/>
  </g>
  <ellipse cx="400" cy="720" rx="260" ry="26" fill="{INK}" opacity="0.05"/>
</svg>''')

w("photo-sea.svg", f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800">
  <defs>
    <linearGradient id="s" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#DCE9F0"/><stop offset="0.48" stop-color="#F4EEE4"/><stop offset="0.52" stop-color="#CFE0E6"/><stop offset="1" stop-color="#B9D2D8"/>
    </linearGradient>
  </defs>
  <rect width="800" height="800" fill="url(#s)"/>
  <circle cx="400" cy="384" r="70" fill="#FFF4DF" opacity="0.9"/>
  <g stroke="#FFFFFF" stroke-opacity="0.55" stroke-width="5" fill="none">
    <path d="M120 520 q40 -18 80 0 t80 0 t80 0 t80 0 t80 0 t80 0"/>
    <path d="M120 590 q40 -18 80 0 t80 0 t80 0 t80 0 t80 0 t80 0"/>
    <path d="M120 660 q40 -18 80 0 t80 0 t80 0 t80 0 t80 0 t80 0"/>
  </g>
</svg>''')

# ---------------- 头像：扁平插画，同一套造型语言 ----------------
def avatar(name, bg, skin, hair, shirt, hair_style="short"):
    hair_shape = {
        "short": '<path d="M138 196 a62 62 0 0 1 124 0 q-10 -34 -62 -34 q-52 0 -62 34 z" fill="%s"/>' % hair,
        "long": '<path d="M132 300 q-14 -110 68 -122 q82 12 68 122 q-16 -30 -22 -66 q-46 16 -92 0 q-6 36 -22 66 z" fill="%s"/>' % hair,
        "bun": '<circle cx="200" cy="132" r="26" fill="%s"/><path d="M138 198 a62 62 0 0 1 124 0 q-14 -30 -62 -30 q-48 0 -62 30 z" fill="%s"/>' % (hair, hair),
    }[hair_style]
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400">
  <rect width="400" height="400" fill="{bg}"/>
  <circle cx="200" cy="150" r="120" fill="#FFFFFF" opacity="0.35"/>
  <path d="M92 400 q0 -92 108 -92 q108 0 108 92 z" fill="{shirt}"/>
  <circle cx="200" cy="212" r="62" fill="{skin}"/>
  {hair_shape}
  <g fill="{INK}">
    <circle cx="180" cy="214" r="5.5"/><circle cx="220" cy="214" r="5.5"/>
  </g>
  <path d="M186 238 q14 12 28 0" stroke="{INK}" stroke-width="4" fill="none" stroke-linecap="round"/>
  <circle cx="166" cy="232" r="7" fill="#E7A79B" opacity="0.45"/>
  <circle cx="234" cy="232" r="7" fill="#E7A79B" opacity="0.45"/>
</svg>'''

w("avatar-a.svg", avatar("a", BLUSH, "#F3D6C4", "#3E3630", "#F5F1EA"))
w("avatar-b.svg", avatar("b", SKY, "#EBD2BC", "#5A4A3C", "#3F4A52", "long"))
w("avatar-c.svg", avatar("c", SAGE, "#F5DAC8", "#2F2A26", "#E9E4DA", "bun"))
w("avatar-d.svg", avatar("d", CREAM, "#E8C8AE", "#6B4A33", "#7A8A79"))

# ---------------- 小图标：线性风格，圆角 ----------------
def icon(name, body, bg="none"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96">
  <rect width="96" height="96" rx="22" fill="{bg}"/>
  {body}
</svg>'''

w("icon-tutorial.svg", icon("t", '''
  <path d="M48 30 q-14 -8 -26 -5 v40 q12 -3 26 5 q14 -8 26 -5 v-40 q-12 -3 -26 5 z" fill="#F7F3EC" stroke="#3E3A34" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M48 30 v40" stroke="#3E3A34" stroke-width="3.4"/>
  <path d="M31 39 q7 -2 12 1 M31 48 q7 -2 12 1 M53 40 q7 -3 12 -1 M53 49 q7 -3 12 -1" stroke="#9A9187" stroke-width="2.6" stroke-linecap="round"/>''', "#E7D9C3"))

w("icon-werewolf.svg", icon("w", '''
  <circle cx="52" cy="46" r="21" fill="#F6F1E7" stroke="#3E3A34" stroke-width="3.2"/>
  <circle cx="60" cy="40" r="17" fill="#3E3A34"/>
  <circle cx="34" cy="30" r="3" fill="#F6F1E7"/><circle cx="26" cy="46" r="2" fill="#F6F1E7"/><circle cx="38" cy="58" r="2.4" fill="#F6F1E7"/>''', "#4A4E63"))

w("icon-x.svg", icon("x", '''
  <rect x="14" y="14" width="68" height="68" rx="18" fill="#1B1B1B"/>
  <path d="M34 33 L62 63 M62 33 L34 63" stroke="#FFFFFF" stroke-width="6.4" stroke-linecap="round"/>'''))

w("icon-listen.svg", icon("l", '''
  <path d="M44 62 V38 q0 -6 6 -7 l10 -2 q5 -1 5 4 v22" fill="none" stroke="#3E3A34" stroke-width="4" stroke-linecap="round"/>
  <ellipse cx="40" cy="64" rx="9" ry="7" fill="#3E3A34"/>
  <ellipse cx="60" cy="57" rx="9" ry="7" fill="#3E3A34"/>'''))

w("icon-settings.svg", icon("s", '''
  <circle cx="48" cy="48" r="13" fill="none" stroke="#3E3A34" stroke-width="4"/>
  <g stroke="#3E3A34" stroke-width="4" stroke-linecap="round">
    <path d="M48 22 v-7 M48 81 v-7 M22 48 h-7 M81 48 h-7 M30 30 l-5 -5 M71 71 l-5 -5 M66 30 l5 -5 M25 71 l5 -5"/>
  </g>'''))

w("icon-wait.svg", icon("h", '''
  <path d="M34 24 h28 M34 72 h28" stroke="#3E3A34" stroke-width="4" stroke-linecap="round"/>
  <path d="M38 26 v10 q0 10 10 14 q10 -4 10 -14 v-10 z" fill="#F6F1E7" stroke="#3E3A34" stroke-width="3.4" stroke-linejoin="round"/>
  <path d="M38 70 v-10 q0 -10 10 -14 q10 4 10 14 v10 z" fill="#F6E3C8" stroke="#3E3A34" stroke-width="3.4" stroke-linejoin="round"/>'''))

print("done")
