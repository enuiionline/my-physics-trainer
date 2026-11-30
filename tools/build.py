#!/usr/bin/env python3
"""Сборка «Тренажёра формул».

Склеивает части из src/ в один файл site/index.html:
  * убирает служебный код просмотрщика Claude (window.claude?.hot) — на сайте он не нужен;
  * убирает комментарии из CSS и JavaScript (tools/strip.js; нужен Node.js и acorn:
    один раз выполните `npm install` в папке tools);
  * число формул в описании страницы берётся из данных.

Запуск из корня репозитория:
  python3 tools/build.py                    — собрать site/index.html
  python3 tools/build.py --artifact FILE    — ещё и версию для артефакта Claude (с комментариями)
"""
import os
import re
import subprocess
import sys
import tempfile

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'src')
TOOLS = os.path.join(ROOT, 'tools')
SITE = os.path.join(ROOT, 'site')

# порядок важен: данные, затем ядро, затем экраны; e3b_events.js запускает страницу и идёт последним
JS = ['d1_mech.js', 'd2_mol_el.js', 'd3_mag_q.js', 'd5_extra.js', 'd4_derived.js', 'd6_links.js',
      'e1_core.js', 'e2a_state.js', 'e2b_views.js', 'e2c_task.js', 'e3a_results.js', 'e4_ref.js', 'e3b_events.js']


def read(name):
    with open(os.path.join(SRC, name), encoding='utf-8') as f:
        return f.read()


head_src = read('p1_head.html')
js = ''.join(read(name) for name in JS)
n_formulas = sum(read(name).count('\nF(') for name in JS if name.startswith('d'))

# --- версия для артефакта Claude: как есть, с комментариями ---
if '--artifact' in sys.argv:
    target = sys.argv[sys.argv.index('--artifact') + 1]
    with open(target, 'w', encoding='utf-8') as f:
        f.write(head_src + '<script>' + js + '</script>\n')
    print('artifact:', target)

# --- сайт: без служебного кода просмотрщика и без комментариев ---
boot_start = js.index('/* запуск (с сохранением состояния')
boot_end = js.index('\n', js.index('window.claude?.hot?.ready')) + 1
js_site = js[:boot_start] + 'ensureRef();\nrender();\nhandleHash();\n' + js[boot_end:]
assert 'window.claude' not in js_site

with tempfile.TemporaryDirectory() as tmp:
    src_path, out_path = os.path.join(tmp, 'in.js'), os.path.join(tmp, 'out.js')
    with open(src_path, 'w', encoding='utf-8') as f:
        f.write(js_site)
    subprocess.run(['node', os.path.join(TOOLS, 'strip.js'), src_path, out_path], check=True)
    with open(out_path, encoding='utf-8') as f:
        js_site = f.read()

head_site = re.sub(r'<style>[\s\S]*?</style>', lambda m: re.sub(r'/\*[\s\S]*?\*/\n?', '', m.group(0)), head_src)
cut = head_site.index('<div class="deco"')
head_part = head_site[:cut].replace('<meta name="claude:viewport-fit-sides" content="cover">\n', '')
body_part = head_site[cut:]

desc = (f"Тренажёр и справочник по {n_formulas} формулам ЕГЭ по физике: сборка формул и выражение величин, "
        "сопоставление, выбор разделов и тем, режимы на время, карточки для заучивания.")
reset = """<style>
:root{color-scheme:light;padding-top:env(safe-area-inset-top,0px);padding-bottom:env(safe-area-inset-bottom,0px)}
body{margin:0;font:14px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif}
img{max-width:100%}
[hidden]{display:none!important}
</style>
"""
html = f"""<!doctype html>
<html lang="ru">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="description" content="{desc}">
<meta name="theme-color" content="#ffffff">
<meta property="og:type" content="website">
<meta property="og:title" content="Тренажёр формул ЕГЭ по физике">
<meta property="og:description" content="{desc}">
<link rel="icon" href="favicon.svg" type="image/svg+xml">
{reset}{head_part.strip()}
</head>
<body>
<noscript><p style="padding:24px;font-family:system-ui,sans-serif">Для работы тренажёра включите JavaScript в браузере.</p></noscript>
{body_part.strip()}
<script>
{js_site}
</script>
</body>
</html>
"""
os.makedirs(SITE, exist_ok=True)
with open(os.path.join(SITE, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(html)
print(f'site/index.html: {n_formulas} формул, {len(html.encode())} байт')

# --- Чертёжник: отдельная страница site/chertezhnik/ ---
CH_SRC = os.path.join(SRC, 'chertezhnik')
CH_OUT = os.path.join(SITE, 'chertezhnik')
os.makedirs(CH_OUT, exist_ok=True)
for name in ['chertezhnik-engine.js', 'chertezhnik.js']:
    subprocess.run(['node', os.path.join(TOOLS, 'strip.js'), os.path.join(CH_SRC, name), os.path.join(CH_OUT, name)], check=True)
for name in ['chertezhnik.css', 'theme.css']:
    with open(os.path.join(CH_SRC, name), encoding='utf-8') as f:
        css = re.sub(r'/\*[\s\S]*?\*/\n?', '', f.read())
    with open(os.path.join(CH_OUT, name), 'w', encoding='utf-8') as f:
        f.write(css)
with open(os.path.join(CH_SRC, 'index.html'), encoding='utf-8') as f:
    page = f.read()
with open(os.path.join(CH_OUT, 'index.html'), 'w', encoding='utf-8') as f:
    f.write(page)
subprocess.run(['node', os.path.join(TOOLS, 'ch_links.js'), os.path.join(CH_OUT, 'links.js')], check=True)
print('site/chertezhnik/: готово')

# версия для артефакта получает ту же страницу Чертёжника рядом с собой
if '--artifact' in sys.argv:
    import shutil
    target_dir = os.path.join(os.path.dirname(os.path.abspath(target)), 'chertezhnik')
    shutil.rmtree(target_dir, ignore_errors=True)
    shutil.copytree(CH_OUT, target_dir)
    # в артефакте главная страница открывается по адресу папки, поэтому ссылки назад ведут на «../»
    for name in ['index.html', 'chertezhnik.js']:
        path = os.path.join(target_dir, name)
        with open(path, encoding='utf-8') as f:
            text = f.read()
        with open(path, 'w', encoding='utf-8') as f:
            f.write(text.replace('../index.html', '../'))
    print('artifact files:', target_dir)
