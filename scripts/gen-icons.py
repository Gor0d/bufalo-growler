import re, sys, json, pathlib
src = pathlib.Path(sys.argv[1]); out = pathlib.Path(sys.argv[2])
CATS = [
  ("amor", "Amor e festa", [("heart","Coração"),("heart-straight","Coração reto"),("hand-heart","Mão e coração"),("infinity","Infinito"),("sparkle","Brilho"),("star","Estrela"),("crown","Coroa"),("diamond","Diamante"),("smiley","Sorriso"),("gift","Presente"),("cake","Bolo"),("balloon","Balão"),("confetti","Confete")]),
  ("natureza", "Natureza", [("sun","Sol"),("moon","Lua"),("moon-stars","Lua e estrelas"),("cloud","Nuvem"),("lightning","Raio"),("snowflake","Floco de neve"),("rainbow","Arco-íris"),("flower","Flor"),("flower-lotus","Lótus"),("flower-tulip","Tulipa"),("leaf","Folha"),("tree","Árvore"),("tree-palm","Coqueiro"),("cactus","Cacto"),("plant","Planta"),("waves","Ondas"),("mountains","Montanhas"),("fire","Fogo")]),
  ("aventura", "Aventura e viagem", [("compass","Bússola"),("anchor","Âncora"),("airplane-tilt","Avião"),("globe-hemisphere-west","Globo"),("map-pin","Pino de mapa"),("tent","Barraca"),("campfire","Fogueira"),("rocket","Foguete"),("planet","Planeta")]),
  ("esporte", "Esporte", [("bicycle","Bicicleta"),("barbell","Halter"),("person-simple-run","Corrida"),("soccer-ball","Futebol"),("basketball","Basquete"),("tennis-ball","Tênis"),("volleyball","Vôlei"),("trophy","Troféu"),("medal","Medalha")]),
  ("bebidas", "Bebidas", [("coffee","Café"),("coffee-bean","Grão de café"),("beer-stein","Chope"),("pint-glass","Copo"),("wine","Vinho"),("martini","Drinque")]),
  ("animais", "Animais", [("paw-print","Pegada"),("dog","Cachorro"),("cat","Gato"),("bird","Pássaro"),("butterfly","Borboleta"),("fish","Peixe"),("horse","Cavalo"),("cow","Vaca")]),
  ("hobbies", "Música e hobbies", [("music-notes","Notas musicais"),("guitar","Violão"),("headphones","Fones"),("microphone-stage","Microfone"),("camera","Câmera"),("game-controller","Controle de game"),("book-open","Livro"),("graduation-cap","Formatura"),("briefcase","Trabalho"),("baby","Bebê")]),
  ("simbolos", "Símbolos", [("peace","Paz"),("yin-yang","Yin-yang"),("hands-praying","Mãos em prece"),("cross","Cruz"),("skull","Caveira"),("atom","Átomo"),("flag-banner","Bandeira")]),
]
ids=set()
lines = ["/**",
" * Ícones para gravação (monocromáticos, preenchidos). GERADO por scripts/gen-icons.py — não editar à mão.",
" * Fonte: Phosphor Icons 2.1.1, estilo \"fill\" (https://phosphoricons.com), licença MIT,",
" * Copyright (c) 2023 Phosphor Icons. Só os caminhos vetoriais (viewBox 0 0 256 256) são copiados;",
" * nenhum arquivo SVG é carregado ou executado no navegador.",
" */",
"",
"export interface EngravingIcon {",
"  id: string;",
"  label: string;",
"  category: IconCategoryId;",
"  /** Caminho SVG no quadro 256 × 256, preenchimento nonzero. */",
"  path: string;",
"}",
"",
"export const ICON_VIEWBOX = 256;",
"",
"export const ICON_CATEGORIES = " + json.dumps([{"id":c,"label":l} for c,l,_ in CATS], ensure_ascii=False) + " as const;",
"export type IconCategoryId = (typeof ICON_CATEGORIES)[number][\"id\"];",
"",
"export const ENGRAVING_ICONS: EngravingIcon[] = ["]
for cid, _, items in CATS:
  for name, label in items:
    svg = (src / f"{name}-fill.svg").read_text(encoding="utf-8")
    tags = set(re.findall(r"<([a-z]+)", svg))
    assert tags <= {"svg","path"}, (name, tags)
    assert "fill-rule" not in svg and "transform" not in svg, name
    assert 'viewBox="0 0 256 256"' in svg, name
    ds = re.findall(r'<path d="([^"]+)"', svg)
    assert ds and all(re.fullmatch(r"[MmLlHhVvCcSsQqTtAaZz0-9,.\- ]+", d) for d in ds), name
    assert name not in ids; ids.add(name)
    lines.append(f"  {{ id: {json.dumps(name)}, label: {json.dumps(label, ensure_ascii=False)}, category: {json.dumps(cid)}, path: {json.dumps(''.join(ds))} }},")
lines += ["];", "", "const byId = new Map(ENGRAVING_ICONS.map((i) => [i.id, i]));", "",
"export function getIcon(id: string | null | undefined): EngravingIcon | undefined {",
"  return id ? byId.get(id) : undefined;", "}", ""]
out.write_text("\n".join(lines), encoding="utf-8", newline="\n")
print(len(ids), "ícones", out.stat().st_size, "bytes")
